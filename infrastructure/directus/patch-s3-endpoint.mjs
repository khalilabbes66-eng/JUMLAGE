import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const packages = '/directus/node_modules/.pnpm';
const names = (await readdir(packages)).filter(name => name.startsWith('@directus+storage-driver-s3@'));
if (names.length !== 1) throw new Error('Expected exactly one installed Directus S3 driver.');
const file = join(packages, names[0], 'node_modules/@directus/storage-driver-s3/dist/index.js');
const source = await readFile(file, 'utf8');
const old = /if \(this\.config\.endpoint\) \{\s*const protocol = this\.config\.endpoint\.startsWith\("http:\/\/"\)[\s\S]*?path: "\/"\s*\};\s*\}/g;
if ([...source.matchAll(old)].length !== 1) throw new Error('Unexpected Directus S3 endpoint implementation. Recheck upstream compatibility.');
// Give AWS SDK the complete endpoint URL so it signs the Supabase path prefix.
await writeFile(file, source.replace(old, 'if (this.config.endpoint) s3ClientConfig.endpoint = this.config.endpoint;'));
