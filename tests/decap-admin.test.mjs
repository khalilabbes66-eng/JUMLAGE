import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { parse } from 'yaml';

const config = parse(await readFile(new URL('../public/admin/config.yml', import.meta.url), 'utf8'));

test('Decap keeps publication drafts and uploaded media in repository source paths', () => {
  assert.equal(config.backend.name, 'github');
  assert.equal(config.backend.repo, 'khalilabbes66-eng/JUMLAGE');
  assert.equal(config.backend.branch, 'main');
  assert.equal(config.backend.open_authoring, false);
  assert.equal(config.publish_mode, 'editorial_workflow');
  assert.equal(config.locale, 'fr');
  assert.equal(config.show_preview_links, false);
  assert.equal(config.media_folder, 'src/assets/editorial');
  assert.equal(config.public_folder, '/src/assets/editorial');
  assert.deepEqual(config.collections.map(collection => collection.name), ['articles', 'events']);
  for (const collection of config.collections) {
    assert.equal(collection.folder, 'src/content/' + collection.name);
    assert.equal(collection.path, '{{fields.language}}/{{slug}}');
    assert.equal(collection.media_folder, '/src/assets/editorial');
    assert.equal(collection.public_folder, '/src/assets/editorial');
    const fields = Object.fromEntries(collection.fields.map(field => [field.name, field]));
    assert.deepEqual(fields.language.options.map(option => option.value), ['fr', 'en']);
    assert.equal(fields.publicationStatus.default, 'draft');
    assert.equal(fields.authorizationStatus.default, 'pending');
    assert.equal(fields.cover.choose_url, false);
    assert.equal(fields.cover.media_library.config.max_file_size, 5 * 1024 * 1024);
    assert.equal(fields.attachments.fields.find(field => field.name === 'file').media_library.config.max_file_size, 10 * 1024 * 1024);
  }
});

const builtSite = process.env.JUMLAGE_STATIC_OUTPUT;
test('the bundled French admin login requests the canonical OAuth endpoint', { skip: !builtSite }, async t => {
  const root = resolve(builtSite);
  const deployment = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const headers = Object.fromEntries(deployment.headers.find(rule => rule.source === '/admin(/.*)?').headers
    .map(header => [header.key, header.value]));
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.yml': 'text/yaml' };
  const site = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://127.0.0.1').pathname;
    const file = resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(root + sep)) return response.writeHead(404).end();
    try {
      const bytes = await readFile(file);
      response.writeHead(200, { ...(path.startsWith('/admin/') && headers),
        'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  site.listen(0, '127.0.0.1');
  await once(site, 'listening');
  const origin = 'http://127.0.0.1:' + site.address().port;
  t.after(() => new Promise(resolve => site.close(resolve)));

  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  const errors = [];
  const outbound = [];
  let authorize;
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.origin === config.backend.base_url && url.pathname === '/api/auth') {
      authorize = url;
      return route.fulfill({ status: 503, body: 'Isolated OAuth fixture' });
    }
    outbound.push(url.origin + url.pathname);
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto(origin + '/admin/');
  assert.equal(response.status(), 200);
  assert.match(response.headers()['x-robots-tag'], /noindex/u);
  const login = page.getByRole('button', { name: /github/i });
  await login.waitFor({ state: 'visible', timeout: 10000 });
  assert.match(await login.innerText(), /connexion|connecter/iu);
  const popup = page.waitForEvent('popup');
  await login.click();
  await (await popup).close();
  assert.equal(authorize?.searchParams.get('provider'), 'github');
  assert.equal(authorize?.searchParams.get('site_id'), config.backend.site_domain);
  assert.equal(authorize?.searchParams.get('scope'), 'repo');
  assert.deepEqual(errors, []);
  assert.deepEqual(outbound, []);
});
