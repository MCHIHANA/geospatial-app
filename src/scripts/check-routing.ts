import { DataSource } from 'typeorm';
import { Road } from '../entities/road.entity';
import { Facility } from '../entities/facility.entity';

const AppDataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [Road, Facility],
    synchronize: false,
});

async function checkRouting() {
    await AppDataSource.initialize();
    console.log('Database connected.');

    const roadRepo = AppDataSource.getRepository(Road);
    const facilityRepo = AppDataSource.getRepository(Facility);

    // Check road count
    const roadCount = await roadRepo.count();
    console.log(`\n📊 Total roads in database: ${roadCount}`);

    if (roadCount === 0) {
        console.log('\n❌ ERROR: No roads found in database!');
        console.log('   You need to import road data first.');
        console.log('   Run: npm run seed-data');
        await AppDataSource.destroy();
        return;
    }

    // Get sample roads
    const sampleRoads = await roadRepo.find({ take: 5 });
    console.log('\n📍 Sample roads:');
    sampleRoads.forEach((road, idx) => {
        console.log(`   ${idx + 1}. ${road.name || 'Unnamed'} (${road.type})`);
        console.log(`      Start: [${road.start_lng}, ${road.start_lat}]`);
        console.log(`      End: [${road.end_lng}, ${road.end_lat}]`);
        console.log(`      Length: ${(road.length / 1000).toFixed(2)} km, Speed: ${road.speed_limit} km/h`);
    });

    // Get sample facilities
    const facilities = await facilityRepo.find({ take: 5 });
    console.log('\n🏥 Sample facilities:');
    facilities.forEach((facility, idx) => {
        console.log(`   ${idx + 1}. ${facility.name} (${facility.type})`);
        console.log(`      Location: [${facility.lng}, ${facility.lat}]`);
    });

    // Get coordinate bounds
    const bounds = await roadRepo
        .createQueryBuilder('road')
        .select('MIN(road.start_lat)', 'minLat')
        .addSelect('MAX(road.start_lat)', 'maxLat')
        .addSelect('MIN(road.start_lng)', 'minLng')
        .addSelect('MAX(road.start_lng)', 'maxLng')
        .getRawOne();

    console.log('\n🗺️  Road network bounds:');
    console.log(`   Latitude: ${bounds.minLat} to ${bounds.maxLat}`);
    console.log(`   Longitude: ${bounds.minLng} to ${bounds.maxLng}`);

    // Suggest test coordinates
    console.log('\n✅ Suggested test coordinates (within road network):');
    if (facilities.length > 0) {
        console.log(`   Origin: ${facilities[0].lat}, ${facilities[0].lng} (${facilities[0].name})`);
        if (facilities.length > 1) {
            console.log(`   Destination: ${facilities[1].lat}, ${facilities[1].lng} (${facilities[1].name})`);
        }
    }

    // Check for disconnected graph issue
    console.log('\n🔍 Checking graph connectivity...');
    const uniqueNodes = new Set<string>();
    const allRoads = await roadRepo.find();

    allRoads.forEach(road => {
        uniqueNodes.add(`${road.start_lng},${road.start_lat}`);
        uniqueNodes.add(`${road.end_lng},${road.end_lat}`);
    });

    console.log(`   Unique nodes (intersections): ${uniqueNodes.size}`);
    console.log(`   Road segments: ${roadCount}`);
    console.log(`   Average connections per node: ${(roadCount * 2 / uniqueNodes.size).toFixed(2)}`);

    await AppDataSource.destroy();
    console.log('\n✅ Diagnostic complete!');
}

checkRouting().catch(console.error);
