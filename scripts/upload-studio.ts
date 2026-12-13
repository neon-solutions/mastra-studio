import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { configureStudioHtml, STUDIO_BUCKET } from '../src/studio-assets';
import { requireEnv } from '../src/env';

const studioDirectory = join(import.meta.dir, '..', 'node_modules', 'mastra', 'dist', 'studio');
const publicDirectory = join(import.meta.dir, '..', 'public');

async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? listFiles(path) : Promise.resolve([path]);
    }),
  );
  return nested.flat().sort();
}

function cacheControl(key: string): string {
  if (key === 'index.html') {
    return 'no-cache';
  }
  return key.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
}

const endpoint = requireEnv('AWS_ENDPOINT_URL_S3');
const client = new S3Client({
  endpoint,
  region: requireEnv('AWS_REGION'),
  credentials: {
    accessKeyId: requireEnv('AWS_ACCESS_KEY_ID'),
    secretAccessKey: requireEnv('AWS_SECRET_ACCESS_KEY'),
  },
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
});

async function upload(key: string, body: Uint8Array, contentType: string) {
  await client.send(
    new PutObjectCommand({
      Bucket: STUDIO_BUCKET,
      Key: key,
      Body: body,
      CacheControl: cacheControl(key),
      ContentType: contentType,
    }),
  );
}

const template = await Bun.file(join(studioDirectory, 'index.html')).text();
const html = configureStudioHtml(template, endpoint, process.env.STUDIO_URL);
let count = 0;
for (const directory of [studioDirectory, publicDirectory]) {
  for (const path of await listFiles(directory)) {
    const key = relative(directory, path).split('\\').join('/');
    if (key === 'index.html') continue;
    const file = Bun.file(path);
    await upload(key, await file.bytes(), file.type || 'application/octet-stream');
    count++;
  }
}
await upload('index.html', new TextEncoder().encode(html), 'text/html;charset=utf-8');
console.log(`Uploaded ${count + 1} Mastra Studio assets.`);
