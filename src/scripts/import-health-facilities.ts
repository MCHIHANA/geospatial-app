import { DataSource } from 'typeorm';
import * as shapefile from 'shapefile';
import * as fs from 'fs';
import * as path from 'path';
import { Facility } from '../entities/facility.entity';

const DATA_DIR = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data';

const dataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [Facility],
    synchronize: true,
});

async function importHealthFacilities() {
    console.log('\n=== Importing Health Facilities ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_health_facilities_points_shp', 'hotosm_mwi_health_facilities_points_shp.shp');
    
    if (!fs.existsSync(shpPath)) {
        console.log('❌ Health facilities shapefile not found:', shpPath);
        return;
    }

    console.log('✓ Found health facilities shapefile');
    
    const facilityRepo = dataSource.getRepository(Facility);
    
    // Remove existing health facilities (not schools)
    await facilityRepo
        .createQueryBuilder()
        .delete()
        .where('LOWER(type) NOT LIKE :school1', { school1: '%school%' })
        .andWhere('LOWER(type) NOT LIKE :school2', { school2: '%kindergarten%' })
        .andWhere('LOWER(type) NOT LIKE :school3', { school3: '%college%' })
        .andWhere('LOWER(type) NOT LIKE :school4', { school4: '%university%' })
        .execute();
    
    console.log('Cleared existing health facilities (kept schools)');

    let count = 0;
    const source = await shapefile.open(shpPath);
    
    const stats = {
        hospitals: 0,
        clinics: 0,
        pharmacies: 0,
        doctors: 0,
        healthCenters: 0,
        other: 0
    };
    
    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;
        const coords = feature.geometry.coordinates;

        // Get amenity and healthcare tags
        const amenity = (props.amenity || '').toLowerCase();
        const healthcare = (props.healthcare || '').toLowerCase();
        const name = props.name || 'Unnamed Facility';

        // Determine facility type
        let facilityType = 'Health Facility';
        
        if (amenity.includes('hospital') || healthcare.includes('hospital')) {
            facilityType = 'Hospital';
            stats.hospitals++;
        } else if (amenity.includes('clinic') || healthcare.includes('clinic')) {
            facilityType = 'Clinic';
            stats.clinics++;
        } else if (amenity.includes('pharmacy') || healthcare.includes('pharmacy')) {
            facilityType = 'Pharmacy';
            stats.pharmacies++;
        } else if (amenity.includes('doctor') || healthcare.includes('doctor')) {
            facilityType = 'Doctor';
            stats.doctors++;
        } else if (healthcare.includes('centre') || healthcare.includes('center')) {
            facilityType = 'Health Center';
            stats.healthCenters++;
        } else if (amenity.includes('health') || healthcare) {
            facilityType = 'Health Facility';
            stats.other++;
        } else {
            // Skip non-health facilities
            continue;
        }

        const facility = facilityRepo.create({
            name: name,
            type: facilityType,
            lat: coords[1],
            lng: coords[0],
            amenity: props.amenity || props.healthcare || 'health_facility'
        });

        await facilityRepo.save(facility);
        count++;

        if (count % 50 === 0) {
            console.log(`Imported ${count} health facilities...`);
        }
    }

    console.log(`\n✓ Imported ${count} health facilities`);
    console.log('\nBreakdown by type:');
    console.log(`  - Hospitals: ${stats.hospitals}`);
    console.log(`  - Clinics: ${stats.clinics}`);
    console.log(`  - Health Centers: ${stats.healthCenters}`);
    console.log(`  - Pharmacies: ${stats.pharmacies}`);
    console.log(`  - Doctors: ${stats.doctors}`);
    console.log(`  - Other: ${stats.other}`);
}

async function main() {
    console.log('===========================================');
    console.log('Health Facilities Import Script');
    console.log('===========================================');
    console.log('Data directory:', DATA_DIR);
    
    try {
        await dataSource.initialize();
        console.log('✓ Database connected');

        await importHealthFacilities();

        // Show summary
        const facilityRepo = dataSource.getRepository(Facility);
        
        const healthCount = await facilityRepo
            .createQueryBuilder('facility')
            .where('LOWER(facility.type) NOT LIKE :school1', { school1: '%school%' })
            .andWhere('LOWER(facility.type) NOT LIKE :school2', { school2: '%kindergarten%' })
            .andWhere('LOWER(facility.type) NOT LIKE :school3', { school3: '%college%' })
            .andWhere('LOWER(facility.type) NOT LIKE :school4', { school4: '%university%' })
            .getCount();

        const schoolCount = await facilityRepo
            .createQueryBuilder('facility')
            .where('LOWER(facility.type) LIKE :school1', { school1: '%school%' })
            .orWhere('LOWER(facility.type) LIKE :school2', { school2: '%kindergarten%' })
            .orWhere('LOWER(facility.type) LIKE :school3', { school3: '%college%' })
            .orWhere('LOWER(facility.type) LIKE :school4', { school4: '%university%' })
            .getCount();

        const totalCount = await facilityRepo.count();

        console.log('\n===========================================');
        console.log('Database Summary:');
        console.log('===========================================');
        console.log(`Total Facilities: ${totalCount}`);
        console.log(`  - Health Facilities: ${healthCount}`);
        console.log(`  - Schools: ${schoolCount}`);
        console.log('===========================================');

    } catch (error) {
        console.error('❌ Error importing data:', error);
    } finally {
        await dataSource.destroy();
    }
}

main();
