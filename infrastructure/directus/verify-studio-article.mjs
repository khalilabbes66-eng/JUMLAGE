import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { directusOrigin, withAdmin } from './client.mjs';

const token = process.env.JUMLAGE_DIRECTUS_TOKEN;
const mode = process.argv[2];
assert.ok(token, 'Supply the administrator token in JUMLAGE_DIRECTUS_TOKEN.');
assert.ok(['--preview', '--live'].includes(mode), 'Use --preview or --live.');

const fixture = 'studio-article-check-' + randomUUID();
const title = { fr: 'Brouillon de test ' + fixture, en: 'Draft test ' + fixture };
const slug = { fr: fixture + '-fr', en: fixture + '-en' };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const items = '/items/articles';
const record = items + '?filter[key][_eq]=' + fixture;

async function exercise(browser, expected, previewFields) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 1050 } });
  let saveRequests = 0;
  let saveStatus;
  let browserError;
  try {
    await context.route(url => url.origin === directusOrigin, async route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (!['fetch', 'xhr'].includes(request.resourceType())) return route.continue();
      // Studio expects a session cookie. Supply the real bearer only in Node's request.
      if (pathname === '/auth/refresh') {
        return route.fulfill({ json: { data: { access_token: 'playwright-session', expires: 900_000 } } });
      }
      if (pathname.startsWith('/auth/')) return route.abort();
      if (!['GET', 'HEAD'].includes(request.method())) {
        if (pathname !== items || request.method() !== 'POST') return route.abort();
        saveRequests++;
        const payload = request.postDataJSON();
        const translations = Array.isArray(payload?.translations) ? payload.translations : payload?.translations?.create;
        const locations = new Set(translations?.map(row => row.language_code?.code ?? row.language_code));
        if (expected === 'blocked' || payload?.key !== fixture || payload.id || translations?.length !== 2 ||
            !locations.has('fr') || !locations.has('en') ||
            translations.some(row => row.id || row.article_id ||
              (row.publication_status && row.publication_status !== 'draft') ||
              (row.authorization_status && row.authorization_status !== 'not_requested'))) {
          browserError = 'Studio attempted an unexpected article create payload.';
          return route.abort();
        }
      }
      const saving = pathname === items && request.method() === 'POST';
      try {
        // Use Node fetch so Playwright's request diagnostics never include the bearer.
        const response = await fetch(request.url(), {
          method: request.method(),
          headers: {
            Authorization: 'Bearer ' + token,
            Accept: request.headers().accept ?? 'application/json',
            ...(saving && { 'Content-Type': 'application/json' }),
          },
          body: saving ? request.postDataBuffer() : undefined,
          redirect: 'error',
          signal: AbortSignal.timeout(45_000),
        });
        if (saving) saveStatus = response.status;
        if (previewFields && pathname === '/fields' && response.ok) {
          const payload = await response.json();
          for (const field of payload.data) {
            if (previewFields.has(field.collection + '/' + field.field)) field.meta.required = false;
          }
          return await route.fulfill({ status: response.status, json: payload });
        }
        return await route.fulfill({
          status: response.status,
          contentType: response.headers.get('content-type') ?? undefined,
          body: Buffer.from(await response.arrayBuffer()),
        });
      } catch {
        if (saving) browserError = 'The Studio save request could not be completed.';
        await route.abort().catch(() => {});
      }
    });

    const page = await context.newPage();
    await page.goto(directusOrigin + '/admin/content/articles/+', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const form = page.locator('.translations');
    await form.locator('.toggle').waitFor({ timeout: 45_000 });
    for (const label of ['Skip', 'Remind Later']) {
      const button = page.getByRole('button', { name: label, exact: true });
      if (await button.waitFor({ timeout: 4_000 }).then(() => true, () => false)) await button.click();
    }
    await page.locator('[data-field="key"] input').fill(fixture);
    const language = form.locator('.toggle');
    const languageName = language.locator('.display-value');
    await languageName.filter({ hasText: /Fran|English/ }).waitFor();
    for (const locale of ['fr', 'en']) {
      const label = locale === 'fr' ? 'Fran\u00e7ais' : 'English';
      if ((await languageName.innerText()).trim() !== label) {
        await language.click();
        await page.locator('.v-list-item .start').getByText(label, { exact: true }).click();
      }
      await languageName.filter({ hasText: label }).waitFor();
      const titleInput = form.locator('[data-field="title"]').filter({ hasText: label }).locator('input');
      await titleInput.waitFor();
      if (!(await titleInput.isEnabled())) await language.locator(':scope > .v-icon.has-click').click();
      await titleInput.fill(title[locale]);
      await form.locator('[data-field="slug"] input').fill(slug[locale]);
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    if (expected === 'blocked') {
      await page.getByText(/value is required/i).first().waitFor({ timeout: 7_000 });
      const errors = await page.getByText(/value is required/i).allTextContents();
      assert.ok(errors.some(error => /id.*hidden.*required/i.test(error)), 'Expected hidden UUID validation.');
      for (const label of ['Fran\u00e7ais', 'English']) {
        assert.ok(errors.some(error => error.includes(label) && /news and events.*hidden.*required/i.test(error)),
          'Expected hidden parent validation for ' + label);
      }
      assert.equal(saveRequests, 0, 'The broken Studio form should stop before posting.');
      console.log('Reproduced hidden UUID and parent-field errors for both languages in Studio.');
      return;
    }

    await page.waitForURL(url => !url.pathname.endsWith('/+'), { timeout: 25_000 }).catch(() => {});
    if (browserError) throw new Error(browserError);
    assert.equal(saveRequests, 1, 'Studio should send exactly one nested article save.');
    assert.ok(saveStatus >= 200 && saveStatus < 300, 'Studio save did not succeed, HTTP ' + saveStatus);
    assert.ok(!new URL(page.url()).pathname.endsWith('/+'), 'Studio did not leave the create form after saving.');
  } finally {
    await context.unrouteAll({ behavior: 'wait' });
    await context.close();
  }
}

