const { Client } = require('pg');
require('dotenv').config({ path: './.env' });

const client = new Client({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

async function check() {
    await client.connect();
    const res = await client.query("SELECT proname FROM pg_proc WHERE proname LIKE 'pgr_create%' LIMIT 10");
    console.log(res.rows);
    await client.end();
}

check().catch(console.error);
