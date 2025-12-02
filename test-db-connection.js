const { Client } = require('pg');

const passwords = ['1234', 'postgres', 'admin', 'root', '', '12345', 'password'];

async function testConnection(password) {
    const client = new Client({
        host: 'localhost',
        port: 5432,
        user: 'postgres',
        password: password,
        database: 'postgres', // Connect to default database first
    });

    try {
        await client.connect();
        console.log(`✅ SUCCESS! Password is: "${password}"`);
        await client.end();
        return true;
    } catch (error) {
        console.log(`❌ Failed with password: "${password}"`);
        return false;
    }
}

async function findPassword() {
    console.log('Testing PostgreSQL passwords...\n');
    
    for (const pwd of passwords) {
        const success = await testConnection(pwd);
        if (success) {
            console.log(`\n🎉 Found working password: "${pwd}"`);
            console.log(`\nUpdate your server/.env file with:`);
            console.log(`DB_PASSWORD=${pwd}`);
            process.exit(0);
        }
    }
    
    console.log('\n❌ None of the common passwords worked.');
    console.log('Please check your PostgreSQL installation or reset the password.');
    process.exit(1);
}

findPassword();
