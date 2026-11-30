import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { anonymous, ApiError, postgres, withAdmin } from './client.mjs';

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

async function smoke(api) {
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
    const mediaFr = await create('/items/media_translations', { media_id: media.id, ...locale('fr', 'media'), ...published });
    assert.ok(!eligible('media', mediaFr.id));
    const image = await create('/items/media_gallery_entries', {
      media_translation_id: mediaFr.id, asset_id: asset.id, alt_text: name,
    });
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
  await withAdmin(smoke);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
