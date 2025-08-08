import {S3} from 'aws-sdk';
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import 'dotenv/config';

const s3 = new S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    endpoint: process.env.AWS_ENDPOINT,
});

export async function downloadFromS3(prefix: string) {
    const allFiles = await s3.listObjectsV2({
        Bucket: 'deploy-iq',
        Prefix: prefix,
    }).promise();

    const allPromises = allFiles.Contents?.map(({Key}) => {
        return new Promise <void> (async (resolve) => {
            if (!Key) {
                resolve();
                return;
            }

            const finalOutputPath = path.join(__dirname, Key);
            const outputFile = fs.createWriteStream(finalOutputPath);
            const dirName = path.dirname(finalOutputPath);
            if (!fs.existsSync(dirName)) {
                fs.mkdirSync(dirName, {recursive: true});
            }
            s3.getObject({
                Bucket: 'deploy-iq',
                Key
            }).createReadStream().pipe(outputFile)
            .on('finish', () => {
                resolve();
            });
        });
    }) || [];

    await Promise.all(allPromises?.filter(x => x !== undefined));
}

export function buildProject(prefix: string) {
    return new Promise<void>((resolve) => {
        const child = exec(`cd ${path.join(__dirname, prefix)} && npm install && npm run build`);

        child.stdout?.on('data', (data) => {
            console.log(data);
        });

        child.stderr?.on('data', (data) => {
            console.error(data);
        });

        child.on('close', () => resolve());
    });
}

export async function copyFinalDist(id: string) {
    const folderPath = path.join(__dirname, `output/${id}/dist`);
    const allFiles = getAllFiles(folderPath);
    
    await Promise.all(allFiles.map(file => 
        uploadFile(`dist/${id}/` + file.slice(folderPath.length + 1), file)
    ));
}

const uploadFile = async (fileName: string, localFilePath: string) => {
    const fileContent = fs.readFileSync(localFilePath);
    await s3.upload({
        Body: fileContent,
        Bucket: "deploy-iq",
        Key: fileName,
    }).promise();
}

const getAllFiles = (folderPath: string) => {
    let response: string[] = [];

    const allFilesAndFolders = fs.readdirSync(folderPath);allFilesAndFolders.forEach((file: any) => {
        const fullFilePath = path.join(folderPath, file);
        if (fs.statSync(fullFilePath).isDirectory()) {
            response = response.concat(getAllFiles(fullFilePath))
        } else {
            response.push(fullFilePath);
        }
    });

    return response;
}