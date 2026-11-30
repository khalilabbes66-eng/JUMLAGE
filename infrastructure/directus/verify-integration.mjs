import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { anonymous, apiClient, directusOrigin, withAdmin } from './client.mjs';

const project = process.env.JUMLAGE_COMPOSE_PROJECT;
assert.equal(project, 'jumlage-delivery-verify', 'Run this test on the designated disposable stack.');
assert.equal(directusOrigin, 'http://127.0.0.1:8056');
const local = parseEnv(await readFile(new URL('../.env', import.meta.url), 'utf8'));
const token = local.JUMLAGE_DELIVERY_TOKEN;
const headers = { 'X-JUMLAGE-Delivery': token };
const post = (api, path, body) => api(path, { method: 'POST', body });
const edit = (api, path, body) => api(path, { method: 'PATCH', body });
const published = { publication_status: 'published', authorization_status: 'granted' };
const subject = 'JUMLAGE temporary verification';
const fileBody = subject + ' file contents';
const fixture = randomBytes(4).toString('hex');
const keepForRestore = process.env.JUMLAGE_KEEP_TEST_FIXTURES === '1';
const app = 'http://127.0.0.1:4336';
const unavailableApp = 'http://127.0.0.1:4337';
const views = [
  ['home', '', ''],
  ['project', 'projet', 'project'],
  ['partners-and-governance', 'partenaires-et-gouvernance', 'partners-and-governance'],
  ['work-programme', 'programme-de-travail', 'work-programme'],
  ['news-and-events', 'actualites-et-evenements', 'news-and-events'],
  ['results-and-resources', 'resultats-et-ressources', 'results-and-resources'],
  ['communication-and-media', 'communication-et-medias', 'communication-and-media'],
  ['contact', 'contact', 'contact'],
];

