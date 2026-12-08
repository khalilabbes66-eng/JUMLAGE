import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { basename, extname, join, relative, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import {
	communicationAndMedia, contact, events, legalSections, locales, localizedPath, newsAndEvents, partners,
	project, resultsAndResources, workProgramme,
} from '../src/i18n/navigation.ts';

const privateRoot = fileURLToPath(new URL('../private-inputs/', import.meta.url));
const reviewUrl = process.env.JUMLAGE_REVIEW_URL;
const publicOutput = process.env.JUMLAGE_REVIEW_PUBLIC_OUTPUT;
const widths = [390, 768, 1024, 1440, 1920];
const photos = ['homepage-group', 'coordinator-portrait'];
const imageTypes = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const textTypes = new Set(['.html', '.css', '.js', '.mjs', '.cjs', '.json', '.map', '.txt', '.xml', '.yml']);
const usualSections = [project, partners, workProgramme, newsAndEvents, events, resultsAndResources,
	communicationAndMedia, contact, ...legalSections];
const resultSlugs = {
	fr: ['referentiel-de-competences', 'analyse-curriculaire', 'evolution-du-cursus-et-de-l-internat',
		'innovation-pedagogique', 'modernisation-clinique', 'bibliotheque-documentaire'],
	en: ['competency-framework', 'curriculum-analysis', 'curriculum-and-internship-development',
		'teaching-innovation', 'clinical-modernisation', 'document-library'],
};
const routes = locales.flatMap(locale => [
	{ locale, path: localizedPath(locale), name: 'home' },
	...usualSections.map(section => ({ locale, path: localizedPath(locale, section[locale].slug), name: section[locale].slug })),
	...['wp1', 'wp2', 'wp3'].map(name => ({ locale, path: localizedPath(locale, `${workProgramme[locale].slug}/${name}`), name })),
	...resultSlugs[locale].map(name => ({ locale, path: localizedPath(locale, `${resultsAndResources[locale].slug}/${name}`), name })),
]);
const screenshots = new Set(['home', 'projet', 'project', 'partenaires-et-gouvernance', 'partners-and-governance', 'contact',
	'referentiel-de-competences', 'competency-framework']);
const captureStyle = 'astro-dev-toolbar { display: none !important; }';
const reviewManifest = async () => JSON.parse(await readFile(join(privateRoot, 'institutional-review.json'), 'utf8'));
const assertContains = (actual, text, label) => assert.ok(actual.includes(text), label);

function plainText(markup) {
	const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
	return markup.replace(/<[^>]*>/gu, ' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/giu, (value, entity) => {
		if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? value;
		const code = entity[1].toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
		return code <= 0x10ffff ? String.fromCodePoint(code) : value;
	}).replace(/\s+/gu, ' ').trim().normalize('NFC');
}

function openingLine(value) {
	const text = plainText(value ?? '');
	assert.ok(text.length >= 40, 'The private source draft should include an editorial paragraph');
	return text.slice(0, 72);
}

async function verifyPhoto(page, id) {
	const image = page.locator(`main img[src*="/__editorial-preview/image/${id}/"]`).first();
	await image.waitFor({ state: 'visible', timeout: 8000 });
	await image.evaluate(element => element.scrollIntoView({ block: 'nearest' }));
	assert.ok((await image.getAttribute('alt'))?.trim(), `${id} should have alternative text`);
	for (const attribute of ['width', 'height']) {
		assert.ok(Number(await image.getAttribute(attribute)) > 0, `${id} should have an explicit ${attribute}`);
	}
	const decoded = await image.evaluate(element => element.decode().then(() => ({ width: element.naturalWidth, src: element.currentSrc })));
	assert.ok(decoded.width > 0, `${id} should decode in Chromium`);
	const response = await page.request.get(decoded.src);
	assert.equal(response.status(), 200, `${id} response`);
	assert.equal(response.headers()['content-type']?.split(';')[0], 'image/webp');
	assert.match(response.headers()['cache-control'], /no-store/u);
	return image;
}

