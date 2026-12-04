import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const resultsPaths = {
  fr: ['referentiel-de-competences','analyse-curriculaire','evolution-du-cursus-et-de-l-internat','innovation-pedagogique','modernisation-clinique','bibliotheque-documentaire'],
  en: ['competency-framework','curriculum-analysis','curriculum-and-internship-development','teaching-innovation','clinical-modernisation','document-library'],
};

export async function verifyBrowser({ app, views, news, programme, resourceLabel }) {
  const folder = resolve('private-inputs/v19-browser');
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch();
  let visits = 0;
  try {
    const page = await browser.newPage();
    let browserErrors = 0;
    page.on('pageerror', () => { browserErrors++; });
    async function visit(route, locale, width) {
      await page.setViewportSize({ width, height: 950 });
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200);
      assert.equal(await page.locator('html').getAttribute('lang'), locale);
      assert.equal(await page.locator('h1').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' overflows at ' + width);
      visits++;
    }
    for (const width of [390, 768, 1024, 1440, 1920]) {
      for (const locale of ['fr','en']) {
        await visit(app + '/' + locale + '/', locale, width);
        assert.ok((await page.locator('main').innerText()).includes('2025–2028'));
        await page.screenshot({ path: resolve(folder, locale + '-home-' + width + '.png'), fullPage: true });
      }
    }
    for (const width of [390,1440]) {
      for (const [key, fr, en] of views.slice(1)) {
        await visit(app + '/fr/' + fr + '/', 'fr', width);
        await page.screenshot({ path: resolve(folder, 'fr-' + key + '-' + width + '.png'), fullPage: true });
        await visit(app + '/en/' + en + '/', 'en', width);
      }
    }
    await visit(app + '/fr/', 'fr', 1440);
    const dropdown = page.locator('header details[data-nav-disclosure="desktop"]').first();
    await dropdown.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.ok(await dropdown.getAttribute('open') !== null);
    await page.keyboard.press('Escape');
    assert.equal(await dropdown.getAttribute('open'), null);
    await visit(app + '/fr/', 'fr', 390);
    const mobile = page.locator('header details[data-nav-disclosure="mobile"]').first();
    await mobile.locator('summary').click();
    assert.ok(await mobile.getAttribute('open') !== null);
    await page.keyboard.press('Escape');
    assert.equal(await mobile.getAttribute('open'), null);
    await visit(news, 'fr', 1440);
    const switchToEnglish = page.locator('header a[hreflang="en"]');
    assert.match(await switchToEnglish.getAttribute('href'), /\/en\/news-and-events\/phase2-latest-en\//u);
    await switchToEnglish.click();
    await page.waitForURL('**/en/news-and-events/phase2-latest-en/');
    await visit(new URL('../', news).href, 'fr', 390);
    const article = page.locator('[data-catalogue-entry]').filter({ hasText: 'Test technique JUMLAGE' });
    for (const wp of ['wp1', 'wp2', 'wp3']) {
      await page.locator('select[name="workpackage"]').selectOption(wp);
      await page.locator('form button[type="submit"]').click();
      assert.equal(await article.isVisible(), wp !== 'wp3', 'News filter for ' + wp);
    }
    await visit(programme + 'wp1/', 'fr', 390);
    const activity = page.locator('#activity-wp1-1 details');
    await activity.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.ok((await activity.innerText()).includes('Activité de test.'));
    await page.screenshot({ path: resolve(folder, 'fr-wp1-390.png'), fullPage: true });
    await visit(app + '/fr/resultats-et-ressources/bibliotheque-documentaire/', 'fr', 390);
    const resource = page.locator('[data-catalogue-entry]').filter({ hasText: resourceLabel });
    assert.ok(await resource.isVisible());
    for (const value of ['wp1','wp2','wp3']) {
      await page.locator('select[name="workpackage"]').selectOption(value);
      await page.locator('form button[type="submit"]').click();
      assert.equal(await resource.isVisible(), value !== 'wp3');
    }
    await page.locator('form button[type="reset"]').click();
    await page.screenshot({ path: resolve(folder, 'fr-library-390.png'), fullPage: true });
    await visit(app + '/fr/mentions-legales/', 'fr', 390);
    assert.ok((await page.locator('main').innerText()).includes('Texte légal fictif.'));
    for (const [locale, programmeSlug, resultsSlug] of [
      ['fr', 'programme-de-travail', 'resultats-et-ressources'], ['en', 'work-programme', 'results-and-resources'],
    ]) {
      for (const wp of ['wp1','wp2','wp3']) await visit(`${app}/${locale}/${programmeSlug}/${wp}/`, locale, 768);
      for (const slug of resultsPaths[locale]) await visit(`${app}/${locale}/${resultsSlug}/${slug}/`, locale, 768);
    }
    assert.equal(browserErrors, 0);
    console.log(`Playwright passed ${visits} route/viewport visits, navigation keyboard toggles, article language switch, activity expansion, resource filtering, and legal rendering.`);
  } finally {
    await browser.close();
  }
}
