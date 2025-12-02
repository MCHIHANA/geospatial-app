import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Road } from '../entities/road.entity';
import createGraph from 'ngraph.graph';
import path from 'ngraph.path';

/**
 * Service for routing and accessibility calculations
 * Builds and manages road network graph for pathfinding
 */
@Injectable()
export class RoutingService implements OnModuleInit {
    private graph = createGraph();
    private pathFinder: any;

    constructor(
        @InjectRepository(Road)
        private roadRepository: Repository<Road>,
    ) { }

    async onModuleInit() {
        console.log('Initializing Routing Graph...');
        const roads = await this.roadRepository.find();

        roads.forEach(road => {
            const startNodeId = `${road.start_lng},${road.start_lat}`;
            const endNodeId = `${road.end_lng},${road.end_lat}`;

            this.graph.addNode(startNodeId, { x: road.start_lng, y: road.start_lat });
            this.graph.addNode(endNodeId, { x: road.end_lng, y: road.end_lat });

            const distanceKm = road.length / 1000;
            const speedKmh = road.speed_limit || 40;
            const timeMinutes = (distanceKm / speedKmh) * 60;

            this.graph.addLink(startNodeId, endNodeId, { weight: timeMinutes });
            this.graph.addLink(endNodeId, startNodeId, { weight: timeMinutes });
        });

        console.log(`Graph built with ${this.graph.getNodeCount()} nodes and ${this.graph.getLinkCount()} links.`);

        this.pathFinder = path.aStar(this.graph, {
            distance(fromNode, toNode, link) {
                return link.data.weight;
            }
        });
    }

    findReachableArea(startLat: number, startLng: number, maxTimeMinutes: number) {
        const startNodeId = this.findNearestNode(startLng, startLat);
        if (!startNodeId) return null;

        const visited = new Set<string>();
        const queue: { nodeId: string; time: number }[] = [{ nodeId: startNodeId, time: 0 }];
        const reachablePoints: [number, number][] = [];

        while (queue.length > 0) {
            queue.sort((a, b) => a.time - b.time);
            const current = queue.shift();

            if (!current) break;
            if (current.time > maxTimeMinutes) continue;
            if (visited.has(current.nodeId)) continue;

            visited.add(current.nodeId);
            const node = this.graph.getNode(current.nodeId);
            if (node) {
                reachablePoints.push([node.data.x, node.data.y]);
            }

            this.graph.forEachLinkedNode(current.nodeId, (linkedNode, link) => {
                const linkedNodeId = linkedNode.id.toString();
                if (!visited.has(linkedNodeId)) {
                    queue.push({
                        nodeId: linkedNodeId,
                        time: current.time + (link.data.weight as number)
                    });
                }
            });
        }

        return reachablePoints;
    }

    calculateRoute(originLat: number, originLng: number, destLat: number, destLng: number, mode: string) {
        const startNodeId = this.findNearestNode(originLng, originLat);
        const endNodeId = this.findNearestNode(destLng, destLat);

        if (!startNodeId || !endNodeId) {
            const straightDist = this.calculateStraightLineDistance(originLat, originLng, destLat, destLng);
            return {
                success: false,
                error: 'Points too far from road network (>5km)',
                travelTime: null,
                distance: null,
                accessible: false,
                straightLineDistance: straightDist,
                estimatedTime: mode === 'walking' ? (straightDist / 1000) / 5 * 60 : (straightDist / 1000) / 40 * 60
            };
        }

        const pathResult = this.pathFinder.find(startNodeId, endNodeId);

        if (!pathResult || pathResult.length === 0) {
            const straightDist = this.calculateStraightLineDistance(originLat, originLng, destLat, destLng);
            return {
                success: false,
                error: 'No connected route found. Points may be on isolated road segments.',
                travelTime: null,
                distance: null,
                accessible: false,
                straightLineDistance: straightDist,
                estimatedTime: mode === 'walking' ? (straightDist / 1000) / 5 * 60 : (straightDist / 1000) / 40 * 60,
                note: 'Estimated time based on straight-line distance'
            };
        }

        let totalTime = 0;
        let totalDistance = 0;

        for (let i = 0; i < pathResult.length - 1; i++) {
            const currentNode = pathResult[i];
            const nextNode = pathResult[i + 1];
            const link = this.graph.getLink(currentNode.id, nextNode.id);

            if (link) {
                totalTime += link.data.weight;
                
                const node1 = this.graph.getNode(currentNode.id);
                const node2 = this.graph.getNode(nextNode.id);
                if (node1 && node2) {
                    const dx = (node2.data.x - node1.data.x) * 111000 * Math.cos((node1.data.y + node2.data.y) / 2 * Math.PI / 180);
                    const dy = (node2.data.y - node1.data.y) * 111000;
                    totalDistance += Math.sqrt(dx * dx + dy * dy);
                }
            }
        }

        if (mode === 'walking') {
            totalTime = (totalDistance / 1000) / 5 * 60;
        }

        return {
            success: true,
            travelTime: totalTime,
            distance: totalDistance,
            accessible: totalTime < 120,
            mode: mode,
            pathNodes: pathResult.length,
            straightLineDistance: this.calculateStraightLineDistance(originLat, originLng, destLat, destLng)
        };
    }

    private findNearestNode(lng: number, lat: number): string | null {
        let minDist = Infinity;
        let nearestNodeId: string | null = null;

        this.graph.forEachNode((node) => {
            const dist = Math.sqrt(Math.pow(node.data.x - lng, 2) + Math.pow(node.data.y - lat, 2));
            if (dist < minDist) {
                minDist = dist;
                nearestNodeId = node.id.toString();
            }
        });

        return minDist < 0.05 ? nearestNodeId : null;
    }

    private calculateStraightLineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const R = 6371000;
        const φ1 = lat1 * Math.PI / 180;
        const φ2 = lat2 * Math.PI / 180;
        const Δφ = (lat2 - lat1) * Math.PI / 180;
        const Δλ = (lng2 - lng1) * Math.PI / 180;

        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
                  Math.cos(φ1) * Math.cos(φ2) *
                  Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    }

    findUnderservedAreas(facilityType: string, maxTimeMinutes: number) {
        return {
            message: 'Underserved area analysis',
            facilityType: facilityType,
            threshold: maxTimeMinutes,
            underservedRegions: []
        };
    }
}
