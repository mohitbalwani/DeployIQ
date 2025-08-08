import { createClient } from 'redis';
import { downloadFromS3, buildProject, copyFinalDist } from './utils';

// In redis, you can't use the same client for both publishing and subscribing.
// So we create two separate clients.
const subscriber = createClient();
const publisher = createClient();

async function main() {
    await subscriber.connect();
    await publisher.connect();

    while (1) {
        // BRPOP with a 0-second timeout (blocks indefinitely until an element is available)
        const response = await subscriber.brPop(['deploy-queue'], 0); 

        console.log(`Popped from queue: ${response?.key} having id : ${response?.element}`);

        const id = response?.element || '';

        await downloadFromS3(`output/${id}`)

        console.log(`Downloaded files for id: ${id}`);

        await buildProject(`output/${id}`);

        await copyFinalDist(id);

        await publisher.hSet('status', id, 'deployed');
    }
}

main();
