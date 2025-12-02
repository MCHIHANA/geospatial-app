import { DataSource } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { District } from '../entities/district.entity';

const dataSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
    entities: [District],
    synchronize: true,
});

async function importDistricts() {
    try {
        await dataSource.initialize();
        console.log('Database connected');

        const districtRepo = dataSource.getRepository(District);

        // Check if districts already exist
        const count = await districtRepo.count();
        if (count > 0) {
            console.log(`Districts already imported (${count} districts found)`);
            await dataSource.destroy();
            return;
        }

        // Read the GeoJSON file
        const geojsonPath = path.join(
            'C:',
            'Users',
            'BSC_COM_01_21',
            'Downloads',
            'GEOSPATIAL',
            'Spatial Data',
            'geoBoundaries-MWI-ADM2-all',
            'geoBoundaries-MWI-ADM2_simplified.geojson'
        );

        console.log('Reading GeoJSON file:', geojsonPath);
        const geojsonData = JSON.parse(fs.readFileSync(geojsonPath, 'utf-8'));

        console.log(`Found ${geojsonData.features.length} districts`);

        let imported = 0;
        for (const feature of geojsonData.features) {
            const district = new District();
            district.shapeName = feature.properties.shapeName || feature.properties.name || 'Unknown';
            district.shapeGroup = feature.properties.shapeGroup || null;
            district.shapeType = feature.properties.shapeType || null;
            district.geometry = JSON.stringify(feature.geometry);
            
            // Calculate area if available
            if (feature.properties.area) {
                district.area = parseFloat(feature.properties.area);
            }

            // Calculate bounding box for spatial queries
            const coords = feature.geometry.coordinates[0];
            const lats = coords.map((c: number[]) => c[1]);
            const lngs = coords.map((c: number[]) => c[0]);
            district.minLat = Math.min(...lats);
            district.maxLat = Math.max(...lats);
            district.minLng = Math.min(...lngs);
            district.maxLng = Math.max(...lngs);

            await districtRepo.save(district);
            imported++;
            console.log(`Imported: ${district.shapeName}`);
        }

        console.log(`\nSuccessfully imported ${imported} districts`);
        await dataSource.destroy();
    } catch (error) {
        console.error('Error importing districts:', error);
        process.exit(1);
    }
}

importDistricts();
