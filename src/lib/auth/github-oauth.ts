import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const callbackPath = '/api/auth/callback/';
const repository = 'khalilabbes66-eng/JUMLAGE';
const repositoryId = 1472844163;
const stateCookie = '__Host-jumlage_oauth';
const stateLifetime = 600;
const stateId = /^[A-Za-z0-9_-]{43}$/u;
const accessToken = /^[A-Za-z0-9_-]{20,512}$/u;
const cookieAttributes = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const expiredCookie = `${stateCookie}=; ${cookieAttributes}; Max-Age=0`;
const securityHeaders = {
	'Cache-Control': 'private, no-store, max-age=0',
	'Referrer-Policy': 'no-referrer',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

type OAuthConfig = {
	origin: string;
	clientId: string;
	clientSecret: string;
	stateSecret: Buffer;
	users: readonly number[];
};

type SignedState = { state: string; verifier: string; expires: number };

const random = () => randomBytes(32).toString('base64url');

export function oauthConfig(getSecret: (name: string) => string | undefined): OAuthConfig | undefined {
	const origin = getSecret('GITHUB_OAUTH_ORIGIN');
	const clientId = getSecret('GITHUB_OAUTH_CLIENT_ID');
	const clientSecret = getSecret('GITHUB_OAUTH_CLIENT_SECRET');
	const secret = getSecret('GITHUB_OAUTH_STATE_SECRET');
	const ids = getSecret('GITHUB_OAUTH_ALLOWED_USER_IDS')?.split(',').map(id => id.trim());
	const url = origin && URL.parse(origin);
	if (!origin || !url || url.protocol !== 'https:' || origin !== url.origin ||
		!clientId || !/^[A-Za-z0-9_]{8,100}$/u.test(clientId) ||
		!clientSecret || !/^[A-Za-z0-9_-]{20,200}$/u.test(clientSecret) ||
		!secret || !stateId.test(secret) || !ids || ids.length !== 2 ||
		ids.some(id => !/^[1-9]\d*$/u.test(id))) return;
	const users = ids.map(Number);
	if (!users.every(Number.isSafeInteger) || users[0] === users[1]) return;
	return { origin, clientId, clientSecret, stateSecret: Buffer.from(secret, 'base64url'), users };
}

function fail(status: number, message: string) {
	return new Response(message, { status, headers: { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' } });
}

function secureEqual(left: string, right: string) {
	const a = Buffer.from(left);
	const b = Buffer.from(right);
	return a.length === b.length && timingSafeEqual(a, b);
}

function signature(payload: string, config: OAuthConfig) {
	return createHmac('sha256', config.stateSecret).update(`${config.origin}\n${config.clientId}\n${payload}`).digest('base64url');
}

function readState(request: Request, config: OAuthConfig, state: string): SignedState | undefined {
	const matches = (request.headers.get('Cookie') ?? '').split(';').map(cookie => cookie.trim())
		.filter(cookie => cookie.startsWith(`${stateCookie}=`));
	if (matches.length !== 1) return;
	const value = matches[0].slice(stateCookie.length + 1);
	const format = /^([A-Za-z0-9_-]{80,255})\.([A-Za-z0-9_-]{43})$/u.exec(value);
	if (!format || !secureEqual(format[2], signature(format[1], config))) return;
	try {
		const parsed: Partial<SignedState> = JSON.parse(Buffer.from(format[1], 'base64url').toString('utf8'));
		const now = Date.now();
		if (typeof parsed.state !== 'string' || !stateId.test(parsed.state) || !secureEqual(parsed.state, state) ||
			typeof parsed.verifier !== 'string' || !stateId.test(parsed.verifier) ||
			typeof parsed.expires !== 'number' || !Number.isSafeInteger(parsed.expires) ||
			parsed.expires <= now || parsed.expires > now + stateLifetime * 1000) return;
		return { state: parsed.state, verifier: parsed.verifier, expires: parsed.expires };
	} catch {
		return;
	}
}

export function beginGitHubOAuth(request: Request, config: OAuthConfig | undefined) {
	if (!config) return fail(503, 'La connexion éditoriale est indisponible.');
	const url = new URL(request.url);
	if (url.origin !== config.origin) return fail(404, 'Adresse introuvable.');
	const initiatedBy = request.headers.get('Sec-Fetch-Site');
	const referrer = request.headers.get('Referer');
	if ((initiatedBy && initiatedBy !== 'same-origin') || (referrer && URL.parse(referrer)?.origin !== config.origin)) {
		return fail(403, 'Ouvrez la connexion depuis la page d’administration.');
	}
	const { searchParams } = url;
	if (searchParams.getAll('provider').length !== 1 || searchParams.get('provider') !== 'github' ||
		searchParams.getAll('site_id').length !== 1 || searchParams.get('site_id') !== url.hostname) {
		return fail(400, 'Requête de connexion invalide.');
	}
	const state = random();
	const verifier = random();
	const payload = Buffer.from(JSON.stringify({ state, verifier, expires: Date.now() + stateLifetime * 1000 })).toString('base64url');
	const destination = new URL('https://github.com/login/oauth/authorize');
	destination.search = new URLSearchParams({
		client_id: config.clientId, redirect_uri: config.origin + callbackPath, scope: 'repo', state,
		code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
		allow_signup: 'false', prompt: 'select_account',
	}).toString();
	return new Response(null, { status: 302, headers: {
		...securityHeaders, Location: destination.href,
		'Set-Cookie': `${stateCookie}=${payload}.${signature(payload, config)}; ${cookieAttributes}; Max-Age=${stateLifetime}`,
	} });
}

async function githubJson<T>(requestFn: typeof fetch, url: URL, init: RequestInit): Promise<T | undefined> {
	const response = await requestFn(url, { ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(7000) });
	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		return;
	}
	return await response.json() as T;
}

function popup(config: OAuthConfig, status: number, result: { token: string } | { message: string }) {
	const nonce = random();
	const message = 'authorization:github:' + ('token' in result ? 'success:' : 'error:') + JSON.stringify({ provider: 'github', ...result });
	const literal = (input: string) => JSON.stringify(input).replaceAll('<', '\\u003c');
	return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connexion éditoriale JUMLAGE</title><p>Vous pouvez fermer cette fenêtre et revenir à l’administration.</p>
<script nonce="${nonce}">
const openerWindow = window.opener;
const origin = ${literal(config.origin)};
const ready = 'authorizing:github';
history.replaceState(null, '', location.pathname);
if (openerWindow) {
	const deliver = (event) => {
		if (event.origin !== origin || event.source !== openerWindow || event.data !== ready) return;
		window.removeEventListener('message', deliver);
		openerWindow.postMessage(${literal(message)}, origin);
	};
	window.addEventListener('message', deliver);
	openerWindow.postMessage(ready, origin);
}
</script></html>`, {
		status, headers: { ...securityHeaders, 'Set-Cookie': expiredCookie, 'Content-Type': 'text/html; charset=utf-8',
			'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` },
	});
}

