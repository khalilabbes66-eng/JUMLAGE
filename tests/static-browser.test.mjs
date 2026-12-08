import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { communicationAndMedia, contact, events, legalSections, locales, localizedPath,
	newsAndEvents, partners, project, resultsAndResources, workProgramme } from '../src/i18n/navigation.ts';

const root = resolve(process.env.JUMLAGE_STATIC_ROOT ?? '.vercel/output/static');
const screenshots = process.env.JUMLAGE_STATIC_SCREENSHOTS;
const results = {
	fr: ['referentiel-de-competences', 'analyse-curriculaire', 'evolution-du-cursus-et-de-l-internat', 'innovation-pedagogique', 'modernisation-clinique', 'bibliotheque-documentaire'],
	en: ['competency-framework', 'curriculum-analysis', 'curriculum-and-internship-development', 'teaching-innovation', 'clinical-modernisation', 'document-library'],
};
const mediaTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
	'.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
const routes = locales.flatMap(locale => ['', ...[project, partners, workProgramme, newsAndEvents, events, resultsAndResources,
	communicationAndMedia, contact, ...legalSections].map(section => section[locale].slug),
	...['wp1', 'wp2', 'wp3'].map(id => `${workProgramme[locale].slug}/${id}`),
	...results[locale].map(id => `${resultsAndResources[locale].slug}/${id}`),
].map(path => ({ locale, path: localizedPath(locale, path) })));

test('the bilingual Vercel artefact works through a static server with no CMS', async t => {
	const server = createServer(async (request, response) => {
		try {
			const url = new URL(request.url, 'http://localhost');
			const name = decodeURIComponent(url.pathname);
			const file = resolve(root, '.' + name + (extname(name) ? '' : name.endsWith('/') ? 'index.html' : '/index.html'));
			if (!file.startsWith(root + sep)) throw new Error('Outside test build');
			const body = await readFile(file);
			response.writeHead(200, { 'Content-Type': mediaTypes[extname(file)] ?? 'application/octet-stream' }).end(body);
		} catch {
			if (!response.headersSent) response.writeHead(404).end();
			else response.destroy();
		}
	}).listen(0, '127.0.0.1');
	t.after(() => server.close());
	await once(server, 'listening');
	const base = `http://127.0.0.1:${server.address().port}`;
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage();
	const requests = [];
	const errors = [];
	page.on('request', request => requests.push(request.url()));
	page.on('pageerror', error => errors.push(error.message));
	if (screenshots) await mkdir(screenshots, { recursive: true });
	for (const width of [390, 768, 1024, 1440, 1920]) {
		await page.setViewportSize({ width, height: 920 });
		for (const { locale, path } of routes) {
			const response = await page.goto(base + path, { waitUntil: 'load' });
			assert.equal(response.status(), 200, path);
			assert.equal(await page.locator('html').getAttribute('lang'), locale);
			assert.equal(await page.locator('h1').count(), 1, path);
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px`);
			if (screenshots && [390, 1440].includes(width) && path === localizedPath(locale)) {
				await page.evaluate(() => document.fonts.ready.then(() => undefined));
				await page.screenshot({ path: resolve(screenshots, `${locale}-home-${width}.png`), animations: 'disabled' });
			}
		}
	}
	await page.setViewportSize({ width: 390, height: 920 });
	await page.goto(base + '/fr/');
	const mobile = page.locator('header details[data-nav-disclosure="mobile"]');
	await mobile.locator('summary').click();
	await mobile.locator('a[href="/fr/projet/"]').click();
	await page.waitForURL(base + '/fr/projet/');
	await page.locator('header a[hreflang="en"]').click();
	await page.waitForURL(base + '/en/project/');
	assert.deepEqual(errors, []);
	assert.ok(requests.every(url => !/onrender\.com|supabase\.co|\/api\//iu.test(url)), 'Public requests stay independent of backend services');
	t.diagnostic(`${routes.length} static routes at five widths, mobile navigation and language switching, zero backend requests`);
});
