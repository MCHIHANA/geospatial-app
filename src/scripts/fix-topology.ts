import { DataSource } from 'typeorm';
import { Road } from '../entities/road.entity';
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
    entities: [Road],
    synchronize: false,
});

async function fixTopology() {
    await AppDataSource.initialize();
    console.log('Connected to DB');

    // Check vertices count
    const res = await AppDataSource.query('SELECT count(*) FROM road_vertices_pgr');
    console.log(`Vertices count: ${res[0].count}`);

    // Fix source column type
    console.log('Converting source column to integer...');
    try {
        await AppDataSource.query('ALTER TABLE road ALTER COLUMN source TYPE integer USING source::integer');
        console.log('✅ Source column converted to integer');
    } catch (e) {
        console.error('❌ Failed to convert source column:', e.message);
    }

    // Re-update source
    console.log('Updating source IDs...');
    await AppDataSource.query(`
        UPDATE road r SET source = v.id
        FROM road_vertices_pgr v
        WHERE ST_DWithin(ST_StartPoint(ST_GeometryN(r.geometry, 1)), v.the_geom, 0.00001)
    `);

    // Re-update target
    console.log('Updating target IDs...');
    await AppDataSource.query(`
        UPDATE road r SET target = v.id
        FROM road_vertices_pgr v
        WHERE ST_DWithin(ST_EndPoint(ST_GeometryN(r.geometry, ST_NumGeometries(r.geometry))), v.the_geom, 0.00001)
    `);
    console.log('✅ Target IDs updated');

    // Check nulls
    const nulls = await AppDataSource.query('SELECT count(*) FROM road WHERE source IS NULL OR target IS NULL');
    console.log(`Rows with null source or target: ${nulls[0].count}`);

    await AppDataSource.destroy();
}

fixTopology().catch(console.error);