function start(port, cms) {
  return spawn(process.execPath, ['dist/server/entry.mjs'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), JUMLAGE_CMS_URL: cms, JUMLAGE_DELIVERY_TOKEN: token },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
async function http(url, status) {
  const result = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
  assert.equal(result.status, status, new URL(url).pathname + ' returned HTTP ' + result.status);
  return result;
}
async function waitFor(url) {
  for (let attempt = 0; attempt < 45; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => undefined);
    if (response) {
      await response.body?.cancel();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Astro did not start.');
}
async function denied(action) {
  await assert.rejects(action, error => [401, 403].includes(error.status));
}
function translation(locale, name, extra = {}) {
  return { language_code: locale, title: subject + ' ' + name, slug: 'phase2-' + name, ...extra };
}

try {
  await withAdmin(async admin => {
    const children = [];
    const items = [];
    let editorSession;
    const create = async (api, path, payload) => {
      const item = await post(api, path, payload);
      items.push(path + '/' + item.id);
      return item;
    };
    try {
      assert.equal((await fetch(directusOrigin + '/jumlage-delivery/content')).status, 404);
      const [role] = await admin('/roles?filter[name][_eq]=JUMLAGE%20Editor');
      assert.ok(role);
      const password = randomBytes(32).toString('hex');
      const user = await create(admin, '/users', { email: 'phase2-verification-' + fixture + '@example.com', password, role: role.id, status: 'active' });
      editorSession = await post(anonymous, '/auth/login', { email: user.email, password, mode: 'json' });
      const editor = apiClient(editorSession.access_token);
      await denied(() => editor('/permissions'));
      for (const [key] of views) {
        await create(admin, '/items/pages', {
          key, translations: [
            translation('fr', key + '-fr', { ...published, body: '<p>' + subject + ' paragraph</p>' }),
            translation('en', key + '-en', published),
          ],
        });
      }

      const recent = await create(editor, '/items/articles', { key: 'phase2-latest-news', translations: { create: [
        translation('fr', 'latest-fr', { publication_date: '2026-11-20', body: '<p>Visible approved text</p><script>PHASE2_HIDDEN_SCRIPT</script>' }),
        translation('en', 'latest-en', { publication_date: '2026-11-20' }),
      ] } });
      const article = await admin('/items/articles/' + recent.id + '?fields=translations.id,translations.language_code');
      const fr = article.translations.find(item => item.language_code === 'fr').id;
      const en = article.translations.find(item => item.language_code === 'en').id;
      await edit(editor, '/items/articles_translations/' + en, { description: subject + ' edited' });
      await denied(() => edit(editor, '/items/articles_translations/' + fr, { authorization_status: 'granted' }));
      await denied(() => edit(editor, '/items/articles_translations/' + fr, { publication_status: 'published' }));
      await denied(() => edit(editor, '/items/articles/' + recent.id, { key: 'phase2-unapproved-key' }));
      await edit(admin, '/items/articles_translations/' + fr, published);
      await denied(() => edit(editor, '/items/articles_translations/' + fr, { description: 'Must remain unchanged' }));
      await denied(() => edit(editor, '/items/articles/' + recent.id, { translations: { update: [
        { id: fr, title: 'Must remain unchanged' },
      ] } }));
      await edit(editor, '/items/articles/' + recent.id, { translations: { update: [{ id: en, description: subject + ' revised' }] } });
      await create(admin, '/items/articles', { key: 'phase2-older-news', translations: [
        translation('fr', 'older-fr', { publication_date: '2026-10-01', ...published }),
      ] });
      const form = new FormData();
      form.append('file', new Blob([fileBody], { type: 'text/plain' }), 'phase2-verify.txt');
      const uploaded = await create(editor, '/files', form);
      const file = await create(editor, '/items/file_assets', { label: subject, file_id: uploaded.id });
      const resourceLabel = keepForRestore ? 'resource-fr' : 'resource-' + fixture;
      const resource = await create(admin, '/items/resources', { key: keepForRestore ? 'phase2-file' : 'phase2-file-' + fixture, translations: [
        translation('fr', resourceLabel, { access_mode: 'download', asset_id: file.id, ...published }),
      ] });

      children.push(start(4336, directusOrigin));
      await waitFor(app + '/fr/');
      for (const [key, frSlug, enSlug] of views) {
        for (const [locale, slug] of [['fr', frSlug], ['en', enSlug]]) {
          const response = await http(app + '/' + locale + '/' + (slug ? slug + '/' : ''), 200);
          assert.match(response.headers.get('cache-control') ?? '', /no-store/);
          assert.ok((await response.text()).includes(subject + ' ' + key + '-' + locale), key + ' has no CMS title');
        }
      }
      const home = await (await http(app + '/fr/', 200)).text();
      assert.ok(home.includes('latest-fr') && home.indexOf('latest-fr') < home.indexOf('older-fr'));
      assert.ok(!(await (await http(app + '/en/', 200)).text()).includes('latest-en'));
      const news = app + '/fr/actualites-et-evenements/phase2-latest-fr/';
      assert.ok(!(await (await http(news, 200)).text()).includes('PHASE2_HIDDEN_SCRIPT'));
      await http(app + '/en/news-and-events/phase2-latest-en/', 404);
      await edit(admin, '/items/articles_translations/' + en, published);
      assert.ok((await (await http(news, 200)).text()).includes('/en/news-and-events/phase2-latest-en/'));

      const rawFile = directusOrigin + '/assets/' + uploaded.id;
      const publicFile = app + '/api/cms/assets/fr/' + file.id;
      const guarded = directusOrigin + '/jumlage-delivery/files/fr/' + file.id;
      assert.ok([401,403,404].includes((await fetch(rawFile)).status));
      await http(publicFile, 404);
      await edit(admin, '/items/file_assets/' + file.id, published);
      const projected = await (await fetch(directusOrigin + '/jumlage-delivery/content', { headers })).json();
      assert.ok(projected.data.files.some(item => item.asset_id === file.id && item.language_code === 'fr'), 'Approved file was absent from the projection');
      const upstream = await fetch(guarded, { headers });
      assert.equal(upstream.status, 200, 'Approved file failed on the guarded Directus endpoint');
      assert.equal(await upstream.text(), fileBody);
      const download = await http(publicFile, 200);
      assert.equal(await download.text(), fileBody);
      assert.match(download.headers.get('content-disposition') ?? '', /^attachment/);
      assert.equal((await fetch(guarded)).status, 404);
      await http(app + '/api/cms/assets/en/' + file.id, 404);
      await edit(admin, '/items/file_assets/' + file.id, { publication_status: 'archived', authorization_status: 'refused' });
      await http(publicFile, 404);
      assert.ok(!(await (await http(app + '/fr/resultats-et-ressources/bibliotheque-documentaire/', 200)).text()).includes(subject + ' ' + resourceLabel));
      await edit(admin, '/items/articles_translations/' + fr, { publication_status: 'archived' });
      await http(news, 404);

      children.push(start(4337, 'http://127.0.0.1:9'));
      await waitFor(unavailableApp + '/fr/');
      const outage = await http(unavailableApp + '/fr/', 503);
      assert.equal(outage.headers.get('retry-after'), '30');
      assert.ok(!(await outage.text()).includes(subject));
      console.log('Passed editor and admin separation, 16 localized sections, news ordering and refresh, draft denial, approved asset delivery and withdrawal, and outage behavior.');
      if (keepForRestore) {
        await edit(admin, '/items/file_assets/' + file.id, published);
        const preserved = [items.indexOf('/files/' + uploaded.id), items.indexOf('/items/file_assets/' + file.id),
          items.indexOf('/items/resources/' + resource.id)];
        for (const index of preserved.sort((a, b) => b - a)) items.splice(index, 1);
        console.log('Retained one synthetic resource and file in the disposable stack for the restore rehearsal.');
      }
    } finally {
      for (const child of children) child.kill();
      if (editorSession) await post(anonymous, '/auth/logout', { refresh_token: editorSession.refresh_token, mode: 'json' });
      const failures = [];
      for (const path of items.reverse()) {
        try {
          if (path.startsWith('/users/')) await edit(admin, path, { status: 'suspended' });
          else await admin(path, { method: 'DELETE' });
        } catch { failures.push(path.split('/').slice(0, -1).join('/')); }
      }
      if (failures.length) throw new Error('Fixture cleanup failed for ' + failures.join(', '));
    }
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
