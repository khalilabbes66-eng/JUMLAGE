import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { createServer } from 'node:http';

// Run inside the built Directus image. The receiving service and all credentials are local fixtures.
const root = '/directus/node_modules/.pnpm/';
const packages = (await readdir(root)).filter(name => name.startsWith('@directus+storage-driver-s3@'));
assert.equal(packages.length, 1);
const { DriverS3 } = await import(root + packages[0] + '/node_modules/@directus/storage-driver-s3/dist/index.js');
const objectPath = '/storage/v1/s3/private-fixture/check.png';
let request;
const server = createServer((req, res) => {
  request = {
    method: req.method, path: req.url,
    signed: /^AWS4-HMAC-SHA256 Credential=[^/]+\/\d{8}\/eu-west-1\/s3\/aws4_request,/u.test(req.headers.authorization ?? ''),
  };
  res.writeHead(200, { 'Content-Length': '42', 'Last-Modified': new Date(0).toUTCString() });
  res.end();
});

try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const driver = new DriverS3({
    key: 'synthetic-access-id', secret: 'synthetic-secret-for-loopback-only',
    endpoint: 'http://127.0.0.1:' + server.address().port + '/storage/v1/s3',
    region: 'eu-west-1', bucket: 'private-fixture', forcePathStyle: true, keepAlive: false,
  });
  const stat = await driver.stat('check.png');
  assert.equal(stat.size, 42);
  assert.deepEqual(request, { method: 'HEAD', path: objectPath, signed: true });
  console.log('Patched S3 driver preserved the endpoint prefix and used path-style SigV4.');
} finally {
  server.close();
}
