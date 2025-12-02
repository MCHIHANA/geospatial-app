import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Population } from '../entities/population.entity';
import { Facility } from '../entities/facility.entity';

@Injectable()
export class GeocodingService {
    constructor(
        @InjectRepository(Population)
        private populationRepository: Repository<Population>,
        @InjectRepository(Facility)
        private facilityRepository: Repository<Facility>,
    ) { }

    // Search for places by name
    async searchPlaces(query: string, limit: number = 10) {
        if (!query || query.length < 2) {
            return [];
        }

        const searchTerm = `%${query}%`;

        // Search in populated places
        const places = await this.populationRepository
            .createQueryBuilder('population')
            .where('LOWER(population.name) LIKE LOWER(:searchTerm)', { searchTerm })
            .orderBy('population.population_count', 'DESC', 'NULLS LAST')
            .limit(limit)
            .getMany();

        // Search in facilities (hospitals, schools)
        const facilities = await this.facilityRepository
            .createQueryBuilder('facility')
            .where('LOWER(facility.name) LIKE LOWER(:searchTerm)', { searchTerm })
            .limit(5)
            .getMany();

        // Combine and format results
        const results = [
            ...places.map(p => ({
                name: p.name,
                lat: p.lat,
                lng: p.lng,
                type: 'place',
                population: p.population_count,
                displayName: p.population_count 
                    ? `${p.name} (Pop: ${p.population_count.toLocaleString()})`
                    : p.name
            })),
            ...facilities.map(f => ({
                name: f.name,
                lat: f.lat,
                lng: f.lng,
                type: f.type.toLowerCase(),
                displayName: `${f.name} (${f.type})`
            }))
        ];

        return results.slice(0, limit);
    }

    // Geocode a place name to coordinates
    async geocode(placeName: string) {
        if (!placeName || placeName.length < 2) {
            return null;
        }

        // Try exact match first
        let place = await this.populationRepository
            .createQueryBuilder('population')
            .where('LOWER(population.name) = LOWER(:placeName)', { placeName })
            .orderBy('population.population_count', 'DESC', 'NULLS LAST')
            .getOne();

        // If no exact match, try partial match
        if (!place) {
            place = await this.populationRepository
                .createQueryBuilder('population')
                .where('LOWER(population.name) LIKE LOWER(:searchTerm)', { 
                    searchTerm: `%${placeName}%` 
                })
                .orderBy('population.population_count', 'DESC', 'NULLS LAST')
                .getOne();
        }

        // If still no match, try facilities
        if (!place) {
            const facility = await this.facilityRepository
                .createQueryBuilder('facility')
                .where('LOWER(facility.name) LIKE LOWER(:searchTerm)', { 
                    searchTerm: `%${placeName}%` 
                })
                .getOne();

            if (facility) {
                return {
                    name: facility.name,
                    lat: facility.lat,
                    lng: facility.lng,
                    type: 'facility',
                    facilityType: facility.type
                };
            }
        }

        if (place) {
            return {
                name: place.name,
                lat: place.lat,
                lng: place.lng,
                type: 'place',
                population: place.population_count
            };
        }

        return null;
    }

    // Get major cities/towns for quick selection
    async getMajorPlaces(limit: number = 20) {
        const places = await this.populationRepository
            .createQueryBuilder('population')
            .where('population.population_count IS NOT NULL')
            .andWhere('population.population_count > :minPop', { minPop: 1000 })
            .orderBy('population.population_count', 'DESC')
            .limit(limit)
            .getMany();

        return places.map(p => ({
            name: p.name,
            lat: p.lat,
            lng: p.lng,
            population: p.population_count,
            displayName: `${p.name} (${p.population_count?.toLocaleString()})`
        }));
    }
}