try {
  await withAdmin(async api => {
    assert.equal((await api(record + '&fields=id')).length, 0, 'Unexpected fixture collision.');
    const browser = await chromium.launch({ headless: true });
    try {
      if (mode === '--preview') {
        await exercise(browser, 'blocked');
        const { fields } = await api('/schema/snapshot');
        const generated = new Set(fields.filter(field => field.meta?.hidden && field.meta.required &&
          ['articles', 'articles_translations'].includes(field.collection)).map(field => field.collection + '/' + field.field));
        assert.equal(generated.size, 4, 'Unexpected article validation metadata before migration.');
        await exercise(browser, 'saved', generated);
      } else {
        await exercise(browser, 'saved');
      }
      const [article] = await api(record + '&fields=id,translations.id,translations.article_id,translations.language_code,' +
        'translations.title,translations.slug,translations.publication_status,translations.authorization_status');
      assert.match(article?.id ?? '', uuid, 'Directus should generate the article UUID.');
      assert.equal(article.translations.length, 2);
      const ids = new Set([article.id]);
      for (const locale of ['fr', 'en']) {
        const translation = article.translations.find(row => row.language_code === locale);
        assert.ok(translation, 'The article must have a translation for ' + locale);
        assert.match(translation.id, uuid);
        assert.ok(!ids.has(translation.id), 'Generated UUIDs must be distinct.');
        ids.add(translation.id);
        assert.equal(translation.article_id, article.id);
        assert.equal(translation.title === title[locale] && translation.slug === slug[locale], true, 'Saved localized fields differ.');
        assert.equal(translation.publication_status, 'draft');
        assert.equal(translation.authorization_status, 'not_requested');
      }
      console.log('Studio saved both draft translations with generated UUIDs and the correct parent reference.');
    } finally {
      try {
        for (const { id } of await api(record + '&fields=id')) await api(items + '/' + id, { method: 'DELETE' });
        assert.equal((await api(record + '&fields=id')).length, 0, 'Fixture cleanup did not remove the article.');
      } finally {
        await browser.close();
      }
    }
  });
} catch (error) {
  console.error(error.message + ' (fixture ' + fixture + ')');
  process.exitCode = 1;
}