export async function finishGitHubOAuth(request: Request, config: OAuthConfig | undefined, requestFn = fetch) {
	if (!config) return fail(503, 'La connexion éditoriale est indisponible.');
	const url = new URL(request.url);
	if (url.origin !== config.origin) return fail(404, 'Adresse introuvable.');
	const { searchParams } = url;
	const nonce = searchParams.get('state') ?? '';
	const state = searchParams.getAll('state').length === 1 && stateId.test(nonce) && readState(request, config, nonce);
	if (!state) return fail(400, 'La connexion a expiré. Relancez-la depuis l’administration.');
	const code = searchParams.get('code') ?? '';
	if (searchParams.has('error') || searchParams.getAll('code').length !== 1 || !/^[A-Za-z0-9_-]{8,512}$/u.test(code)) {
		return popup(config, 400, { message: 'La connexion GitHub a été annulée ou a expiré.' });
	}
	const denied = () => popup(config, 403, { message: 'Ce compte ne dispose pas de l’accès éditorial au dépôt privé JUMLAGE.' });
	const unavailable = () => popup(config, 502, { message: 'La connexion à GitHub est temporairement indisponible.' });
	try {
		const exchange = await githubJson<{ access_token?: string; token_type?: string; scope?: string }>(requestFn,
			new URL('https://github.com/login/oauth/access_token'), { method: 'POST', headers: { Accept: 'application/json' },
				body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code,
					redirect_uri: config.origin + callbackPath, code_verifier: state.verifier }) });
		if (!exchange || typeof exchange.access_token !== 'string' || !accessToken.test(exchange.access_token) ||
			exchange.token_type?.toLowerCase() !== 'bearer' || exchange.scope?.trim() !== 'repo') return denied();
		const token = exchange.access_token;
		const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
			'X-GitHub-Api-Version': '2026-03-10' };
		const user = await githubJson<{ id?: number; type?: string }>(requestFn, new URL('https://api.github.com/user'), { headers });
		if (!user || user.type !== 'User' || typeof user.id !== 'number' || !config.users.includes(user.id)) return denied();
		const repo = await githubJson<{ id?: number; private?: boolean; full_name?: string; archived?: boolean;
			permissions?: { push?: boolean } }>(requestFn, new URL('https://api.github.com/repos/' + repository), { headers });
		if (repo?.id !== repositoryId || repo.private !== true || repo.full_name?.toLowerCase() !== repository.toLowerCase() ||
			repo.archived !== false || repo.permissions?.push !== true) return denied();
		return popup(config, 200, { token });
	} catch {
		return unavailable();
	}
}
