import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { join } from 'path';

dotenv.config({ path: join(__dirname, '../../.env') });

const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'geospatial_db',
    synchronize: false,
});

async function checkDbStatus() {
    try {
        await AppDataSource.initialize();
        console.log('✅ Connected to database');

        // Check extensions
        const extensions = await AppDataSource.query('SELECT extname FROM pg_extension');
        console.log('\nInstalled Extensions:');
        extensions.forEach((ext: any) => console.log(` - ${ext.extname}`));

        const hasPostGIS = extensions.some((e: any) => e.extname === 'postgis');
        const hasPgRouting = extensions.some((e: any) => e.extname === 'pgrouting');

        if (!hasPostGIS) console.warn('⚠️  PostGIS extension missing!');
        if (!hasPgRouting) console.warn('⚠️  pgRouting extension missing!');

        // Check tables
        const tables = await AppDataSource.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
        `);
        console.log('\nPublic Tables:');
        tables.forEach((t: any) => console.log(` - ${t.table_name}`));

        const hasRoad = tables.some((t: any) => t.table_name === 'road');
        const hasVertices = tables.some((t: any) => t.table_name === 'road_vertices_pgr');

        if (hasRoad) {
            const roadCount = await AppDataSource.query('SELECT count(*) FROM road');
            console.log(`\nRoad table has ${roadCount[0].count} rows`);

            // Check geometry type
            const geomType = await AppDataSource.query(`
                SELECT ST_GeometryType(geometry) as type, count(*) 
                FROM road 
                GROUP BY ST_GeometryType(geometry)
            `);
            console.log('Geometry types:', geomType);
        } else {
            console.error('❌ Road table missing!');
        }

        if (hasVertices) {
            const vertCount = await AppDataSource.query('SELECT count(*) FROM road_vertices_pgr');
            console.log(`Vertices table has ${vertCount[0].count} rows`);
        } else {
            console.error('❌ road_vertices_pgr table missing (Topology not created)');
        }

    } catch (error) {
        console.error('Error checking DB:', error);
    } finally {
        if (AppDataSource.isInitialized) await AppDataSource.destroy();
    }
}

checkDbStatus();
