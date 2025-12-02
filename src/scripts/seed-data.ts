import { exec } from 'child_process';
import { join } from 'path';

// Paths to the scripts we created
const importScript = join(__dirname, 'import-roads.ts');
const topologyScript = join(__dirname, 'create-topology.ts');

function runScript(scriptPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
        // Use ts-node to execute TypeScript files
        const command = `ts-node "${scriptPath}"`;
        console.log(`Running ${scriptPath}...`);
        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error(`Error executing ${scriptPath}:`, error);
                reject(error);
                return;
            }
            console.log(stdout);
            console.error(stderr);
            resolve();
        });
    });
}

async function seedData() {
    try {
        await runScript(importScript);
        await runScript(topologyScript);
        console.log('✅ Seed data and topology creation completed successfully');
    } catch (err) {
        console.error('❌ Seed process failed', err);
        process.exit(1);
    }
}

seedData();
