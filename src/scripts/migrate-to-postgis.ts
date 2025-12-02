import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DataSource } from 'typeorm';
import { Road } from '../entities/road.entity';
import { Facility } from '../entities/facility.entity';
import { Population } from '../entities/population.entity';
import * as fs from 'fs';

// SQLite source connection
const sqliteSource = new DataSource({
    type: 'sqlite',
    database: 'geospatial.db',
});

async function migrate() {
    console.log('========================================');
    console.log('  PostGIS Data Migration');
    console.log('========================================\n');

    // Initialize SQLite connection
    console.log('Connecting to SQLite database...');
    await sqliteSource.initialize();
    console.log('✓ Connected to SQLite\n');

    // Initialize PostgreSQL connection through NestJS
    console.log('Connecting to PostgreSQL database...');
    const app = await NestFactory.createApplicationContext(AppModule);
    const postgresSource = app.get(DataSource);
    console.log('✓ Connected to PostgreSQL\n');

    try {
        // Migrate Roads
        console.log('Migrating roads...');
        const roads = await sqliteSource.query('SELECT * FROM road');
        console.log(`Found ${roads.length} roads to migrate`);

        let roadCount = 0;
        const batchSize = 1000;

        for (let i = 0; i < roads.length; i += batchSize) {
            const batch = roads.slice(i, i + batchSize);

            for (const road of batch) {
                try {
                    // Parse JSON geometry and convert to PostGIS LineString
                    const coords = JSON.parse(road.geometry);
                    const lineString = coords.map((c: number[]) => `${c[0]} ${c[1]}`).join(',');

                    await postgresSource.query(
                        `INSERT INTO road (name, type, length, speed_limit, geometry, start_lng, start_lat, end_lng, end_lat)
                         VALUES ($1, $2, $3, $4, ST_GeomFromText($5, 4326), $6, $7, $8, $9)`,
                        [
                            road.name,
                            road.type,
                            road.length,
                            road.speed_limit,
                            `LINESTRING(${lineString})`,
                            road.start_lng,
                            road.start_lat,
                            road.end_lng,
                            road.end_lat
                        ]
                    );
                    roadCount++;
                } catch (error) {
                    console.error(`Error migrating road ${road.id}:`, error.message);
                }
            }

            process.stdout.write(`\rMigrated ${roadCount} / ${roads.length} roads...`);
        }
        console.log('\n✓ Roads migrated\n');

        // Migrate Facilities
        console.log('Migrating facilities...');
        const facilities = await sqliteSource.query('SELECT * FROM facility');
        console.log(`Found ${facilities.length} facilities to migrate`);

        for (const facility of facilities) {
            await postgresSource.query(
                `INSERT INTO facility (name, type, lat, lng, amenity, location)
                 VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326))`,
                [
                    facility.name,
                    facility.type,
                    facility.lat,
                    facility.lng,
                    facility.amenity,
                    facility.lng,
                    facility.lat
                ]
            );
        }
        console.log('✓ Facilities migrated\n');

        // Migrate Population
        console.log('Migrating population data...');
        const populations = await sqliteSource.query('SELECT * FROM population');
        console.log(`Found ${populations.length} population records to migrate`);

        for (const pop of populations) {
            await postgresSource.query(
                `INSERT INTO population (name, population_count, lat, lng, location)
                 VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326))`,
                [
                    pop.name,
                    pop.population_count,
                    pop.lat,
                    pop.lng,
                    pop.lng,
                    pop.lat
                ]
            );
        }
        console.log('✓ Population data migrated\n');

        // Verify migration
        console.log('Verifying migration...');
        const roadCountPG = await postgresSource.query('SELECT COUNT(*) FROM road');
        const facilityCountPG = await postgresSource.query('SELECT COUNT(*) FROM facility');
        const populationCountPG = await postgresSource.query('SELECT COUNT(*) FROM population');

        console.log(`\nMigration Summary:`);
        console.log(`  Roads: ${roadCountPG[0].count} (expected: ${roads.length})`);
        console.log(`  Facilities: ${facilityCountPG[0].count} (expected: ${facilities.length})`);
        console.log(`  Population: ${populationCountPG[0].count} (expected: ${populations.length})`);

        // Create spatial indexes
        console.log('\nCreating spatial indexes...');
        await postgresSource.query('CREATE INDEX IF NOT EXISTS idx_road_geometry ON road USING GIST (geometry)');
        await postgresSource.query('CREATE INDEX IF NOT EXISTS idx_facility_location ON facility USING GIST (location)');
        await postgresSource.query('CREATE INDEX IF NOT EXISTS idx_population_location ON population USING GIST (location)');
        console.log('✓ Spatial indexes created\n');

        console.log('========================================');
        console.log('  Migration Complete!');
        console.log('========================================');

    } catch (error) {
        console.error('\n❌ Migration failed:', error);
        throw error;
    } finally {
        await sqliteSource.destroy();
        await app.close();
    }
}

migrate().catch(console.error);
