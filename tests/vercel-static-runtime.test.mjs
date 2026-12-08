import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const output = new URL('../.vercel/output/', import.meta.url);

test('the Vercel package contains prerendered public and administration pages', async () => {
	for (const locale of ['fr', 'en']) {
		const html = await readFile(new URL(`static/${locale}/index.html`, output), 'utf8');
		assert.match(html, new RegExp(`<html lang="${locale}"`));
		assert.doesNotMatch(html, /onrender\.com|supabase\.co|\/api\/cms\/|\/api\/publications\//u);
	}
	const admin = await readFile(new URL('static/admin/index.html', output), 'utf8');
	assert.match(admin, /noindex, nofollow/u);
	assert.match(admin, /\/admin\/config\.yml/u);
	assert.doesNotMatch(admin, /unpkg\.com|jsdelivr\.net|GITHUB_OAUTH_CLIENT_SECRET/u);
});

test('the packaged OAuth function fails closed without its configuration', async () => {
	for (const name of ['CLIENT_ID', 'CLIENT_SECRET', 'STATE_SECRET', 'ORIGIN', 'ALLOWED_USER_IDS']) {
		delete process.env[`GITHUB_OAUTH_${name}`];
	}
	assert.equal(process.features.require_module, false, 'Run with --no-experimental-require-module');
	const { default: app } = await import(new URL('functions/_render.func/.vercel/output/server/entry.mjs', output));
	const urls = [
		'https://jumlage.vercel.app/api/auth/?provider=github&site_id=jumlage.vercel.app',
		'https://jumlage.vercel.app/api/auth/callback/',
	];
	for (const url of urls) {
		const response = await app.fetch(new Request(url));
		assert.equal(response.status, 503);
		assert.match(response.headers.get('cache-control'), /private, no-store/u);
	}
	const removed = await app.fetch(new Request('https://jumlage.vercel.app/api/cms/assets/fr/unknown'));
	assert.equal(removed.status, 404);
});
