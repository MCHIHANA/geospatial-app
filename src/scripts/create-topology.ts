import { exec } from 'child_process';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { Road } from '../entities/road.entity';
import * as dotenv from 'dotenv';

dotenv.config({ path: join(__dirname, '../../.env') });

// Adjust these paths as needed
const spatialDataDir = join(__dirname, '../../Spatial Data');
const shapefilePattern = join(spatialDataDir, '**/*.shp');

const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'geospatial_db',
    entities: [Road],
    synchronize: false,
});

async function createTopology() {
    await AppDataSource.initialize();
    console.log('✅ Connected to PostGIS database for topology creation');

    // Enable pgRouting extension
    try {
        await AppDataSource.query('CREATE EXTENSION IF NOT EXISTS pgrouting CASCADE');
        console.log('✅ pgRouting extension enabled');
    } catch (err) {
        console.warn('⚠️  Could not enable pgRouting extension (might need superuser):', err.message);
    }

    // Add source and target columns if they don't exist
    console.log('Adding source and target columns...');
    await AppDataSource.query(`
        DO $$ 
        BEGIN 
            BEGIN
                ALTER TABLE road ADD COLUMN source integer;
            EXCEPTION
                WHEN duplicate_column THEN NULL;
            END;
            BEGIN
                ALTER TABLE road ADD COLUMN target integer;
            EXCEPTION
                WHEN duplicate_column THEN NULL;
            END;
        END $$;
    `);

    // Run manual topology creation since pgr_createTopology is missing
    console.log('Running manual topology creation...');

    try {
        // Create vertices table
        await AppDataSource.query(`
            CREATE TABLE IF NOT EXISTS road_vertices_pgr (
                id SERIAL PRIMARY KEY,
                cnt integer,
                chk integer,
                ein integer,
                eout integer,
                the_geom geometry(Point, 4326)
            );
        `);
        console.log('Created vertices table');

        // Clear existing vertices if any (optional, but good for idempotency)
        await AppDataSource.query('TRUNCATE TABLE road_vertices_pgr RESTART IDENTITY CASCADE');

        // Insert unique start/end points
        // Note: This simple approach assumes exact coordinate matches. 
        // For production, snapping with tolerance is recommended.
        console.log('Inserting vertices...');
        await AppDataSource.query(`
            INSERT INTO road_vertices_pgr (the_geom, cnt, chk, ein, eout)
            SELECT DISTINCT ST_StartPoint(geometry) as the_geom, 0, 0, 0, 0 FROM road
            UNION
            SELECT DISTINCT ST_EndPoint(geometry) as the_geom, 0, 0, 0, 0 FROM road
        `);
        console.log('Vertices inserted');

        // Create spatial index on vertices
        await AppDataSource.query('CREATE INDEX IF NOT EXISTS road_vertices_pgr_geom_idx ON road_vertices_pgr USING GIST (the_geom)');

        // Update source
        console.log('Updating source IDs...');
        await AppDataSource.query(`
            UPDATE road r SET source = v.id
            FROM road_vertices_pgr v
            WHERE ST_StartPoint(r.geometry) = v.the_geom
        `);

        // Update target
        console.log('Updating target IDs...');
        await AppDataSource.query(`
            UPDATE road r SET target = v.id
            FROM road_vertices_pgr v
            WHERE ST_EndPoint(r.geometry) = v.the_geom
        `);

        // Create indexes on source/target
        await AppDataSource.query('CREATE INDEX IF NOT EXISTS road_source_idx ON road("source")');
        await AppDataSource.query('CREATE INDEX IF NOT EXISTS road_target_idx ON road("target")');

        console.log('✅ Topology created successfully (manual method)');

        // Analyze graph (pgr_analyzeGraph might also be missing, so we skip or try/catch)
        // console.log('Analyzing graph...');
        // await AppDataSource.query(`SELECT pgr_analyzeGraph('road', 0.00001::float8, 'geometry', 'id', 'source', 'target');`);
        // console.log('✅ Graph analysis complete');

    } catch (error) {
        console.error('❌ Topology creation failed:', error);
        process.exit(1);
    }

    await AppDataSource.destroy();
}

createTopology().catch((err) => {
    console.error('Unexpected error:', err);
    process.exit(1);
});
