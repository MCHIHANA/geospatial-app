import { exec } from 'child_process';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { Road } from '../entities/road.entity';
import * as dotenv from 'dotenv';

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

async function importRoads() {
    await AppDataSource.initialize();
    console.log('✅ Connected to PostGIS database');

    const shp2pgsqlPath = '"C:\\Program Files\\PostgreSQL\\18\\bin\\shp2pgsql.exe"';
    const psqlPath = '"C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe"';
    const shapefile = 'C:\\Users\\BSC_COM_01_21\\Downloads\\GEOSPATIAL\\Spatial Data\\hotosm_mwi_roads_lines_shp\\hotosm_mwi_roads_lines_shp.shp';

    // shp2pgsql options:
    // -s 4326: Set SRID to 4326
    // -I: Create spatial index
    // -g geometry: Geometry column name
    // -d: Drop and recreate table
    // -D: Use dump format (faster)
    const command = `& ${shp2pgsqlPath} -s 4326 -I -g geometry -d -D "${shapefile}" public.road | & ${psqlPath} -h ${process.env.DB_HOST || 'localhost'} -p ${process.env.DB_PORT || '5432'} -U ${process.env.DB_USER || 'postgres'} -d ${process.env.DB_NAME || 'geospatial_db'}`;

    console.log('Running import command...');

    // Set PGPASSWORD environment variable for psql
    const env = { ...process.env, PGPASSWORD: process.env.DB_PASSWORD };

    exec(command, { 'shell': 'powershell.exe', 'env': env, 'maxBuffer': 1024 * 1024 * 10 }, (error, stdout, stderr) => {
        if (error) {
            console.error('❌ Import failed:', error);
            console.error(stderr);
            process.exit(1);
        }
        console.log('✅ Import completed');
        console.log(stdout);
        if (stderr) console.error(stderr);
        AppDataSource.destroy().then(() => process.exit(0));
    });
}

importRoads().catch((err) => {
    console.error('Unexpected error:', err);
    process.exit(1);
});
