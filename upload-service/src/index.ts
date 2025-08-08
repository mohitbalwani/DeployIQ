import express from 'express';
import cors from 'cors';
import simpleGit from 'simple-git';
import path from 'path';
import {generateId, getAllFiles, uploadFile} from './utils';
import { createClient } from 'redis';

const publisher = createClient();
publisher.connect();

const subscriber = createClient();
subscriber.connect();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.send('Hello World!');
});

app.post('/deploy', async (req, res) => {
    const repoUrl = req.body.repoUrl;
    const id = generateId();

    if (!repoUrl) {
        return res.status(400).json({error: 'Repository URL is required'});
    }

    await simpleGit().clone(repoUrl, path.join(__dirname, `output/${id}`));

    const files = getAllFiles(path.join(__dirname, `output/${id}`));

    if (files.length === 0) {
        return res.status(500).json({error: 'No files found in the repository'});
    }

    await Promise.all(files.map(file => 
        uploadFile(file.slice(__dirname.length + 1), file)
    ));

    await publisher.lPush('deploy-queue', id);
    await publisher.hSet('status', id, 'uploaded');

    res.json({
        id: id
    });
});

app.get('/status', async (req, res) => {
    const id = req.query.id;
    const status = await subscriber.hGet('status', id as string);

    res.json({status: status});
});

app.listen(3000, () => {
    console.log('Server is running on port 3000');
});
