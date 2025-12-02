import { DataSource } from 'typeorm';
import * as shapefile from 'shapefile';
import * as path from 'path';
import { Facility } from '../entities/facility.entity';

const DATA_DIR = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data';

const dataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [Facility],
    synchronize: true,
});

async function checkHealthFacilitiesForSchools() {
    console.log('\n=== Checking Health Facilities Shapefile for Schools ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_health_facilities_points_shp', 'hotosm_mwi_health_facilities_points_shp.shp');
    
    const source = await shapefile.open(shpPath);
    const schoolKeywords = ['school', 'education', 'kindergarten', 'college', 'university', 'academy'];
    let schoolCount = 0;
    
    while (true) {
        const result = await source.read();
        if (result.done) break;

        const props = result.value.properties;
        const amenity = (props.amenity || '').toLowerCase();
        const name = (props.name || '').toLowerCase();
        
        const isSchool = schoolKeywords.some(keyword => 
            amenity.includes(keyword) || name.includes(keyword)
        );
        
        if (isSchool) {
            schoolCount++;
            console.log(`Found: ${props.name} (${props.amenity})`);
        }
    }
    
    console.log(`\nTotal schools found in health facilities: ${schoolCount}`);
}

async function checkPopulatedPlacesForSchools() {
    console.log('\n=== Checking Populated Places Shapefile for Schools ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_populated_places_polygons_shp', 'hotosm_mwi_populated_places_polygons_shp.shp');
    
    const source = await shapefile.open(shpPath);
    const schoolKeywords = ['school', 'education', 'kindergarten', 'college', 'university', 'academy'];
    let schoolCount = 0;
    
    while (true) {
        const result = await source.read();
        if (result.done) break;

        const props = result.value.properties;
        const amenity = (props.amenity || '').toLowerCase();
        const name = (props.name || '').toLowerCase();
        const place = (props.place || '').toLowerCase();
        
        const isSchool = schoolKeywords.some(keyword => 
            amenity.includes(keyword) || name.includes(keyword) || place.includes(keyword)
        );
        
        if (isSchool) {
            schoolCount++;
            if (schoolCount <= 10) { // Show first 10
                console.log(`Found: ${props.name} (${props.amenity || props.place})`);
            }
        }
    }
    
    console.log(`\nTotal schools found in populated places: ${schoolCount}`);
}

async function checkDatabaseForSchools() {
    console.log('\n=== Checking Database for Schools ===');
    await dataSource.initialize();
    
    const facilityRepo = dataSource.getRepository(Facility);
    
    // Check for schools in database
    const schools = await facilityRepo
        .createQueryBuilder('facility')
        .where('LOWER(facility.type) LIKE :type', { type: '%school%' })
        .orWhere('LOWER(facility.amenity) LIKE :amenity', { amenity: '%school%' })
        .orWhere('LOWER(facility.name) LIKE :name', { name: '%school%' })
        .getMany();
    
    console.log(`Schools in database: ${schools.length}`);
    
    if (schools.length > 0) {
        console.log('\nSample schools:');
        schools.slice(0, 5).forEach(s => {
            console.log(`- ${s.name} (${s.type}, ${s.amenity})`);
        });
    }
    
    await dataSource.destroy();
}

async function main() {
    console.log('===========================================');
    console.log('Checking for Schools Data');
    console.log('===========================================');
    
    try {
        await checkHealthFacilitiesForSchools();
        await checkPopulatedPlacesForSchools();
        await checkDatabaseForSchools();
        
        console.log('\n===========================================');
        console.log('Recommendations:');
        console.log('===========================================');
        console.log('1. If schools found: Run import script to add them');
        console.log('2. If no schools found: Download schools shapefile from:');
        console.log('   - https://export.hotosm.org/ (search: Malawi, tag: amenity=school)');
        console.log('   - https://data.humdata.org/ (search: Malawi schools)');
        console.log('3. Place downloaded file in: ' + DATA_DIR);
        
    } catch (error) {
        console.error('Error:', error);
    }
}

main();
