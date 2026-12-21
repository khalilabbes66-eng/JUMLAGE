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
const approvedUrl = process.env.JUMLAGE_APPROVED_URL;
const publicOutput = process.env.JUMLAGE_REVIEW_PUBLIC_OUTPUT;
const widths = [390, 768, 1024, 1440, 1920];
const photos = ['homepage-group', 'coordinator-portrait'];
const imageTypes = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const textTypes = new Set(['.html', '.css', '.js', '.mjs', '.cjs', '.json', '.map', '.txt', '.xml', '.yml']);
const overviewSections = [
	[project, 'project'], [partners, 'partners-and-governance'], [workProgramme, 'work-programme'],
	[newsAndEvents], [events], [resultsAndResources, 'results-and-resources'],
	[communicationAndMedia, 'communication-and-media'], [contact, 'contact'],
	...legalSections.map(section => [section, section.key]),
];
const resultKeys = ['competencies', 'curriculum', 'programme', 'pedagogy', 'clinical', 'library'];
const resultSlugs = {
	fr: ['referentiel-de-competences', 'analyse-curriculaire', 'evolution-du-cursus-et-de-l-internat',
		'innovation-pedagogique', 'modernisation-clinique', 'bibliotheque-documentaire'],
	en: ['competency-framework', 'curriculum-analysis', 'curriculum-and-internship-development',
		'teaching-innovation', 'clinical-modernisation', 'document-library'],
};
const routes = locales.flatMap(locale => [
	{ locale, path: localizedPath(locale), name: 'home', copyKey: 'home' },
	...overviewSections.map(([section, copyKey]) => ({ locale, path: localizedPath(locale, section[locale].slug), name: section[locale].slug, copyKey })),
	...['wp1', 'wp2', 'wp3'].map(name => ({ locale, path: localizedPath(locale, `${workProgramme[locale].slug}/${name}`), name })),
	...resultSlugs[locale].map((name, index) => ({ locale, path: localizedPath(locale, `${resultsAndResources[locale].slug}/${name}`),
		name, copyKey: 'result-' + resultKeys[index], resultTopic: true })),
]);
const captureWidths = [390, 1440];
const captureStyle = 'astro-dev-toolbar { display: none !important; }';
const reviewManifest = async () => JSON.parse(await readFile(join(privateRoot, 'institutional-review.json'), 'utf8'));
const approvedContent = async () => JSON.parse(await readFile(new URL('../src/content/institutional-content.json', import.meta.url), 'utf8'));
const normalize = text => text.replace(/\s+/gu, ' ').trim().normalize('NFC');

function approvedCounts(profiles) {
	const peopleIn = group => profiles.filter(profile => profile.memberships.some(membership => membership.group === group)).length;
	return {
		team: peopleIn('team'),
		restricted: peopleIn('restricted'),
		extendedPeople: peopleIn('extended'),
		extendedRepresentations: profiles.flatMap(profile => profile.memberships).filter(membership => membership.group === 'extended').length,
	};
}

function plainText(markup) {
	const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
	return normalize(markup.replace(/<\/?(?:p|h[1-6]|ol|ul|li|table|tr|th|td|div|section|blockquote|br)\b[^>]*>/giu, ' ')
		.replace(/<\/?[a-z][^>]*>/giu, '').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/giu, (value, entity) => {
		if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? value;
		const code = entity[1].toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
		return code <= 0x10ffff ? String.fromCodePoint(code) : value;
	}));
}

async function assertCopy(locator, source, label) {
	const expected = plainText(source ?? '');
	if (!expected) return;
	assert.ok(await locator.isVisible(), `${label} is not visible`);
	const rendered = normalize(await locator.innerText());
	assert.ok(rendered === expected, `${label} differs from the complete source text`);
}