test('the explicit local review displays supplied institutional copy and protected photos at five widths',
	{ skip: !reviewUrl, timeout: 180000 }, async t => {
		const origin = new URL(reviewUrl);
		assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname) && origin.protocol === 'http:' && origin.pathname === '/',
			'Run the institutional review browser test only against the loopback development server');
		const manifest = await reviewManifest();
		const folder = join(privateRoot, 'institutional-review-screenshots');
		await mkdir(folder, { recursive: true });
		const browser = await chromium.launch();
		t.after(() => browser.close());
		const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
		const page = await context.newPage();
		const errors = [];
		const offsite = [];
		page.on('pageerror', () => errors.push('pageerror'));
		page.on('console', message => { if (message.type() === 'error') errors.push('console error'); });
		await context.route('**/*', route => {
			if (new URL(route.request().url()).origin === origin.origin) return route.continue();
			offsite.push('external request');
			return route.abort();
		});

		let captures = 0;
		let images = 0;
		for (const width of widths) {
			await page.setViewportSize({ width, height: 950 });
			for (const { locale, path, name } of routes) {
				const { pages: docs, workPackages, contacts } = manifest.editorReview[locale];
				const response = await page.goto(new URL(path, origin).href, { waitUntil: 'load' });
				assert.equal(response.status(), 200, path);
				assert.equal(await page.locator('html').getAttribute('lang'), locale, path);
				assert.equal(await page.locator('main h1').count(), 1, path);
				assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/u);
				assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px overflows`);
				const text = plainText(await page.locator('main').innerText());
				if (name === 'home') {
					assertContains(text, plainText(docs.home.title), 'Private homepage headline missing');
					assertContains(text, openingLine(docs.home.body), 'Private homepage introduction missing');
					if (locale === 'en') assert.ok(!text.includes(openingLine(manifest.editorReview.fr.pages.home.body)),
						'The English homepage should use its English draft');
					const hero = await verifyPhoto(page, 'homepage-group');
					assert.equal(await hero.getAttribute('loading'), 'eager');
					images++;
				}
				if (name === project[locale].slug) {
					for (const section of ['overview', 'cooperation', 'objectives', 'methodology', 'impact']) {
						assertContains(text, openingLine(docs['project-' + section].body), 'Private project section missing: ' + section);
					}
				}
				if (workPackages[name]?.description) {
					assertContains(text, openingLine(workPackages[name].description), 'Private Work Package description missing: ' + name);
				}
				if (name === 'wp2' && workPackages.wp2.funding_scope) {
					assertContains(text, plainText(workPackages.wp2.funding_scope), 'The complete institutional funding restriction should render');
				}
				if (name === partners[locale].slug || name === contact[locale].slug) {
					const portrait = await verifyPhoto(page, 'coordinator-portrait');
					assert.equal(await portrait.getAttribute('loading'), 'lazy');
					if (name === partners[locale].slug) {
						for (const group of ['institutions', 'support', 'coordination', 'coordinators', 'team', 'restricted', 'extended']) {
							assert.ok(await page.locator('#' + group).isVisible(), 'Governance section missing: ' + group);
							assertContains(text, openingLine(docs['partners-' + group].body), 'Private governance paragraph missing: ' + group);
						}
						for (const [group, count] of [['team', manifest.sourceCounts.team], ['restricted', manifest.sourceCounts.restricted],
							['extended', manifest.sourceCounts.extendedRepresentations]]) {
							assert.equal(await page.locator(`#${group} ul[role="list"] > li`).count(), count, `Source membership count for ${group}`);
						}
						const extended = manifest.sourceCounts.extendedPeople + (locale === 'fr' ? ' personnes' : ' people');
						assert.ok(await page.locator('#extended').getByText(extended, { exact: false }).isVisible(), 'The distinct extended committee count should render');
						await portrait.screenshot({ path: join(folder, `${locale}-portrait-${width}.png`), animations: 'disabled', style: captureStyle });
						captures++;
					} else {
						const addresses = await page.locator('main a[href^="mailto:"]').evaluateAll(links => links.map(link => link.getAttribute('href')));
						assert.ok(Object.values(contacts).every(record => addresses.includes('mailto:' + record.email)), 'The source contact addresses should be clickable');
					}
					images++;
				}
				if (name === legalSections[0][locale].slug) assertContains(text, openingLine(docs['legal-notice'].body), 'Private legal notice missing');
				if (name === legalSections[1][locale].slug) assertContains(text, openingLine(docs['privacy-policy'].body), 'Private privacy policy missing');
				if (name === resultSlugs[locale][0]) {
					const facts = await page.locator('main dl dd').allTextContents();
					assert.ok([7, 33, 136].every(count => facts.includes(String(count))), 'Source competency counts should be visible');
					assert.equal(await page.locator('#result-competencies-macro li').count(), 7, 'Seven source macro-competencies should render');
				}
				if (screenshots.has(name)) {
					await page.evaluate(async () => {
						window.scrollTo(0, 0);
						await document.fonts.ready;
					});
					await page.screenshot({ path: join(folder, `${locale}-${name}-${width}.png`), animations: 'disabled',
						fullPage: name === 'home', style: captureStyle });
					captures++;
				}
			}
		}
		await page.setViewportSize({ width: 390, height: 950 });
		await page.goto(new URL('/fr/', origin).href);
		const mobile = page.locator('header details[data-nav-disclosure="mobile"]');
		await mobile.locator('summary').click();
		await mobile.locator('a[href="/fr/projet/"]').click();
		await page.waitForURL(new URL('/fr/projet/', origin).href);
		await page.locator('header a[hreflang="en"]').click();
		await page.waitForURL(new URL('/en/project/', origin).href);
		const denied = await page.request.get(new URL('/__editorial-preview/image/homepage-group/768.webp', origin).href,
			{ headers: { Host: 'unrelated-review.invalid' } });
		assert.ok([403, 404].includes(denied.status()), 'A non-loopback Host must not receive review images');
			const originDenied = await page.request.get(new URL('/__editorial-preview/image/homepage-group/768.webp', origin).href,
				{ headers: { Origin: 'https://unrelated-review.invalid' } });
			assert.ok([403, 404].includes(originDenied.status()), 'An unrelated origin must not receive review images');
		assert.deepEqual(offsite, []);
		assert.deepEqual(errors, []);
		t.diagnostic(`${routes.length * widths.length} route and viewport visits, ${images} verified photo decodes, ${captures} private screenshots`);
	});

