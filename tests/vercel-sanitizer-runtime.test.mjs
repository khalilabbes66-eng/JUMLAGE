import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

test('The packaged Vercel function sanitizes CMS HTML with require(ESM) disabled', async t => {
  assert.equal(process.features.require_module, false, 'Run with --no-experimental-require-module');

  // Keep Node's dependency lookup from falling back to the checkout's node_modules.
  const isolated = await mkdtemp(join(tmpdir(), 'jumlage-vercel-'));
  t.after(() => rm(isolated, { recursive: true, force: true }));
  await cp(new URL('../.vercel/output/functions/_render.func/', import.meta.url), isolated, {
    recursive: true,
    dereference: true,
  });

  const token = randomBytes(32).toString('hex');
  const rows = ['fr', 'en'].map(locale => ({
    collection: 'pages',
    parent_id: 'runtime-home',
    translation_id: 'runtime-home-' + locale,
    language_code: locale,
    key: 'home',
    title: 'CMS runtime ' + locale,
    body: '<p onclick="blockedEvent()">Sanitized <strong>editorial copy</strong></p>' +
      '<script>blockedScript()</script><a href="javascript:blockedUrl()">Unsafe link</a>',
  }));
  let deliveryRequests = 0;
  const cms = createServer(async (request, response) => {
    if (request.url !== '/jumlage-delivery/content' || request.headers['x-jumlage-delivery'] !== token) {
      response.writeHead(404).end();
      return;
    }
    // A slow first request used to exceed the eight-second CMS timeout on Vercel.
    if (++deliveryRequests === 1) await setTimeout(8500);
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
      data: { rows, links: [], gallery: [], files: [] },
    }));
  });
  cms.listen(0, '127.0.0.1');
  await once(cms, 'listening');
  process.env.JUMLAGE_CMS_URL = 'http://127.0.0.1:' + cms.address().port;
  process.env.JUMLAGE_DELIVERY_TOKEN = token;
  delete process.env.JUMLAGE_PREVIEW_MODE;
  try {
    const artifact = pathToFileURL(join(isolated, 'dist/server/entry.mjs'));
    const { default: app } = await import(artifact.href);
    for (const locale of ['fr', 'en']) {
      const response = await app.fetch(new Request('https://jumlage.vercel.app/' + locale + '/'));
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(html.includes('CMS runtime ' + locale));
      assert.ok(html.includes('Sanitized <strong>editorial copy</strong>'));
      assert.doesNotMatch(html, /blockedEvent|blockedScript|blockedUrl|javascript:/u);
    }
  } finally {
    await new Promise(resolve => cms.close(resolve));
  }
});
