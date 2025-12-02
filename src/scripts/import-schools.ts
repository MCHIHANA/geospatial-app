import { DataSource } from 'typeorm';
import * as shapefile from 'shapefile';
import * as fs from 'fs';
import * as path from 'path';
import { Facility } from '../entities/facility.entity';

const DATA_DIR = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data';

// Possible school shapefile names (in order of preference)
const POSSIBLE_SCHOOL_FILES = [
    'hotosm_mwi_education_facilities_points_shp',
    'hotosm_mwi_schools_points_shp',
    'malawi_schools',
    'mwi_schools',
    'education_facilities',
];

const dataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [Facility],
    synchronize: true,
});

async function findSchoolsShapefile(): Promise<string | null> {
    console.log('Searching for schools shapefile...');
    
    // Check each possible filename
    for (const fileName of POSSIBLE_SCHOOL_FILES) {
        const shpPath = path.join(DATA_DIR, fileName, `${fileName}.shp`);
        if (fs.existsSync(shpPath)) {
            console.log(`✓ Found: ${shpPath}`);
            return shpPath;
        }
    }
    
    // Check root directory
    const files = fs.readdirSync(DATA_DIR);
    for (const file of files) {
        if (file.toLowerCase().includes('school') && file.endsWith('.shp')) {
            const shpPath = path.join(DATA_DIR, file);
            console.log(`✓ Found: ${shpPath}`);
            return shpPath;
        }
    }
    
    return null;
}

async function importSchools(shpPath: string) {
    console.log('\n=== Importing Schools ===');
    
    const facilityRepo = dataSource.getRepository(Facility);
    
    // Remove existing schools
    await facilityRepo
        .createQueryBuilder()
        .delete()
        .where('LOWER(type) LIKE :type', { type: '%school%' })
        .execute();
    
    console.log('Cleared existing schools');

    let count = 0;
    const source = await shapefile.open(shpPath);
    
    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;
        const coords = feature.geometry.coordinates;

        // Determine school type
        let schoolType = 'School';
        const amenity = (props.amenity || '').toLowerCase();
        const name = props.name || 'Unnamed School';

        if (amenity.includes('kindergarten')) {
            schoolType = 'Kindergarten';
        } else if (amenity.includes('university')) {
            schoolType = 'University';
        } else if (amenity.includes('college')) {
            schoolType = 'College';
        } else if (amenity.includes('primary')) {
            schoolType = 'Primary School';
        } else if (amenity.includes('secondary')) {
            schoolType = 'Secondary School';
        }

        const facility = facilityRepo.create({
            name: name,
            type: schoolType,
            lat: coords[1],
            lng: coords[0],
            amenity: props.amenity || 'school'
        });

        await facilityRepo.save(facility);
        count++;

        if (count % 50 === 0) {
            console.log(`Imported ${count} schools...`);
        }
    }

    console.log(`✓ Imported ${count} schools`);
}

async function extractSchoolsFromExistingData() {
    console.log('\n=== Extracting Schools from Existing Shapefiles ===');
    
    const facilityRepo = dataSource.getRepository(Facility);
    let count = 0;

    // Check health facilities file
    const healthFacilitiesPath = path.join(DATA_DIR, 'hotosm_mwi_health_facilities_points_shp', 'hotosm_mwi_health_facilities_points_shp.shp');
    if (fs.existsSync(healthFacilitiesPath)) {
        console.log('Checking health facilities for schools...');
        const source = await shapefile.open(healthFacilitiesPath);
        
        while (true) {
            const result = await source.read();
            if (result.done) break;

            const feature = result.value;
            const props = feature.properties;
            const coords = feature.geometry.coordinates;
            
            const amenity = (props.amenity || '').toLowerCase();
            const name = (props.name || '').toLowerCase();
            
            const schoolKeywords = ['school', 'education', 'kindergarten', 'college', 'university'];
            const isSchool = schoolKeywords.some(keyword => 
                amenity.includes(keyword) || name.includes(keyword)
            );
            
            if (isSchool) {
                const facility = facilityRepo.create({
                    name: props.name || 'Unnamed School',
                    type: 'School',
                    lat: coords[1],
                    lng: coords[0],
                    amenity: props.amenity || 'school'
                });

                await facilityRepo.save(facility);
                count++;
            }
        }
    }

    console.log(`✓ Extracted ${count} schools from existing data`);
}

async function main() {
    console.log('===========================================');
    console.log('Schools Data Import Script');
    console.log('===========================================');
    
    try {
        await dataSource.initialize();
        console.log('✓ Database connected');

        // Try to find schools shapefile
        const schoolsShp = await findSchoolsShapefile();
        
        if (schoolsShp) {
            await importSchools(schoolsShp);
        } else {
            console.log('\n⚠ No dedicated schools shapefile found');
            console.log('Attempting to extract schools from existing data...');
            await extractSchoolsFromExistingData();
        }

        // Show summary
        const schoolCount = await dataSource.getRepository(Facility)
            .createQueryBuilder('facility')
            .where('LOWER(facility.type) LIKE :type', { type: '%school%' })
            .getCount();

        console.log('\n===========================================');
        console.log(`✓ Total schools in database: ${schoolCount}`);
        console.log('===========================================');

        if (schoolCount === 0) {
            console.log('\n📥 To add schools data:');
            console.log('1. Download from: https://export.hotosm.org/');
            console.log('2. Search for "Malawi"');
            console.log('3. Select tag: amenity=school');
            console.log('4. Export as Shapefile');
            console.log('5. Extract to: ' + DATA_DIR);
            console.log('6. Run this script again');
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await dataSource.destroy();
    }
}

main();
