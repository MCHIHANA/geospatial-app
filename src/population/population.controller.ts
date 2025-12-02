import { Controller, Get, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Population } from '../entities/population.entity';
import { GeocodingService } from './geocoding.service';

@Controller('population')
export class PopulationController {
    constructor(
        @InjectRepository(Population)
        private populationRepository: Repository<Population>,
        private geocodingService: GeocodingService,
    ) { }

    @Get()
    async findAll() {
        const populations = await this.populationRepository.find();

        // Convert to GeoJSON
        return {
            type: 'FeatureCollection',
            features: populations.map(p => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [p.lng, p.lat]
                },
                properties: {
                    id: p.id,
                    name: p.name,
                    population: p.population_count
                }
            }))
        };
    }

    @Get('search')
    async searchPlaces(@Query('q') query: string, @Query('limit') limit: number) {
        return this.geocodingService.searchPlaces(query, limit || 10);
    }

    @Get('geocode')
    async geocode(@Query('place') placeName: string) {
        const result = await this.geocodingService.geocode(placeName);
        if (!result) {
            return { error: 'Place not found', place: placeName };
        }
        return result;
    }

    @Get('major')
    async getMajorPlaces(@Query('limit') limit: number) {
        return this.geocodingService.getMajorPlaces(limit || 20);
    }
}

