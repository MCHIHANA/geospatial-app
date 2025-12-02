import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { District } from '../entities/district.entity';
import { Facility } from '../entities/facility.entity';

@Injectable()
export class DistrictsService {
    constructor(
        @InjectRepository(District)
        private districtRepo: Repository<District>,
        @InjectRepository(Facility)
        private facilityRepo: Repository<Facility>,
    ) { }

    async getAllDistricts() {
        const districts = await this.districtRepo.find({
            select: ['id', 'shapeName', 'shapeGroup'],
            order: { shapeName: 'ASC' },
        });

        // Get facility counts for each district
        const districtsWithCounts = await Promise.all(districts.map(async (district) => {
            const schoolCount = await this.facilityRepo
                .createQueryBuilder('facility')
                .where('LOWER(facility.district) = LOWER(:name)', { name: district.shapeName })
                .andWhere('(LOWER(facility.type) LIKE :school OR LOWER(facility.type) LIKE :college)', { school: '%school%', college: '%college%' })
                .getCount();

            const healthCount = await this.facilityRepo
                .createQueryBuilder('facility')
                .where('LOWER(facility.district) = LOWER(:name)', { name: district.shapeName })
                .andWhere('(LOWER(facility.type) LIKE :hospital OR LOWER(facility.type) LIKE :clinic)', { hospital: '%hospital%', clinic: '%clinic%' })
                .getCount();

            return {
                ...district,
                schoolCount,
                healthCount
            };
        }));

        return districtsWithCounts;
    }

    async getDistrictByName(name: string) {
        const district = await this.districtRepo
            .createQueryBuilder('district')
            .where('LOWER(district.shapeName) = LOWER(:name)', { name })
            .getOne();

        if (!district) {
            return null;
        }

        return {
            type: 'Feature',
            properties: {
                id: district.id,
                name: district.shapeName,
                group: district.shapeGroup,
                area: district.area,
            },
            geometry: JSON.parse(district.geometry),
        };
    }

    async getFacilitiesInDistrict(districtName: string) {
        // Get the district geometry
        const district = await this.districtRepo
            .createQueryBuilder('district')
            .where('LOWER(district.shapeName) = LOWER(:name)', { name: districtName })
            .getOne();

        if (!district) {
            return {
                type: 'FeatureCollection',
                features: [],
                district: null,
            };
        }

        // Find all facilities within the district bounding box (SQLite compatible)
        const facilities = await this.facilityRepo
            .createQueryBuilder('facility')
            .where('facility.lat >= :minLat', { minLat: district.minLat })
            .andWhere('facility.lat <= :maxLat', { maxLat: district.maxLat })
            .andWhere('facility.lng >= :minLng', { minLng: district.minLng })
            .andWhere('facility.lng <= :maxLng', { maxLng: district.maxLng })
            .getMany();

        // For more accurate results, filter using point-in-polygon check
        const geometryObj = JSON.parse(district.geometry);
        const filteredFacilities = facilities.filter(f =>
            this.isPointInPolygon(f.lat, f.lng, geometryObj)
        );

        // Separate schools and health facilities
        const schools = filteredFacilities.filter(f => {
            const type = f.type?.toLowerCase() || '';
            return type.includes('school') || type.includes('kindergarten') ||
                type.includes('college') || type.includes('university');
        });

        const healthFacilities = filteredFacilities.filter(f => {
            const type = f.type?.toLowerCase() || '';
            return type.includes('hospital') || type.includes('clinic') ||
                type.includes('pharmacy') || type.includes('doctor') ||
                type.includes('health');
        });

        return {
            type: 'FeatureCollection',
            features: filteredFacilities.map(f => ({
                type: 'Feature',
                properties: {
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    amenity: f.amenity,
                },
                geometry: {
                    type: 'Point',
                    coordinates: [f.lng, f.lat],
                },
            })),
            district: {
                type: 'Feature',
                properties: {
                    id: district.id,
                    name: district.shapeName,
                    group: district.shapeGroup,
                    area: district.area,
                },
                geometry: geometryObj,
            },
            summary: {
                totalFacilities: filteredFacilities.length,
                schools: schools.length,
                healthFacilities: healthFacilities.length,
            },
        };
    }

    // Point-in-polygon algorithm (ray casting)
    private isPointInPolygon(lat: number, lng: number, geometry: any): boolean {
        if (geometry.type !== 'Polygon') return false;

        const polygon = geometry.coordinates[0]; // First ring (exterior)
        let inside = false;

        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i][0], yi = polygon[i][1];
            const xj = polygon[j][0], yj = polygon[j][1];

            const intersect = ((yi > lat) !== (yj > lat))
                && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }

        return inside;
    }
}
