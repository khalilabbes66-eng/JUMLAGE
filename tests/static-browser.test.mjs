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
	const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
	const policy = config.headers.find(rule => rule.source === '/(fr|en)(/.*)?').headers
		.find(header => header.key === 'Content-Security-Policy').value;
	const server = createServer(async (request, response) => {
		try {
			const url = new URL(request.url, 'http://localhost');
			const name = decodeURIComponent(url.pathname);
			const file = resolve(root, '.' + name + (extname(name) ? '' : name.endsWith('/') ? 'index.html' : '/index.html'));
			if (!file.startsWith(root + sep)) throw new Error('Outside test build');
			const body = await readFile(file);
			if (extname(file) === '.html') response.setHeader('Content-Security-Policy', policy);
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
	page.on('console', message => {
		if (message.type() === 'error' && /content security policy/i.test(message.text())) errors.push(message.text());
	});
	if (screenshots) await mkdir(screenshots, { recursive: true });
	const alternates = new Map();
	for (const width of [320, 390, 768, 1024, 1440, 1920]) {
		await page.setViewportSize({ width, height: 920 });
		for (const { locale, path } of routes) {
			const response = await page.goto(base + path, { waitUntil: 'load' });
			assert.equal(response.status(), 200, path);
			assert.equal(await page.locator('html').getAttribute('lang'), locale);
			assert.equal(await page.locator('h1').count(), 1, path);
			if (width === 320) {
				const canonical = 'https://jumlage.vercel.app' + path;
				assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), canonical);
				assert.ok((await page.locator('meta[name=description]').getAttribute('content'))?.trim(), path);
				assert.equal(await page.locator('link[hreflang=' + locale + ']').getAttribute('href'), canonical);
				alternates.set(canonical, await page.locator('link[hreflang=' + (locale === 'fr' ? 'en' : 'fr') + ']').getAttribute('href'));
			}
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px`);
			if (screenshots && [390, 1440].includes(width) && path === localizedPath(locale)) {
				await page.evaluate(() => document.fonts.ready.then(() => undefined));
				await page.screenshot({ path: resolve(screenshots, `${locale}-home-${width}.png`), animations: 'disabled' });
			}
		}
	}
	for (const [url, alternate] of alternates) assert.equal(alternates.get(alternate), url);
	const dialog = page.locator('#reading-dialog');
	for (const locale of locales) {
		const index = base + localizedPath(locale, resultsAndResources[locale].slug);
		await page.goto(index);
		for (const width of [360, 1280]) {
			await page.setViewportSize({ width, height: 760 });
			for (const [i, slug] of results[locale].entries()) {
				const href = new URL(slug + '/', index).pathname;
				const card = page.locator('main a[href="' + href + '"]');
				await card.click();
				await dialog.locator('[data-body]:not(:empty)').waitFor({ timeout: 5000 });
				assert.equal(page.url(), index);
				assert.equal(await dialog.locator('a[data-permalink]').getAttribute('href'), base + href);
				assert.ok(await dialog.locator('.reading-scroll').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
				if (screenshots && i === 0 && locale === 'fr') {
					await page.screenshot({ path: resolve(screenshots, 'reading-' + width + '.png'), animations: 'disabled' });
				}
				if (i === 0) {
					const library = dialog.locator('[data-body] a[aria-haspopup="dialog"]').last();
					const libraryUrl = await library.getAttribute('href');
					await library.click();
					await dialog.locator('[data-body]:not(:empty)').waitFor({ timeout: 5000 });
					assert.equal(await dialog.locator('a[data-permalink]').getAttribute('href'), new URL(libraryUrl, base).href);
					assert.equal(page.url(), index);
				}
				if (i % 3 === 0) await page.keyboard.press('Escape');
				else if (i % 3 === 1) await dialog.locator('button').first().click();
				else await page.mouse.click(2, 2);
				await dialog.waitFor({ state: 'hidden', timeout: 2000 });
				assert.ok(await card.evaluate(el => el === document.activeElement));
			}
		}
	}
	await page.setViewportSize({ width: 740, height: 360 });
	await page.goto(base + '/fr/');
	const motion = page.locator('[data-partner-motion]');
	await motion.uncheck();
	assert.equal(await page.locator('avara-marquee[data-running]').count(), 0);
	await motion.check();
	assert.equal(await page.locator('avara-marquee[data-running]').count(), 1);
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	const mobile = page.locator('header details[data-nav-disclosure="mobile"]');
	await mobile.locator('summary').click();
	assert.ok(await mobile.locator('nav').evaluate(nav => nav.getBoundingClientRect().bottom <= innerHeight));
	await page.setViewportSize({ width: 390, height: 920 });
	await mobile.locator('a[href="/fr/projet/"]').click();
	await page.waitForURL(base + '/fr/projet/');
	await page.locator('header a[hreflang="en"]').click();
	await page.waitForURL(base + '/en/project/');
	assert.deepEqual(errors, []);
	assert.ok(requests.every(url => !/onrender\.com|supabase\.co|\/api\//iu.test(url)), 'Public requests stay independent of backend services');
	t.diagnostic(`${routes.length} static routes at six widths, metadata, mobile navigation and language switching, zero backend requests`);
});
