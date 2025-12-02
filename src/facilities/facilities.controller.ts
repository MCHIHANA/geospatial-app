import { Controller, Get, Query, ParseFloatPipe, ParseIntPipe } from '@nestjs/common';
import { FacilitiesService } from './facilities.service';

/**
 * Controller for facility-related endpoints
 * Provides REST API for facility data in GeoJSON format
 */
@Controller('facilities')
export class FacilitiesController {
    constructor(private facilitiesService: FacilitiesService) { }

    @Get()
    async findAll() {
        const facilities = await this.facilitiesService.findAll();

        // Convert to GeoJSON
        return {
            type: 'FeatureCollection',
            features: facilities.map(f => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [f.lng, f.lat]
                },
                properties: {
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    amenity: f.amenity
                }
            }))
        };
    }

    @Get('search')
    async search(@Query('district') district: string) {
        const facilities = await this.facilitiesService.findByDistrict(district);
        return {
            type: 'FeatureCollection',
            features: facilities.map(f => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [f.lng, f.lat]
                },
                properties: {
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    amenity: f.amenity,
                    district: f.district
                }
            }))
        };
    }

    @Get('nearest')
    async findNearest(
        @Query('lat', ParseFloatPipe) lat: number,
        @Query('lng', ParseFloatPipe) lng: number,
        @Query('limit') limit: number = 5,
        @Query('type') type?: string,
    ) {
        const facilities = await this.facilitiesService.findNearest(lat, lng, limit, type);
        return {
            type: 'FeatureCollection',
            features: facilities.map(f => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [f.lng, f.lat]
                },
                properties: {
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    amenity: f.amenity,
                    district: f.district
                }
            }))
        };
    }
}
