import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { events, legalSections, locales, localizedPath, resultsAndResources, sections, workProgramme } from '../src/i18n/navigation.ts';

const environments = [
	['dev', process.env.JUMLAGE_DEV_URL ?? 'http://localhost:4321'],
	['preview', process.env.JUMLAGE_PREVIEW_URL ?? 'http://localhost:4322'],
];
if (process.env.JUMLAGE_PRODUCTION_URL) environments.push(['vercel', process.env.JUMLAGE_PRODUCTION_URL]);
const screenshots = process.env.JUMLAGE_CONTENT_SCREENSHOTS;
const resultSlugs = {
	fr: ['referentiel-de-competences', 'analyse-curriculaire', 'evolution-du-cursus-et-de-l-internat', 'innovation-pedagogique', 'modernisation-clinique', 'bibliotheque-documentaire'],
	en: ['competency-framework', 'curriculum-analysis', 'curriculum-and-internship-development', 'teaching-innovation', 'clinical-modernisation', 'document-library'],
};

const routes = locales.flatMap(locale => ['', ...[...sections, events, ...legalSections].map(section => section[locale].slug),
	...['wp1', 'wp2', 'wp3'].map(id => `${workProgramme[locale].slug}/${id}`),
	...resultSlugs[locale].map(id => `${resultsAndResources[locale].slug}/${id}`),
].map(slug => ({ locale, path: localizedPath(locale, slug) })));

async function readContent(page, base, { locale, path }, capture) {
	const url = new URL(path, base);
	const response = await page.goto(url.href, { waitUntil: 'load' });
	assert.equal(response?.status(), 200, url.href);
	assert.equal(new URL(page.url()).pathname.replace(/\/?$/u, '/'), path, url.href);
	assert.equal(await page.locator('html').getAttribute('lang'), locale, url.href);
	const main = page.locator('main');
	assert.equal(await main.locator('h1').count(), 1, url.href);
	assert.ok((await main.locator('h1').textContent())?.trim(), url.href);
	assert.equal(await page.locator('[data-editorial-preview]').count(), 0, url.href);
	assert.doesNotMatch(await page.content(), /\/__editorial-preview\/|institutional-review\.json/u, url.href);
	const imageSelector = 'body > header img, main img, footer img';
	const imageElements = page.locator(imageSelector);
	await imageElements.evaluateAll(images => {
		for (const image of images) if (image.getClientRects().length) image.loading = 'eager';
	});
	await page.waitForFunction(selector => Array.from(document.querySelectorAll(selector))
		.every(image => !image.getClientRects().length || (image.complete && image.naturalWidth > 0)), imageSelector);
	const images = await imageElements.evaluateAll(elements => elements.filter(image => image.getClientRects().length)
		.map(image => ({ alt: image.alt, source: image.currentSrc })));
	if (capture) {
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		await page.screenshot({ path: capture, fullPage: true, animations: 'disabled', style: 'astro-dev-toolbar { display: none }' });
	}
	return {
		// Astro uses different optimized asset URLs in dev and in builds.
		images: images.map(({ alt, source }) => {
			const parsed = new URL(source);
			return { alt, external: parsed.origin === url.origin ? undefined : parsed.href };
		}),
		content: await page.locator('main h1, main h2, main h3, main p, main li, main dd, main dt, main summary, main figcaption, footer p')
			.evaluateAll(elements => elements.map(element => element.textContent.replace(/\s+/gu, ' ').trim())),
		navigation: await page.locator('body > header a[href], main a[href], footer a[href]').evaluateAll(links => links.map(link => ({
			text: link.textContent.replace(/\s+/gu, ' ').trim(), href: link.getAttribute('href'),
		}))),
	};
}

test('the public development server and production builds render the same institutional content', { timeout: 120000 }, async t => {
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
	page.setDefaultTimeout(10000);
	if (screenshots) await mkdir(screenshots, { recursive: true });
	for (const route of routes) {
		let expected;
		for (const [name, base] of environments) {
			const capture = screenshots && route.path === localizedPath(route.locale)
				? resolve(screenshots, `${name}-${route.locale}.png`) : undefined;
			const actual = await readContent(page, base, route, capture);
			expected ??= actual;
			assert.deepEqual(actual, expected, `${name} differs from public development on ${route.path}`);
		}
	}
	t.diagnostic(`${routes.length} bilingual routes compared across ${environments.map(([name]) => name).join(', ')}`);
});