async function assertDescription(headingArea, source, label) {
	const expected = normalize(source ?? '');
	if (!expected) return;
	const paragraphs = await headingArea.locator('p').evaluateAll(elements => elements
		.filter(element => element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible')
		.map(element => element.innerText));
	assert.ok(paragraphs.some(paragraph => normalize(paragraph) === expected), `${label} omits the complete source paragraph`);
}

async function verifyPhoto(scope, id, source, locale, responses, loading, privateReview) {
	const image = privateReview ? scope.locator(`img[src*="/__editorial-preview/image/${id}/"]`).first()
		: scope.getByRole('img', { name: source.alt[locale], exact: true }).first();
	await image.waitFor({ state: 'visible', timeout: 8000 });
	await image.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
	assert.ok(normalize(await image.getAttribute('alt') ?? '') === normalize(source.alt[locale]), `${id} should have the source alternative text`);
	assert.equal(Number(await image.getAttribute('width')), source.width, `${id} intrinsic width`);
	assert.equal(Number(await image.getAttribute('height')), source.height, `${id} intrinsic height`);
	assert.equal(await image.getAttribute('loading'), loading, `${id} loading policy`);
	const figure = image.locator('xpath=ancestor::figure[1]');
	if (id === 'coordinator-portrait') {
		assert.equal(await figure.getByText(source.caption[locale], { exact: true }).count(), 0,
			'Member portraits must omit the editorial review note');
	} else {
		await assertCopy(figure.locator('figcaption'), source.caption[locale], `${id} caption`);
	}
	const decoded = await image.evaluate(element => element.decode().then(() => {
		const bounds = element.getBoundingClientRect();
		return { width: element.naturalWidth, height: element.naturalHeight, src: element.currentSrc,
			inViewport: bounds.top < innerHeight && bounds.bottom > 0 && bounds.left < innerWidth && bounds.right > 0 };
	}));
	assert.ok(decoded.width > 0 && decoded.height > 0 && decoded.inViewport, `${id} should decode and paint in the viewport`);
	const response = responses.get(decoded.src);
	assert.ok(response, `${id} must have an observed browser image response`);
	assert.equal(response.status(), 200, `${id} response`);
	assert.equal(response.headers()['content-type']?.split(';')[0], 'image/webp');
	if (privateReview) assert.match(response.headers()['cache-control'], /no-store/u);
	else assert.doesNotMatch(decoded.src, /__editorial-preview/u);
	return image;
}

for (const [baseUrl, privateReview] of [[reviewUrl, true], [approvedUrl, false]]) test(
	`the ${privateReview ? 'private review' : 'public site'} displays institutional copy and photographs at five widths`,
	{ skip: !baseUrl, timeout: 240000 }, async t => {
		const origin = new URL(baseUrl);
		assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname) && origin.protocol === 'http:' && origin.pathname === '/',
			'Run the institutional browser test against a loopback server');
		const approved = privateReview ? undefined : await approvedContent();
		const manifest = approved ? { ...approved, editorReview: approved.copy } : await reviewManifest();
		const folder = join(privateRoot, privateReview ? 'institutional-review-full-screenshots' : 'institutional-public-screenshots');
		await mkdir(folder, { recursive: true });
		const browser = await chromium.launch();
		t.after(() => browser.close());
		const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
		const page = await context.newPage();
		const errors = [];
		const offsite = [];
		const responses = new Map();
		page.on('pageerror', () => errors.push('pageerror'));
		page.on('console', message => { if (message.type() === 'error') errors.push('console error'); });
		page.on('response', response => {
			if (response.request().resourceType() === 'image') responses.set(response.url(), response);
		});
		await context.route('**/*', route => {
			if (new URL(route.request().url()).origin === origin.origin) return route.continue();
			offsite.push('external request');
			return route.abort();
		});

		let captures = 0;
		let portraitCrops = 0;
		let images = 0;
		for (const width of widths) {
			await page.setViewportSize({ width, height: 950 });
			for (const { locale, path, name, copyKey, resultTopic } of routes) {
				const { pages: docs, workPackages, activities, contacts } = manifest.editorReview[locale];
				const counts = approved ? approvedCounts(approved.profiles.filter(profile => profile.locales.includes(locale))) : manifest.sourceCounts;
				responses.clear();
				const response = await page.goto(new URL(path, origin).href, { waitUntil: 'load' });
				assert.equal(response.status(), 200, path);
				assert.equal(await page.locator('html').getAttribute('lang'), locale, path);
				const heading = page.locator('main h1');
				await heading.first().waitFor({ state: 'visible', timeout: 8000 });
				assert.equal(await heading.count(), 1, path);
				const robots = page.locator('meta[name="robots"][content*="noindex"]');
				assert.equal(await robots.count(), privateReview ? 1 : 0, path);
				assert.equal(await page.locator('[data-editorial-preview]').count(), privateReview ? 1 : 0, path);
				assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px overflows`);
				const main = page.locator('main');
				const hero = main.locator('header').first();
				if (copyKey) {
					const source = docs[copyKey];
					assert.ok(source, `Private source record missing: ${copyKey}`);
					await assertCopy(hero.locator('h1'), source.title, `${path} headline`);
					await assertDescription(hero, source.description, `${path} introduction`);
					await assertCopy(main.locator('.editorial-prose').first(), source.body, `${path} body copy`);
				}
				if (name === 'home') {
					const heroText = normalize(await hero.innerText());
					if (locale === 'en') assert.ok(!heroText.includes(plainText(manifest.editorReview.fr.pages.home.body)),
						'The English homepage should use its English draft');
					await assertDescription(page.locator('footer'), manifest.footers[locale].footer_text, `${path} footer`);
					await verifyPhoto(hero, 'homepage-group', manifest.photographs['homepage-group'], locale, responses, 'eager', privateReview);
					images++;
				}
				if (name === 'home' || name === workProgramme[locale].slug) {
					for (const [id, workPackage] of Object.entries(workPackages)) {
						const card = main.locator(`a[href="${localizedPath(locale, `${workProgramme[locale].slug}/${id}`)}"]`).first();
						await assertCopy(card.locator('h2,h3'), workPackage.title, `${path} ${id} card title`);
						await assertDescription(card, workPackage.description, `${path} ${id} card`);
					}
				}
				if (name === project[locale].slug) {
					for (const id of ['overview', 'cooperation', 'objectives', 'methodology', 'impact']) {
						const section = main.locator(`#${id}`);
						const source = docs[`project-${id}`];
						await assertCopy(section.locator('h2'), source.title, `${path} ${id} title`);
						await assertDescription(section, source.description, `${path} ${id}`);
						await assertCopy(section.locator('.editorial-prose'), source.body, `${path} ${id} paragraphs`);
					}
				}
				if (workPackages[name]) {
					const workPackage = workPackages[name];
					await assertCopy(hero.locator('h1'), `${name.toUpperCase()} — ${workPackage.title}`, `${path} title`);
					await assertDescription(hero, workPackage.description || plainText(workPackage.body ?? ''), `${path} overview`);
					await assertCopy(main.locator('#funding-scope p'), workPackage.funding_scope, `${path} funding restriction`);
					for (const [id, activity] of Object.entries(activities).filter(([, item]) => item.wp === name)) {
						const item = main.locator(`#activity-${id}`);
						const title = item.locator(':scope > p, :scope > details > summary');
						await assertCopy(title.getByText(activity.title, { exact: true }), activity.title, `${path} ${id} title`);
						if (activity.body) {
							const details = item.locator('details');
							assert.notEqual(await details.getAttribute('open'), null, `${path} ${id} source paragraph defaults to visible`);
							await assertCopy(details.locator('.accordion-body > p').first(), activity.body, `${path} ${id} description`);
						}
					}
				}
				if (name === partners[locale].slug) {
					for (const group of ['institutions', 'support', 'coordination', 'coordinators', 'team', 'restricted', 'extended']) {
						const section = main.locator(`#${group}`);
						assert.ok(await section.isVisible(), 'Governance section missing: ' + group);
						await assertCopy(section.locator('.editorial-prose'), docs[`partners-${group}`].body, `${path} ${group} paragraphs`);
					}
					for (const [group, count] of [['team', counts.team], ['restricted', counts.restricted],
						['extended', counts.extendedRepresentations]]) {
						assert.equal(await main.locator(`#${group} ul[role="list"] > li`).count(), count, `Source membership count for ${group}`);
					}
					const extended = counts.extendedPeople + (locale === 'fr' ? ' personnes' : ' people');
					assert.ok(await main.locator('#extended').getByText(extended, { exact: false }).isVisible(), 'The distinct extended committee count should render');
					const portrait = await verifyPhoto(main.locator('#coordination'), 'coordinator-portrait',
						manifest.photographs['coordinator-portrait'], locale, responses, 'lazy', privateReview);
					await portrait.screenshot({ path: join(folder, `${locale}-portrait-${width}.png`), animations: 'disabled', style: captureStyle });
					portraitCrops++;
					images++;
				}
				if (name === contact[locale].slug) {
					await assertCopy(main.locator('#general-contact .editorial-prose'), docs['contact-general'].body, `${path} contact copy`);
					const addresses = await main.locator('a[href^="mailto:"]').evaluateAll(links => links.map(link => link.getAttribute('href')));
					assert.ok(Object.values(contacts).every(record => addresses.includes('mailto:' + record.email)), 'The source contact addresses should be clickable');
					const contactCards = main.locator('#general-contact, #institutional-contacts');
					for (const [id, record] of Object.entries(contacts)) {
						const card = contactCards.locator(':scope > ul > li').filter({ has: page.locator('a[href^="mailto:"]').filter({ hasText: record.email }) });
						await assertCopy(card.locator('h3'), record.title, `${path} ${id} contact title`);
						await assertDescription(card, record.description, `${path} ${id} contact`);
					}
					await verifyPhoto(main.locator('#institutional-contacts'), 'coordinator-portrait',
						manifest.photographs['coordinator-portrait'], locale, responses, 'lazy', privateReview);
					images++;
				}
				if (name === communicationAndMedia[locale].slug) {
					await verifyPhoto(main.locator('#gallery'), 'homepage-group', manifest.photographs['homepage-group'], locale, responses, 'lazy', privateReview);
					images++;
				}
				if (name === resultsAndResources[locale].slug) {
					for (const [index, id] of resultKeys.entries()) {
						const card = main.locator(`a[href="${localizedPath(locale, `${resultsAndResources[locale].slug}/${resultSlugs[locale][index]}`)}"]`).first();
						assert.ok(await card.isVisible(), `${path} ${id} result card`);
						await assertDescription(card, docs[`result-${id}`].description, `${path} ${id} result card`);
					}
				}
				if (resultTopic) {
					for (const [id, source] of Object.entries(docs).filter(([key]) => key.startsWith(`${copyKey}-`))) {
						const section = main.locator(`#${id}`);
						await assertCopy(section.locator('h2'), source.title, `${path} ${id} title`);
						await assertDescription(section, source.description, `${path} ${id}`);
						await assertCopy(section.locator(id === 'result-competencies-macro' ? 'ol' : '.editorial-prose'), source.body, `${path} ${id} paragraphs`);
					}
				}
				if (copyKey === 'result-competencies') {
					const facts = await main.locator('dl dd').allTextContents();
					const { macroCompetencies, subCompetencies, capacities } = manifest.competencies;
					assert.ok([macroCompetencies, subCompetencies, capacities].every(count => facts.includes(String(count))), 'Source competency counts should be visible');
					assert.equal(await main.locator('#result-competencies-macro li').count(), macroCompetencies, 'All source macro-competencies should render');
				}
				if (captureWidths.includes(width)) {
					await page.evaluate(async () => {
						window.scrollTo(0, 0);
						await document.fonts.ready;
					});
					await page.screenshot({ path: join(folder, `${locale}-${name}-${width}.png`), animations: 'disabled',
						fullPage: true, style: captureStyle });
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
		assert.equal(captures, routes.length * captureWidths.length);
		t.diagnostic(`${routes.length * widths.length} route and viewport visits, ${images} verified photo decodes, ${captures} full-page screenshots and ${portraitCrops} private portrait crops`);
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
	const approved = await approvedContent();
	const needles = locales.flatMap(locale => {
		const approvedText = Object.values(approved.copy[locale].pages).map(page => plainText(page.body ?? ''));
		return Object.values(manifest.editorReview[locale].pages).map(page => plainText(page.body ?? ''))
			.filter(body => body.length >= 72 && !approvedText.some(text => text.includes(body.slice(0, 72))))
			.map(body => body.slice(0, 72));
	});
	const filesToCheck = [];
	const originalDigests = new Set();
	for (const id of photos) {
		const source = manifest.photographs[id];
		originalDigests.add(source.sha256);
		if (approved.photographs[id]) {
			const released = await readFile(new URL(`../src/assets/institutional/${id}.webp`, import.meta.url));
			if (digest(released) === source.derivativeSha256) continue;
		}
		filesToCheck.push(source.original, source.derivative);
	}
		const photoBytes = await Promise.all(filesToCheck.map(raw => {
			const path = resolve(privateRoot, raw);
			assert.ok(path.startsWith(privateRoot), 'Private review asset path must stay inside private-inputs');
			return readFile(path);
		}));
	const photoDigests = new Set([...originalDigests, ...photoBytes.map(digest)]);
		const signatures = await Promise.all(photoBytes.map(imageSignature));
		const files = await collectFiles(root);
		assert.ok(files.some(path => relative(root, path).split(sep).slice(-2).join('/') === 'fr/index.html'), 'Expected a built French homepage');
		for (const path of files) {
			const label = basename(path);
		assert.ok(!/institutional-review|__editorial-preview/iu.test(label), 'A review-only filename reached public output');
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
