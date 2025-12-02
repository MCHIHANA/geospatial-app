import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Facility } from '../entities/facility.entity';

// Service for managing facilities
@Injectable()
export class FacilitiesService {
    constructor(
        @InjectRepository(Facility)
        private facilitiesRepository: Repository<Facility>,
    ) { }

    // Retrieve all facilities
    async findAll() {
        return this.facilitiesRepository.find();
    }

    // Find facilities by district
    async findByDistrict(district: string) {
        return this.facilitiesRepository.find({ where: { district } });
    }

    // Find nearest facilities to a location
    async findNearest(lat: number, lng: number, limit: number = 5, type?: string) {
        // Fetch all facilities (or filter by type first to reduce set size)
        const query = this.facilitiesRepository.createQueryBuilder('facility');

        if (type) {
            query.where('LOWER(facility.type) LIKE :type', { type: `%${type.toLowerCase()}%` });
        }

        const facilities = await query.getMany();

        // Calculate distance for each facility
        const facilitiesWithDistance = facilities.map(facility => {
            const distance = this.calculateHaversineDistance(lat, lng, facility.lat, facility.lng);
            return { ...facility, distance };
        });

        // Sort by distance
        facilitiesWithDistance.sort((a, b) => a.distance - b.distance);

        // Return top 'limit' results
        return facilitiesWithDistance.slice(0, limit);
    }

    // Calculate distance using Haversine formula
    private calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        const EARTH_RADIUS_METERS = 6371e3;
        const R = EARTH_RADIUS_METERS;
        const DEGREES_TO_RADIANS = Math.PI / 180;
        const φ1 = lat1 * DEGREES_TO_RADIANS;
        const φ2 = lat2 * DEGREES_TO_RADIANS;
        const Δφ = (lat2 - lat1) * DEGREES_TO_RADIANS;
        const Δλ = (lon2 - lon1) * DEGREES_TO_RADIANS;

        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c; // in metres
    }
}
