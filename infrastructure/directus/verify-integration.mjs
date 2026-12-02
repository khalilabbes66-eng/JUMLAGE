import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { anonymous, apiClient, directusEnvFile, directusOrigin, withAdmin } from './client.mjs';
import { verifyBrowser } from './verify-v19-browser.mjs';
import { verifyPrivateAssets } from './verify-private-assets.mjs';

const project = process.env.JUMLAGE_COMPOSE_PROJECT;
const ports = { 'jumlage-delivery-verify': 8056, 'jumlage-v19-check': 8056, 'jumlage-stabilization-verify': 8060 };
assert.ok(Object.hasOwn(ports, project), 'Run this test on a designated disposable stack.');
assert.equal(directusOrigin, 'http://127.0.0.1:' + ports[project]);
const local = parseEnv(await readFile(directusEnvFile, 'utf8'));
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

function start(port, cms, options = {}) {
  return spawn(process.execPath, ['dist/server/entry.mjs'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), JUMLAGE_CMS_URL: cms, JUMLAGE_DELIVERY_TOKEN: token, ...options },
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
      const dashboards = await editor('/dashboards?fields=id,name');
      const dashboard = dashboards.find(item => item.name === 'Tableau de bord éditorial JUMLAGE');
      assert.ok(dashboard, 'The editorial dashboard must be readable.');
      const panels = await editor('/panels?filter[dashboard][_eq]=' + dashboard.id + '&fields=name,type,options');
      assert.ok(panels.length >= 6, 'The editorial dashboard must expose its summary panels.');
      await denied(() => edit(editor, '/dashboards/' + dashboard.id, { name: 'Unexpected editor change' }));
      for (const path of ['/permissions', '/schema/snapshot', '/policies']) {
        await denied(() => editor(path));
      }
      await denied(() => edit(editor, '/settings', {}));
      await denied(() => post(editor, '/fields/pages', { field: 'v19_test_forbidden_field', type: 'string', schema: {} }));
      await denied(() => edit(editor, '/users/' + user.id, { role: null }));
      for (const [key] of views) {
        await create(editor, '/items/pages', {
          key, translations: { create: [
            translation('fr', key + '-fr', { ...published, body: '<p>' + subject + ' paragraph</p>' }),
            translation('en', key + '-en', published),
          ] },
        });
      }

      const recent = await create(editor, '/items/articles', { key: 'phase2-latest-news', translations: { create: [
        translation('fr', 'latest-fr', { title: 'Test technique JUMLAGE', publication_date: '2026-11-20', body: '<p>Visible approved text</p><script>PHASE2_HIDDEN_SCRIPT</script>' }),
        translation('en', 'latest-en', { title: 'JUMLAGE technical test', publication_date: '2026-11-20' }),
      ] } });
      const article = await admin('/items/articles/' + recent.id + '?fields=translations.id,translations.language_code');
      const fr = article.translations.find(item => item.language_code === 'fr').id;
      const en = article.translations.find(item => item.language_code === 'en').id;
      const news = app + '/fr/actualites-et-evenements/phase2-latest-fr/';
      const newsEn = app + '/en/news-and-events/phase2-latest-en/';
      children.push(start(4336, directusOrigin));
      await waitFor(app + '/fr/');
      await http(news, 404);
      await http(newsEn, 404);
      await edit(editor, '/items/articles_translations/' + en, { description: subject + ' edited' });
      await denied(() => edit(editor, '/items/articles/' + recent.id, { key: 'phase2-unapproved-key' }));
      await assert.rejects(() => edit(editor, '/items/articles_translations/' + fr, { publication_status: 'published' }));
      await http(news, 404);
      await edit(editor, '/items/articles_translations/' + fr, { authorization_status: 'granted' });
      await edit(editor, '/items/articles_translations/' + fr, { publication_status: 'published' });
      await assert.rejects(() => edit(editor, '/items/articles_translations/' + fr, { description: 'Must remain unchanged' }));
      await assert.rejects(() => edit(editor, '/items/articles/' + recent.id, { translations: { update: [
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
        translation('fr', resourceLabel, { access_mode: 'download', asset_id: file.id, ...published, document_language: 'fr' }),
      ] });
      const school = await create(editor, '/items/institutions', {
        key: 'v19-school', is_partner_school: true, translations: { create: [translation('fr', 'school-fr', published)] },
      });
      const representation = await create(editor, '/items/institutions', {
        key: 'v19-representation', translations: { create: [translation('fr', 'representation-fr', published)] },
      });
      const person = await create(editor, '/items/people', {
        full_name: 'Example Profile V19', institution_id: school.id, translations: { create: [
          translation('fr', 'profile-fr', published), translation('en', 'profile-en'),
        ] },
      });
      assert.match(person.id, /^[a-f\d-]{36}$/u);
      await edit(editor, '/items/people/' + person.id, { full_name: 'Updated Example Profile V19' });
      const committee = await create(editor, '/items/committees', {
        key: 'extended', translations: { create: [translation('fr', 'extended-fr', published)] },
      });
      const first = await create(editor, '/items/committee_members', { committee_id: committee.id, person_id: person.id, representation_id: school.id, visible: true });
      const second = await create(editor, '/items/committee_members', { committee_id: committee.id, person_id: person.id, representation_id: representation.id, visible: true });
      assert.notEqual(first.id, second.id);
      const packages = [];
      for (const key of ['wp1','wp2','wp3']) {
        packages.push(await create(editor, '/items/work_packages', {
          key, translations: { create: [translation('fr', key + '-fr', published), translation('en', key + '-en', published)] },
        }));
      }
      for (const pkg of packages.slice(0, 2)) {
        await create(editor, '/items/people_work_packages', { work_package_id: pkg.id, person_id: person.id, assignment: 'coordinator', visible: true });
      }
      const activity = await create(editor, '/items/activities', {
        key: 'wp1-1', work_package_id: packages[0].id, translations: { create: [
          translation('fr', 'activity-fr', { ...published, body: '<p>Activité de test.</p>' }),
          translation('en', 'activity-en', { ...published, body: '<p>Test activity.</p>' }),
        ] },
      });
      const tags = await editor('/items/categories?fields=id,programme_package_id,programme_activity_id&limit=-1');
      const activityTag = tags.find(tag => tag.programme_activity_id === activity.id);
      const packageTag = tags.find(tag => tag.programme_package_id === packages[1].id);
      assert.ok(activityTag && packageTag);
      for (const tag of [activityTag, packageTag]) {
        await create(editor, '/items/articles_categories', { article_id: recent.id, category_id: tag.id });
        await create(editor, '/items/resources_categories', { resource_id: resource.id, category_id: tag.id });
      }
      await create(editor, '/items/pages', {
        key: 'legal-notice', translations: { create: [translation('fr', 'legal-fr', { ...published, body: '<p>Texte légal fictif.</p>' })] },
      });
      await create(editor, '/items/pages', {
        translations: { create: [{ language_code: 'fr', title: 'Preview only V19', body: '<p>PREVIEW_ONLY_V19</p>', slug: 'preview-only-v19' }] },
      }).then(page => assert.ok(page.key, 'Editor should receive a generated stable key'));
      await create(editor, '/items/pages', {
        key: 'privacy-policy', translations: { create: [translation('fr', 'privacy-fr', { body: '<p>PREVIEW_ONLY_V19</p>' })] },
      });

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
      assert.ok(!(await (await http(news, 200)).text()).includes('PHASE2_HIDDEN_SCRIPT'));
      assert.ok((await (await http(app + '/fr/actualites-et-evenements/', 200)).text()).includes('phase2-latest-fr'));
      await http(newsEn, 404);
      await edit(editor, '/items/articles_translations/' + en, published);
      assert.ok((await (await http(newsEn, 200)).text()).includes('JUMLAGE technical test'));
      assert.ok((await (await http(news, 200)).text()).includes('/en/news-and-events/phase2-latest-en/'));
      const partners = app + '/fr/partenaires-et-gouvernance/';
      const profiles = await (await http(partners, 200)).text();
      assert.ok(profiles.includes('1 personne · 2 représentations') && profiles.includes('Updated Example Profile V19'));
      const programme = app + '/fr/programme-de-travail/';
      for (const key of ['wp1','wp2']) {
        const detail = await (await http(programme + key + '/', 200)).text();
        assert.ok(detail.includes('Updated Example Profile V19') && detail.includes('latest-fr'));
      }
      await http(app + '/fr/mentions-legales/', 200);
      await http(app + '/en/legal-notice/', 404);
      await http(app + '/fr/confidentialite/', 404);

      const rawFile = directusOrigin + '/assets/' + uploaded.id;
      const publicFile = app + '/api/cms/assets/fr/' + file.id;
      const guarded = directusOrigin + '/jumlage-delivery/files/fr/' + file.id;
      assert.ok([401,403,404].includes((await fetch(rawFile)).status));
      await http(publicFile, 404);
      await edit(editor, '/items/file_assets/' + file.id, published);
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
      const editorProjection = await (await fetch(directusOrigin + '/jumlage-delivery/content', { headers })).json();
      assert.ok(editorProjection.data.links.some(item => item.relation === 'resources_activities'));
      assert.ok(editorProjection.data.links.some(item => item.relation === 'resources_work_packages'));
      if (process.env.JUMLAGE_BROWSER_CHECK === '1') await verifyBrowser({ app, views, news, programme, resourceLabel });
      const frRoute = '/items/articles_translations/' + fr;
      const enRoute = '/items/articles_translations/' + en;
      await verifyPrivateAssets({ app, cms: directusOrigin, editor, create, http, fixture,
        onAuthorizedImage: async approval => {
          await edit(editor, frRoute, { publication_status: 'draft', authorization_status: 'not_requested' });
          await http(news, 404);
          await http(newsEn, 200);
          await edit(editor, frRoute, { body: '<p>Stabilization refresh fixture.</p>', asset_id: approval });
          await edit(editor, frRoute, published);
          const updated = await (await http(news, 200)).text();
          assert.ok(updated.includes('Stabilization refresh fixture.') && updated.includes(approval));
        },
        afterImageWithdrawal: async () => {
          await http(news, 404);
          await http(newsEn, 200);
          await edit(editor, frRoute, { publication_status: 'draft', authorization_status: 'not_requested' });
          await edit(editor, frRoute, { asset_id: null });
        },
      });
      await edit(editor, '/items/people/' + person.id, { active: false });
      assert.ok(!(await (await http(partners, 200)).text()).includes('Updated Example Profile V19'));
      await edit(editor, '/items/file_assets/' + file.id, { publication_status: 'archived', authorization_status: 'refused' });
      await http(publicFile, 404);
      assert.ok(!(await (await http(app + '/fr/resultats-et-ressources/bibliotheque-documentaire/', 200)).text()).includes(subject + ' ' + resourceLabel));
      await edit(editor, '/items/articles_translations/' + fr, { publication_status: 'archived', authorization_status: 'refused' });
      await edit(editor, enRoute, { publication_status: 'archived', authorization_status: 'refused' });
      await http(news, 404);
      await http(newsEn, 404);

      if (ports[project] === 8056 && local.JUMLAGE_PREVIEW_TOKEN && local.JUMLAGE_PREVIEW_PASSWORD) {
        const preview = 'http://127.0.0.1:4338';
        children.push(start(4338, directusOrigin, { JUMLAGE_PREVIEW_MODE: 'local',
          JUMLAGE_PREVIEW_TOKEN: local.JUMLAGE_PREVIEW_TOKEN, JUMLAGE_PREVIEW_PASSWORD: local.JUMLAGE_PREVIEW_PASSWORD }));
        await waitFor(preview + '/fr/');
        assert.equal((await fetch(directusOrigin + '/jumlage-delivery/preview-content', { headers })).status, 404);
        await http(preview + '/fr/confidentialite/', 401);
        const credentials = Buffer.from('editor:' + local.JUMLAGE_PREVIEW_PASSWORD).toString('base64');
        const page = await fetch(preview + '/fr/confidentialite/', { headers: { Authorization: 'Basic ' + credentials } });
        assert.equal(page.status, 200);
        assert.match(page.headers.get('cache-control') ?? '', /no-store/u);
        assert.ok((await page.text()).includes('PREVIEW_ONLY_V19'));
      }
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
          await admin(path, { method: 'DELETE' });
        } catch { failures.push(path.split('/').slice(0, -1).join('/')); }
      }
      if (failures.length) throw new Error('Fixture cleanup failed for ' + failures.join(', '));
    }
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
