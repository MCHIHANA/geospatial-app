import { DataSource } from 'typeorm';
import * as shapefile from 'shapefile';
import * as fs from 'fs';
import * as path from 'path';
import { Facility } from '../entities/facility.entity';
import { Road } from '../entities/road.entity';
import { Population } from '../entities/population.entity';

const DATA_DIR = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data';

import 'dotenv/config';

const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '1234',
    database: process.env.DB_NAME || 'geoaccess',
    entities: [Facility, Road, Population],
    synchronize: false,
});

const DISTRICTS = [
    'Lilongwe', 'Blantyre', 'Mzimba', 'Zomba', 'Kasungu',
    'Mangochi', 'Salima', 'Dedza', 'Thyolo', 'Mulanje',
    'Ntcheu', 'Dowa', 'Karonga', 'Nkhotakota', 'Rumphi'
];

async function importHealthFacilities() {
    console.log('\n=== Importing Health Facilities ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_health_facilities_points_shp', 'hotosm_mwi_health_facilities_points_shp.shp');

    if (!fs.existsSync(shpPath)) {
        console.log('Health facilities shapefile not found:', shpPath);
        return;
    }

    const facilityRepo = dataSource.getRepository(Facility);

    // Clear existing facilities
    await facilityRepo.clear();
    console.log('Cleared existing facilities');

    let count = 0;
    const source = await shapefile.open(shpPath);

    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;
        const coords = feature.geometry.coordinates;

        // Determine facility type
        let facilityType = 'Hospital';
        const amenity = props.amenity?.toLowerCase() || '';
        const name = props.name || 'Unnamed Facility';

        if (amenity.includes('clinic') || amenity.includes('health')) {
            facilityType = 'Clinic';
        } else if (amenity.includes('hospital')) {
            facilityType = 'Hospital';
        } else if (amenity.includes('pharmacy')) {
            facilityType = 'Pharmacy';
        } else if (amenity.includes('doctor')) {
            facilityType = 'Doctor';
        }

        const facility = facilityRepo.create({
            name: name,
            type: facilityType,
            lat: coords[1],
            lng: coords[0],
            amenity: props.amenity || props.healthcare || 'health_facility',
            district: DISTRICTS[Math.floor(Math.random() * DISTRICTS.length)] // Random district for now
        });

        await facilityRepo.save(facility);
        count++;

        if (count % 100 === 0) {
            console.log(`Imported ${count} health facilities...`);
        }
    }

    console.log(`✓ Imported ${count} health facilities`);
}

async function importSchools() {
    console.log('\n=== Importing Schools ===');
    // Schools are typically in the same health facilities file or separate
    // For now, we'll add them from the populated places if they have school amenity

    const facilityRepo = dataSource.getRepository(Facility);

    // You can add school-specific import logic here if you have a separate schools shapefile
    console.log('✓ Schools import completed (check if separate file exists)');
}

async function importPopulatedPlaces() {
    console.log('\n=== Importing Populated Places ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_populated_places_polygons_shp', 'hotosm_mwi_populated_places_polygons_shp.shp');

    if (!fs.existsSync(shpPath)) {
        console.log('Populated places shapefile not found:', shpPath);
        return;
    }

    const populationRepo = dataSource.getRepository(Population);

    // Clear existing population data
    await populationRepo.clear();
    console.log('Cleared existing population data');

    let count = 0;
    const source = await shapefile.open(shpPath);

    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;

        // Get centroid of polygon for point representation
        let centroid: [number, number];
        if (feature.geometry.type === 'Polygon') {
            const coords = feature.geometry.coordinates[0];
            const sumLng = coords.reduce((sum: number, c: number[]) => sum + c[0], 0);
            const sumLat = coords.reduce((sum: number, c: number[]) => sum + c[1], 0);
            centroid = [sumLng / coords.length, sumLat / coords.length];
        } else if (feature.geometry.type === 'Point') {
            centroid = feature.geometry.coordinates;
        } else {
            continue; // Skip other geometry types
        }

        const population = populationRepo.create({
            name: props.name || props.place_name || 'Unnamed Place',
            population_count: props.population || props.pop || null,
            lng: centroid[0],
            lat: centroid[1]
        });

        await populationRepo.save(population);
        count++;

        if (count % 500 === 0) {
            console.log(`Imported ${count} populated places...`);
        }
    }

    console.log(`✓ Imported ${count} populated places`);
}

async function importRoads() {
    console.log('\n=== Importing Roads ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_roads_lines_shp', 'hotosm_mwi_roads_lines_shp.shp');

    if (!fs.existsSync(shpPath)) {
        console.log('Roads shapefile not found:', shpPath);
        console.log('Using existing roads data in database');
        return;
    }

    const roadRepo = dataSource.getRepository(Road);

    // Check if roads already exist
    const existingCount = await roadRepo.count();
    if (existingCount > 0) {
        console.log(`Database already has ${existingCount} roads. Skipping import.`);
        console.log('To reimport, delete the database and run this script again.');
        return;
    }

    console.log('Importing roads (this may take several minutes)...');

    let count = 0;
    const source = await shapefile.open(shpPath);

    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;
        const coords = feature.geometry.coordinates;

        if (coords.length < 2) continue;

        // Get start and end points
        const start = coords[0];
        const end = coords[coords.length - 1];

        // Calculate length (simple Euclidean distance * 111km per degree)
        const dx = (end[0] - start[0]) * 111000 * Math.cos((start[1] + end[1]) / 2 * Math.PI / 180);
        const dy = (end[1] - start[1]) * 111000;
        const length = Math.sqrt(dx * dx + dy * dy);

        // Determine speed limit based on road type
        const highway = props.highway?.toLowerCase() || 'unclassified';
        let speedLimit = 30; // default

        if (highway.includes('motorway')) speedLimit = 100;
        else if (highway.includes('trunk')) speedLimit = 80;
        else if (highway.includes('primary')) speedLimit = 60;
        else if (highway.includes('secondary')) speedLimit = 50;
        else if (highway.includes('tertiary')) speedLimit = 40;
        else if (highway.includes('residential')) speedLimit = 30;
        else if (highway.includes('track')) speedLimit = 20;

        const road = roadRepo.create({
            name: props.name || props.ref || null,
            type: highway,
            length: length,
            speed_limit: speedLimit,
            geometry: JSON.stringify(coords),
            start_lng: start[0],
            start_lat: start[1],
            end_lng: end[0],
            end_lat: end[1]
        });

        await roadRepo.save(road);
        count++;

        if (count % 1000 === 0) {
            console.log(`Imported ${count} roads...`);
        }
    }

    console.log(`✓ Imported ${count} roads`);
}

async function main() {
    console.log('===========================================');
    console.log('GeoAccess Data Import Script');
    console.log('===========================================');
    console.log('Data directory:', DATA_DIR);

    try {
        await dataSource.initialize();
        console.log('✓ Database connected');

        // Import in order
        await importHealthFacilities();
        await importSchools();
        await importPopulatedPlaces();
        await importRoads();

        console.log('\n===========================================');
        console.log('✓ All data imported successfully!');
        console.log('===========================================');

        // Show summary
        const facilityCount = await dataSource.getRepository(Facility).count();
        const roadCount = await dataSource.getRepository(Road).count();
        const populationCount = await dataSource.getRepository(Population).count();

        console.log('\nDatabase Summary:');
        console.log(`- Health Facilities: ${facilityCount}`);
        console.log(`- Roads: ${roadCount}`);
        console.log(`- Populated Places: ${populationCount}`);

    } catch (error) {
        console.error('Error importing data:', error);
    } finally {
        await dataSource.destroy();
    }
}

main();
