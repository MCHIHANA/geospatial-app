import { Controller, Get, Query } from '@nestjs/common';
import { RoutingService } from './routing.service';
import * as turf from '@turf/turf';

// Accessibility analysis controller
@Controller('accessibility')
export class AccessibilityController {
    constructor(private routingService: RoutingService) { }

    // Get isochrone for a location
    @Get('isochrone')
    async getIsochrone(
        @Query('lat') lat: number,
        @Query('lng') lng: number,
        @Query('time') time: number,
    ) {
        const points = await this.routingService.findReachableArea(Number(lat), Number(lng), Number(time));

        const MIN_POINTS_FOR_POLYGON = 3;
        if (!points || points.length < MIN_POINTS_FOR_POLYGON) {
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

    // Calculate route between two points
    @Get('route')
    async getRoute(
        @Query('originLat') originLat: number,
        @Query('originLng') originLng: number,
        @Query('destLat') destLat: number,
        @Query('destLng') destLng: number,
        @Query('mode') mode: string,
    ) {
        const DEFAULT_MODE = 'driving';
        const routingMode = mode || DEFAULT_MODE;
        
        const result = await this.routingService.calculateRoute(
            Number(originLat),
            Number(originLng),
            Number(destLat),
            Number(destLng),
            routingMode
        );

        return result;
    }

    // Find underserved areas
    @Get('underserved')
    getUnderservedAreas(
        @Query('facilityType') facilityType: string,
        @Query('maxTime') maxTime: number,
    ) {
        const DEFAULT_FACILITY_TYPE = 'hospital';
        const DEFAULT_MAX_TIME = 30;
        
        // This will identify areas that are beyond maxTime from any facility
        const underservedAreas = this.routingService.findUnderservedAreas(
            facilityType || DEFAULT_FACILITY_TYPE,
            Number(maxTime) || DEFAULT_MAX_TIME
        );

        return underservedAreas;
    }
}
