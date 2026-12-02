import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { anonymous, ApiError, apiClient, directusOrigin, postgres, withAdmin } from './client.mjs';

const name = 'phase1-smoke-' + randomUUID().slice(0, 8);
const post = (api, route, body) => api(route, { method: 'POST', body });
const patch = (api, route, body) => api(route, { method: 'PATCH', body });
const published = { publication_status: 'published', authorization_status: 'granted' };
const locale = (language_code, suffix) => ({
  language_code, title: name + ' ' + suffix, slug: name + '-' + suffix,
});
const fixtureFile = () => {
  const data = new FormData();
  data.append('file', new Blob(['Temporary JUMLAGE Phase 1 smoke test.'], { type: 'text/plain' }), name + '.txt');
  return data;
};

async function denied(action) {
  await assert.rejects(action, error => error instanceof ApiError && [401, 403].includes(error.status));
}

async function editorialSmoke(admin) {
  const token = process.env.JUMLAGE_DELIVERY_TOKEN;
  assert.ok(token && token.length >= 32, 'Supply the active delivery token.');
  const health = await fetch(directusOrigin + '/jumlage-delivery/editor-ready', {
    headers: { 'X-JUMLAGE-Delivery': token }, redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  const readiness = health.ok ? (await health.json()).data : undefined;
  assert.ok(readiness?.ready && readiness.editorVersion === 19, 'The V1.9 editor guard is unavailable.');
  const roles = await admin('/roles?fields=id&filter[name][_eq]=JUMLAGE%20Editor');
  assert.equal(roles.length, 1, 'Provision the JUMLAGE Editor role first.');

  const key = 'editorial-smoke-' + randomUUID();
  const email = key + '@example.com';
  const password = randomBytes(32).toString('hex');
  let session;
  try {
    await post(admin, '/users', { email, password, role: roles[0].id, status: 'active' });
    session = await post(anonymous, '/auth/login', { email, password, mode: 'json' });
    const editor = apiClient(session.access_token);
    await denied(() => editor('/permissions'));
    const article = await post(editor, '/items/articles', { key });
    const translation = await post(editor, '/items/articles_translations', {
      article_id: article.id, language_code: 'fr', title: key, slug: key, publication_date: '2026-12-02',
    });
    const route = '/items/articles_translations/' + translation.id;
    assert.equal((await editor(route)).publication_status, 'draft');
    await patch(editor, route, { description: 'Updated temporary editorial draft' });
    assert.equal((await editor(route)).description, 'Updated temporary editorial draft');
    if (new URL(directusOrigin).hostname === '127.0.0.1') {
      await assert.rejects(() => patch(editor, route, { publication_status: 'published' }), ApiError);
      assert.equal((await editor(route)).publication_status, 'draft');
      await patch(editor, route, published);
      assert.equal((await editor(route)).publication_status, 'published');
      await patch(editor, route, { publication_status: 'archived', authorization_status: 'refused' });
      assert.equal((await editor(route)).authorization_status, 'refused');
    } else {
      await patch(editor, route, { publication_status: 'pending_review', authorization_status: 'pending' });
      assert.equal((await editor(route)).publication_status, 'pending_review');
    }
    await denied(() => editor(route, { method: 'DELETE' }));
    await denied(() => anonymous(route));
  } finally {
    const recover = async (collection, field, value) => {
      const rows = await admin(collection + '?fields=id&filter[' + field + '][_eq]=' + encodeURIComponent(value));
      for (const { id } of rows) await admin(collection + '/' + id, { method: 'DELETE' });
    };
    const cleanup = [
      ['session', () => session && post(anonymous, '/auth/logout', { refresh_token: session.refresh_token, mode: 'json' })],
      ['draft article', () => recover('/items/articles', 'key', key)],
      ['editor account', () => recover('/users', 'email', email)],
    ];
    const failures = [];
    for (const [label, remove] of cleanup) {
      try {
        await remove();
      } catch {
        failures.push(label);
      }
    }
    if (failures.length) throw new Error('Temporary fixture cleanup failed for ' + failures.join(', ') + ' (' + key + ').');
  }
  console.log(new URL(directusOrigin).hostname === '127.0.0.1'
    ? 'Passed editor draft, approval, publication, withdrawal, deletion denial, anonymous denial and fixture cleanup.'
    : 'Passed editor draft and review transitions, deletion denial, anonymous denial and fixture cleanup.');
}

async function smoke(api) {
  assert.equal(new URL(directusOrigin).hostname, '127.0.0.1', 'Use isolated loopback Directus for the full publication smoke.');
  let galleryTranslation;
  const created = [];
  async function create(route, body) {
    const item = await post(api, route, body);
    created.push(route + '/' + item.id);
    return item;
  }
  async function rejectCreate(route, body) {
    await assert.rejects(() => create(route, body),
      error => error instanceof ApiError && [400, 422].includes(error.status));
  }
  const exists = (table, predicate) => postgres(
    'SELECT EXISTS(SELECT 1 FROM jumlage_delivery.' + table + ' WHERE ' + predicate + ');') === 't';
  function identifier(id) {
    assert.match(id, /^[0-9a-f-]{36}$/);
    return "'" + id + "'::uuid";
  }
  const eligible = (target, id) => exists('eligible_translations',
    "collection = '" + target + "' AND translation_id = " + identifier(id));

  try {
    const page = await create('/items/pages', { key: name + '-page', translations: [
      { ...locale('fr', 'page-fr'), ...published }, locale('en', 'page-en'),
    ] });
    const savedPage = await api('/items/pages/' + page.id + '?fields=id,translations.*');
    const frPage = savedPage.translations.find(item => item.language_code === 'fr');
    const enPage = savedPage.translations.find(item => item.language_code === 'en');
    assert.ok(frPage && enPage);
    assert.ok(eligible('pages', frPage.id));
    assert.ok(!eligible('pages', enPage.id));
    await rejectCreate('/items/content_translations', { ...locale('fr', 'repeat'), page_id: page.id });

    const article = await create('/items/articles', { key: name + '-article' });
    await rejectCreate('/items/articles_translations', { article_id: article.id, language_code: 'fr', slug: name + '-untitled' });
    const frArticle = await create('/items/articles_translations', {
      article_id: article.id, ...locale('fr', 'article'), publication_date: '2026-01-01', ...published,
    });
    const enArticle = await create('/items/articles_translations', {
      article_id: article.id, ...locale('en', 'article'), publication_status: 'pending_review',
    });
    const another = await create('/items/articles', { key: name + '-other-article' });
    await rejectCreate('/items/articles_translations', { article_id: another.id, ...locale('fr', 'article') });
    assert.ok(eligible('articles', frArticle.id));
    assert.ok(!eligible('articles', enArticle.id));

    const check = postgres(`
      BEGIN;
      DO $test$
      BEGIN
        UPDATE public.articles_translations SET authorization_status = 'refused' WHERE id = ${identifier(frArticle.id)};
        RAISE EXCEPTION 'workflow check failed to reject invalid values';
      EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%j1_articles_translations_publication_gate%' THEN RAISE; END IF;
      END;
      $test$;
      SELECT 1;
      ROLLBACK;
    `);
    assert.equal(check, '1');

    const uploaded = await create('/files', fixtureFile());
    const asset = await create('/items/file_assets', { label: name, file_id: uploaded.id });
    const resource = await create('/items/resources', { key: name + '-resource' });
    const resourceFr = await create('/items/resources_translations', {
      resource_id: resource.id, ...locale('fr', 'resource'), access_mode: 'download', asset_id: asset.id, ...published,
    });
    const resourceEn = await create('/items/resources_translations', {
      resource_id: resource.id, ...locale('en', 'resource'), access_mode: 'external',
      external_url: 'https://example.invalid/phase1-test', ...published,
    });
    const link = await create('/items/articles_resources', { article_id: article.id, resource_id: resource.id });

    const articleResource = () => exists('eligible_links',
      "relation = 'articles_resources' AND source_translation_id = " + identifier(frArticle.id) +
      ' AND target_translation_id = ' + identifier(resourceFr.id));
    assert.ok(!eligible('resources', resourceFr.id));
    assert.ok(eligible('resources', resourceEn.id));
    assert.ok(!articleResource());
    await patch(api, '/items/file_assets/' + asset.id, published);
    assert.ok(eligible('resources', resourceFr.id));
    assert.ok(articleResource());
    assert.equal((await api('/items/articles/' + article.id + '?fields=id,resources.id')).resources[0].id, link.id);

    const media = await create('/items/media', { key: name + '-media', kind: 'gallery' });
    const mediaFr = await create('/items/media_translations', { media_id: media.id, ...locale('fr', 'media') });
    galleryTranslation = '/items/media_translations/' + mediaFr.id;
    assert.ok(!eligible('media', mediaFr.id));
    const image = await create('/items/media_gallery_entries', {
      media_translation_id: mediaFr.id, asset_id: asset.id, alt_text: name,
    });
    await patch(api, galleryTranslation, published);
    assert.ok(eligible('media', mediaFr.id));
    assert.ok(exists('eligible_gallery_entries', 'gallery_entry_id = ' + identifier(image.id)));

    await denied(() => anonymous('/assets/' + uploaded.id));
    await denied(() => anonymous('/files/' + uploaded.id));
    await denied(() => post(anonymous, '/files', fixtureFile()));
    await denied(() => anonymous('/items/articles/' + article.id));

    await patch(api, '/items/file_assets/' + asset.id, { publication_status: 'archived', authorization_status: 'refused' });
    assert.ok(!eligible('resources', resourceFr.id));
    assert.ok(!articleResource());
    assert.ok(!eligible('media', mediaFr.id));
    console.log('Passed localized nested writes, required fields, translation and slug uniqueness, workflow constraint, resource and gallery eligibility, rights withdrawal, and anonymous denials.');
  } finally {
    const failed = [];
    if (galleryTranslation) {
      try {
        await patch(api, galleryTranslation, { publication_status: 'draft', authorization_status: 'not_requested' });
      } catch (error) {
        failed.push(error.message);
      }
    }
    for (const route of created.reverse()) {
      try {
        await api(route, { method: 'DELETE' });
      } catch (error) {
        failed.push(error.message);
      }
    }
    if (failed.length) throw new Error('Temporary fixture cleanup failed: ' + failed.join('; '));
    console.log('Removed ' + created.length + ' explicitly tracked temporary records and files.');
  }
}

try {
  const mode = process.argv[2];
  assert.ok(mode === undefined || mode === '--editorial-only', 'Use smoke.mjs [--editorial-only].');
  await withAdmin(mode === '--editorial-only' ? editorialSmoke : smoke);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
