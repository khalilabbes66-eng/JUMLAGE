import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import axe from 'axe-core';
import { chromium } from 'playwright';

const overviews = {
  fr: ['', 'projet', 'partenaires-et-gouvernance', 'programme-de-travail', 'actualites-et-evenements',
    'resultats-et-ressources', 'communication-et-medias', 'contact'],
  en: ['', 'project', 'partners-and-governance', 'work-programme', 'news-and-events',
    'results-and-resources', 'communication-and-media', 'contact'],
};
const results = {
  fr: ['referentiel-de-competences', 'analyse-curriculaire', 'evolution-du-cursus-et-de-l-internat',
    'innovation-pedagogique', 'modernisation-clinique', 'bibliotheque-documentaire'],
  en: ['competency-framework', 'curriculum-analysis', 'curriculum-and-internship-development',
    'teaching-innovation', 'clinical-modernisation', 'document-library'],
};
const legal = { fr: ['mentions-legales', 'confidentialite'], en: ['legal-notice', 'privacy-policy'] };
const widths = [390, 768, 1024, 1440, 1920];
const pathFor = (language, route = '') => '/' + language + '/' + (route && route + '/');

export async function verifyFrontend({ baseUrl, password, folder, articleSlugs }) {
  assert.equal(new URL(baseUrl).hostname, '127.0.0.1', 'Use the protected loopback frontend.');
  const routes = Object.keys(overviews).flatMap(locale => [
    ...overviews[locale],
    ...['wp1', 'wp2', 'wp3'].map(key => overviews[locale][3] + '/' + key),
    ...results[locale].map(key => overviews[locale][5] + '/' + key),
    ...legal[locale],
    overviews[locale][4] + '/' + articleSlugs[locale],
  ].map(route => ({ locale, route })));
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ httpCredentials: { username: 'editor', password } });
    const page = await context.newPage();
    const errors = [];
    const violations = [];
    const links = new Set();
    let visits = 0;
    let screenshots = 0;
    let accessibilityScans = 0;
    page.on('pageerror', error => errors.push(error.name));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 930 });
      for (const { locale, route } of routes) {
        const path = pathFor(locale, route);
        const response = await page.goto(baseUrl + path, { waitUntil: 'load' });
        assert.equal(response.status(), 200, path);
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        assert.equal(await page.locator('h1').count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path + ' at ' + width);
        assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
        visits++;
        if (width !== 390 && width !== 1440) continue;
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const slug = (route || 'home').replaceAll('/', '-');
        await page.screenshot({ path: resolve(folder, locale + '-' + slug + '-' + width + '.png'), animations: 'disabled' });
        screenshots++;
        await page.addScriptTag({ content: axe.source });
        const audit = await page.evaluate(() => window.axe.run({
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        }));
        accessibilityScans++;
        for (const violation of audit.violations) violations.push({ path, width, rule: violation.id, nodes: violation.nodes.map(node => node.target) });
        if (width === 1440) {
          const hrefs = await page.locator('a[href]').evaluateAll(anchors => anchors
            .filter(anchor => anchor.origin === location.origin).map(anchor => anchor.pathname + anchor.hash));
          for (const href of hrefs) links.add(href);
        }
      }
    }
    const routeSet = new Set(routes.map(({ locale, route }) => pathFor(locale, route)));
    const anchors = new Map();
    for (const href of links) {
      const [pathname, hash] = href.split('#');
      assert.ok(routeSet.has(pathname) || pathname.startsWith('/api/cms/assets/'), 'Uncovered internal destination: ' + pathname);
      if (hash) {
        if (!anchors.has(pathname)) anchors.set(pathname, []);
        anchors.get(pathname).push(decodeURIComponent(hash));
      }
    }
    for (const [pathname, targets] of anchors) {
      await page.goto(baseUrl + pathname);
      for (const id of targets) assert.ok(await page.evaluate(id => !!document.getElementById(id), id), pathname + ' #' + id);
    }
    await page.setViewportSize({ width: 1440, height: 930 });
    await page.goto(baseUrl + '/fr/');
    const menu = page.locator('header details[data-nav-disclosure="desktop"]').first();
    await menu.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.notEqual(await menu.getAttribute('open'), null);
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('open'), null);
    await page.setViewportSize({ width: 390, height: 930 });
    await page.goto(baseUrl + '/en/project/');
    const contents = page.locator('details[data-page-contents]');
    await contents.locator('summary').click();
    await contents.locator('a').last().click();
    assert.match(page.url(), /#impact$/);
    assert.equal(await page.locator('#impact').count(), 1);
    await page.goto(baseUrl + '/fr/programme-de-travail/wp1/');
    const activity = page.locator('#activity-wp1-1 details');
    await activity.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.notEqual(await activity.getAttribute('open'), null);
    await page.goto(baseUrl + '/fr/actualites-et-evenements/' + articleSlugs.fr + '/');
    await page.locator('header a[hreflang="en"]').click();
    await page.waitForURL('**/en/news-and-events/' + articleSlugs.en + '/');
    await page.goto(baseUrl + '/en/results-and-resources/document-library/');
    const first = page.locator('[data-catalogue-entry]').first();
    assert.equal(await first.getAttribute('data-language'), 'en');
    await page.locator('select[name="language"]').selectOption('fr');
    await page.locator('form button[type="submit"]').click();
    await first.waitFor({ state: 'hidden', timeout: 3000 });
    await page.locator('form button[type="reset"]').click();
    await first.waitFor({ state: 'visible', timeout: 3000 });
    assert.deepEqual(errors, []);
    assert.deepEqual(violations, []);
    return { visits, screenshots, accessibilityScans, internalLinks: links.size };
  } finally {
    await browser.close();
  }
}