function collectFiles(directory) {
	return readdir(directory, { withFileTypes: true }).then(entries => Promise.all(entries.map(entry => {
		const path = join(directory, entry.name);
		assert.equal(entry.isSymbolicLink(), false, 'The generated output must not link to external source files');
		return entry.isDirectory() ? collectFiles(path) : path;
	}))).then(files => files.flat());
}

const imageSignature = bytes => sharp(bytes).rotate().resize(16, 16, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

test('the production artefact excludes private review text, media and endpoints',
	{ skip: !publicOutput, timeout: 60000 }, async t => {
		const root = resolve(publicOutput);
		const manifest = await reviewManifest();
		const needles = locales.flatMap(locale => ['home', 'project-overview', 'legal-notice', 'privacy-policy'].map(key =>
			openingLine(manifest.editorReview[locale].pages[key].body)));
		const filesToCheck = photos.flatMap(id => [manifest.photographs[id].original, manifest.photographs[id].derivative]);
		const photoBytes = await Promise.all(filesToCheck.map(raw => {
			const path = resolve(privateRoot, raw);
			assert.ok(path.startsWith(privateRoot), 'Private review asset path must stay inside private-inputs');
			return readFile(path);
		}));
		const photoDigests = new Set(photoBytes.map(digest));
		const signatures = await Promise.all(photoBytes.map(imageSignature));
		const files = await collectFiles(root);
		assert.ok(files.some(path => relative(root, path).split(sep).slice(-2).join('/') === 'fr/index.html'), 'Expected a built French homepage');
		for (const path of files) {
			const label = basename(path);
			assert.ok(!/institutional-review|__editorial-preview|homepage-group|coordinator-portrait/iu.test(label), 'A review-only filename reached public output');
			const ext = extname(path).toLowerCase();
			assert.ok(!['.docx', '.xlsx'].includes(ext), 'An institutional source file reached public output');
			if (textTypes.has(ext)) {
				const html = await readFile(path, 'utf8');
				const text = plainText(html);
				assert.ok(!/\/__editorial-preview\/|institutional-review\.json/u.test(html), 'A review endpoint or input reached public output');
				assert.ok(needles.every(needle => !html.includes(needle) && !text.includes(needle)), 'A private review paragraph reached public output');
			}
			if (imageTypes.has(ext)) {
				const image = await readFile(path);
				assert.ok(!photoDigests.has(digest(image)), 'A private review photograph reached public output');
				const candidate = await imageSignature(image);
				for (const signature of signatures) {
					assert.ok(signature.length !== candidate.length || signature.reduce((sum, pixel, index) =>
						sum + Math.abs(pixel - candidate[index]), 0) / signature.length > 8, 'A transformed private review photograph reached public output');
				}
			}
		}
		t.diagnostic(`${files.length} build files checked for private copy, image fingerprints, and preview URLs`);
	});
