const fs = require('fs');
const path = require('path');
import 'dotenv/config';
import { S3 } from "aws-sdk";

const MAX_LEN = 5;

const s3 = new S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    endpoint: process.env.AWS_ENDPOINT,
});

/**
 * fileName : output/2j1jk/src/App.jsx - we want to upload in s3 at this location
 * filePath : /Users/username/repos/project-name/upload-service/dist/output/2j1jk/src/App.jsx - this is the local path of the file
 * @returns {string} A random ID.
 */
export const uploadFile = async (fileName: string, localFilePath: string) => {
    const fileContent = fs.readFileSync(localFilePath);
    await s3.upload({
        Body: fileContent,
        Bucket: "deploy-iq",
        Key: fileName,
    }).promise();
}

export function generateId(): string {
    let ans: string = '';
    const subset = '1234567890abcdefghijklmnopqrstuvwxyz';
    for (let i = 0; i < MAX_LEN; i++) {
        ans += subset[Math.floor(Math.random() * subset.length)];
    }
    return ans;
}

export const getAllFiles = (folderPath: string) => {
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
