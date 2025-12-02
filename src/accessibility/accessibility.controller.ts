import { Controller, Get, Query } from '@nestjs/common';
import { RoutingService } from './routing.service';
import * as turf from '@turf/turf';

/**
 * Controller for accessibility analysis endpoints
 * Provides routing and isochrone analysis functionality
 */
@Controller('accessibility')
export class AccessibilityController {
    constructor(private routingService: RoutingService) { }

    @Get('isochrone')
    async getIsochrone(
        @Query('lat') lat: number,
        @Query('lng') lng: number,
        @Query('time') time: number,
    ) {
        const points = await this.routingService.findReachableArea(Number(lat), Number(lng), Number(time));

        if (!points || points.length < 3) {
            return { type: 'FeatureCollection', features: [] };
        }

        // Create a convex hull around the reachable points to form a polygon
        const pointCloud = turf.points(points);
        const hull = turf.convex(pointCloud);

        return {
            type: 'FeatureCollection',
            features: hull ? [hull] : []
        };
    }

    @Get('route')
    async getRoute(
        @Query('originLat') originLat: number,
        @Query('originLng') originLng: number,
        @Query('destLat') destLat: number,
        @Query('destLng') destLng: number,
        @Query('mode') mode: string,
    ) {
        const result = await this.routingService.calculateRoute(
            Number(originLat),
            Number(originLng),
            Number(destLat),
            Number(destLng),
            mode || 'driving'
        );

        return result;
    }

    @Get('underserved')
    getUnderservedAreas(
        @Query('facilityType') facilityType: string,
        @Query('maxTime') maxTime: number,
    ) {
        // This will identify areas that are beyond maxTime from any facility
        const underservedAreas = this.routingService.findUnderservedAreas(
            facilityType || 'hospital',
            Number(maxTime) || 30
        );

        return underservedAreas;
    }
}
