import { Controller, Get, Query, ParseFloatPipe, ParseIntPipe } from '@nestjs/common';
import { FacilitiesService } from './facilities.service';

// Facilities management controller
@Controller('facilities')
export class FacilitiesController {
    constructor(private facilitiesService: FacilitiesService) { }

    // Get all facilities
    @Get()
    async findAll() {
        const facilities = await this.facilitiesService.findAll();
        const geoJsonFeatures = facilities.map(f => ({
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
            }));

        return {
            type: 'FeatureCollection',
            features: geoJsonFeatures
        };
    }

    // Search facilities by district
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

    // Find nearest facilities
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
