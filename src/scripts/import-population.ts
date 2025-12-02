import { DataSource } from 'typeorm';
import * as shapefile from 'shapefile';
import * as fs from 'fs';
import * as path from 'path';
import { Population } from '../entities/population.entity';

const DATA_DIR = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data';

const dataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [Population],
    synchronize: true,
});

function calculateCentroid(geometry: any): [number, number] | null {
    try {
        if (geometry.type === 'Point') {
            return geometry.coordinates;
        } else if (geometry.type === 'Polygon') {
            const coords = geometry.coordinates[0];
            if (!coords || coords.length === 0) return null;
            
            const sumLng = coords.reduce((sum: number, c: number[]) => sum + c[0], 0);
            const sumLat = coords.reduce((sum: number, c: number[]) => sum + c[1], 0);
            return [sumLng / coords.length, sumLat / coords.length];
        } else if (geometry.type === 'MultiPolygon') {
            // Use first polygon's centroid
            const firstPolygon = geometry.coordinates[0][0];
            if (!firstPolygon || firstPolygon.length === 0) return null;
            
            const sumLng = firstPolygon.reduce((sum: number, c: number[]) => sum + c[0], 0);
            const sumLat = firstPolygon.reduce((sum: number, c: number[]) => sum + c[1], 0);
            return [sumLng / firstPolygon.length, sumLat / firstPolygon.length];
        }
    } catch (error) {
        console.error('Error calculating centroid:', error);
        return null;
    }
    return null;
}

async function importPopulatedPlaces() {
    console.log('\n=== Importing Populated Places ===');
    const shpPath = path.join(DATA_DIR, 'hotosm_mwi_populated_places_polygons_shp', 'hotosm_mwi_populated_places_polygons_shp.shp');
    
    if (!fs.existsSync(shpPath)) {
        console.log('❌ Populated places shapefile not found:', shpPath);
        return;
    }

    console.log('✓ Found populated places shapefile');
    console.log('⚠️  This is a large file (7.4 MB), import may take 5-10 minutes...');
    
    const populationRepo = dataSource.getRepository(Population);
    
    // Clear existing population data
    await populationRepo.clear();
    console.log('Cleared existing population data');

    let count = 0;
    let skipped = 0;
    const source = await shapefile.open(shpPath);
    
    const startTime = Date.now();
    
    while (true) {
        const result = await source.read();
        if (result.done) break;

        const feature = result.value;
        const props = feature.properties;
        
        // Get centroid of polygon for point representation
        const centroid = calculateCentroid(feature.geometry);
        
        if (!centroid) {
            skipped++;
            continue;
        }

        // Extract population data
        const name = props.name || props.place_name || props.NAME || 'Unnamed Place';
        const populationCount = props.population || props.pop || props.POP || 
                               props.pop_est || props.population_count || null;

        const population = populationRepo.create({
            name: name,
            population_count: populationCount ? parseFloat(populationCount) : null,
            lng: centroid[0],
            lat: centroid[1]
        });

        await populationRepo.save(population);
        count++;

        if (count % 1000 === 0) {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            console.log(`Imported ${count} populated places... (${elapsed}s elapsed)`);
        }
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n✓ Imported ${count} populated places in ${totalTime} seconds`);
    if (skipped > 0) {
        console.log(`  (Skipped ${skipped} places with invalid geometry)`);
    }
}

async function main() {
    console.log('===========================================');
    console.log('Populated Places Import Script');
    console.log('===========================================');
    console.log('Data directory:', DATA_DIR);
    
    try {
        await dataSource.initialize();
        console.log('✓ Database connected');

        await importPopulatedPlaces();

        // Show summary
        const populationRepo = dataSource.getRepository(Population);
        const totalCount = await populationRepo.count();
        
        const withPopulation = await populationRepo
            .createQueryBuilder('population')
            .where('population.population_count IS NOT NULL')
            .getCount();

        console.log('\n===========================================');
        console.log('Database Summary:');
        console.log('===========================================');
        console.log(`Total Populated Places: ${totalCount.toLocaleString()}`);
        console.log(`  - With population data: ${withPopulation.toLocaleString()}`);
        console.log(`  - Without population data: ${(totalCount - withPopulation).toLocaleString()}`);
        console.log('===========================================');

        console.log('\n💡 Note: These places will appear as purple markers when');
        console.log('   "Population" layer is enabled in the application.');

    } catch (error) {
        console.error('❌ Error importing data:', error);
    } finally {
        await dataSource.destroy();
    }
}

main();
