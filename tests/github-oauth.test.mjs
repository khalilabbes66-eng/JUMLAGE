import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { beginGitHubOAuth, callbackPath, finishGitHubOAuth, oauthConfig } from '../src/lib/auth/github-oauth.ts';

const origin = 'https://jumlage.vercel.app';
const env = {
  GITHUB_OAUTH_ORIGIN: origin,
  GITHUB_OAUTH_CLIENT_ID: 'exampleClientId',
  GITHUB_OAUTH_CLIENT_SECRET: 'exampleClientSecretForTestsOnly',
  GITHUB_OAUTH_STATE_SECRET: randomBytes(32).toString('base64url'),
  GITHUB_OAUTH_ALLOWED_USER_IDS: '1001, 1002',
};
const config = oauthConfig(key => env[key]);
assert.ok(config);
const login = origin + '/api/auth?provider=github&site_id=jumlage.vercel.app';
const fixtureToken = 'example_test_token_1234567890';
const repo = { id: 1472844163, full_name: 'khalilabbes66-eng/JUMLAGE', private: true, archived: false, permissions: { push: true } };

function begin() {
  const response = beginGitHubOAuth(new Request(login, { headers: { 'Sec-Fetch-Site': 'same-origin' } }), config);
  assert.equal(response.status, 302);
  const url = new URL(response.headers.get('Location'));
  const cookie = response.headers.get('Set-Cookie');
  const cookiePair = cookie.split(';')[0];
  return { response, url, cookie, cookiePair, state: url.searchParams.get('state') };
}

function callback(state, cookie, code = 'example-code') {
  const params = new URLSearchParams({ state, code });
  return new Request(origin + callbackPath + '?' + params, { headers: cookie ? { Cookie: cookie } : {} });
}

function githubFixture({ userId = 1001, repository = repo, scope = 'repo', fail } = {}) {
  const calls = [];
  const request = async (url, init) => {
    calls.push([url.href, init]);
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    if (fail) throw new Error('private provider details');
    if (url.hostname === 'github.com') {
      assert.equal(url.pathname, '/login/oauth/access_token');
      assert.equal(init.method, 'POST');
      assert.equal(init.body.get('redirect_uri'), origin + callbackPath);
      assert.equal(init.body.get('client_secret'), env.GITHUB_OAUTH_CLIENT_SECRET);
      return Response.json({ access_token: fixtureToken, token_type: 'bearer', scope });
    }
    assert.equal(url.hostname, 'api.github.com');
    assert.equal(init.headers.Authorization, 'Bearer ' + fixtureToken);
    if (url.pathname === '/user') return Response.json({ id: userId, type: 'User' });
    assert.equal(url.pathname, '/repos/khalilabbes66-eng/JUMLAGE');
    return Response.json(repository);
  };
  return { calls, request };
}

test('OAuth uses a trusted canonical redirect, browser-bound state and PKCE', async () => {
  const { response, url, cookie, cookiePair, state } = begin();
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
  assert.match(response.headers.get('Cache-Control'), /no-store/u);
  assert.equal(url.origin, 'https://github.com');
  assert.equal(url.searchParams.get('scope'), 'repo');
  assert.equal(url.searchParams.get('redirect_uri'), origin + callbackPath);
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('allow_signup'), 'false');
  assert.match(cookie, /^__Host-jumlage_oauth=.*; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/u);
  assert.equal(beginGitHubOAuth(new Request(login, { headers: { 'Sec-Fetch-Site': 'cross-site' } }), config).status, 403);
  assert.equal(beginGitHubOAuth(new Request(login.replace(origin, 'https://other.invalid')), config).status, 404);
  assert.equal(beginGitHubOAuth(new Request(login), undefined).status, 503);
  const attemptedRedirect = beginGitHubOAuth(new Request(login + '&redirect_uri=https://other.invalid'), config);
  assert.equal(new URL(attemptedRedirect.headers.get('Location')).searchParams.get('redirect_uri'), origin + callbackPath);
  const github = githubFixture();
  const closed = await finishGitHubOAuth(callback(state, cookiePair), config, github.request);
  assert.equal(closed.status, 200);
  const verifier = github.calls[0][1].body.get('code_verifier');
  assert.equal(url.searchParams.get('code_challenge'), createHash('sha256').update(verifier).digest('base64url'));
});

test('invalid, expired or replayed state and invalid configuration fail closed', async () => {
  const { state, cookiePair } = begin();
  for (const candidate of [
    callback(state), callback(begin().state, cookiePair), callback(state, cookiePair.slice(0, -4) + 'xxxx'),
    callback(state, cookiePair + '; ' + cookiePair), new Request('https://other.invalid' + callbackPath + '?state=' + state),
  ]) {
    const result = await finishGitHubOAuth(candidate, config, () => assert.fail('Unexpected GitHub call'));
    assert.ok([400,404].includes(result.status));
  }
  const parsed = JSON.parse(Buffer.from(cookiePair.split('=')[1].split('.')[0], 'base64url').toString('utf8'));
  const payload = Buffer.from(JSON.stringify({ ...parsed, expires: Date.now() - 1000 })).toString('base64url');
  const signature = createHmac('sha256', config.stateSecret).update(`${origin}\n${config.clientId}\n${payload}`).digest('base64url');
  const expired = await finishGitHubOAuth(callback(state, '__Host-jumlage_oauth=' + payload + '.' + signature), config,
    () => assert.fail('Expired state must not reach GitHub'));
  assert.equal(expired.status, 400);
  assert.equal(oauthConfig(key => key === 'GITHUB_OAUTH_ALLOWED_USER_IDS' ? '1001,1001' : env[key]), undefined);
  assert.equal(oauthConfig(key => key === 'GITHUB_OAUTH_ORIGIN' ? origin + '/redirect' : env[key]), undefined);
});

test('only the two allowlisted users with write access to the intended private repo receive credentials', async () => {
  for (const fixture of [
    { userId: 999 }, { repository: { ...repo, private: false } }, { repository: { ...repo, id: 0 } },
    { repository: { ...repo, permissions: { push: false } } }, { repository: { ...repo, archived: true } },
    { scope: 'public_repo' }, { scope: 'repo,user' }, { fail: true },
  ]) {
    const { state, cookiePair } = begin();
    const result = await finishGitHubOAuth(callback(state, cookiePair), config, githubFixture(fixture).request);
    assert.ok([403,502].includes(result.status));
    assert.match(result.headers.get('Set-Cookie'), /Max-Age=0/u);
    assert.doesNotMatch(await result.text(), /example_test_token|private provider details|exampleClientSecret/u);
  }
  for (const userId of config.users) {
    const { state, cookiePair } = begin();
    const github = githubFixture({ userId });
    const result = await finishGitHubOAuth(callback(state, cookiePair), config, github.request);
    assert.equal(result.status, 200);
    assert.match(result.headers.get('Set-Cookie'), /Max-Age=0/u);
    assert.match(result.headers.get('Cache-Control'), /no-store/u);
    assert.equal(github.calls.length, 3);
  }
});

test('popup handoff only responds once to Decap on the canonical origin and opener', async () => {
  const { state, cookiePair } = begin();
  const response = await finishGitHubOAuth(callback(state, cookiePair), config, githubFixture().request);
  const html = await response.text();
  const [, nonce, script] = /<script nonce="([A-Za-z0-9_-]+)">([\s\S]+?)<\/script>/u.exec(html);
  assert.match(response.headers.get('Content-Security-Policy'), new RegExp("'nonce-" + nonce + "'", 'u'));
  const messages = [];
  const opener = { postMessage(message, target) { messages.push([message, target]); } };
  let listener;
  runInNewContext(script, {
    window: { opener, addEventListener: (_, callback) => { listener = callback; }, removeEventListener: () => { listener = undefined; } },
    location: { pathname: callbackPath }, history: { replaceState: () => {} },
  });
  assert.deepEqual(messages, [['authorizing:github', origin]]);
  listener({ origin: 'https://other.invalid', source: opener, data: 'authorizing:github' });
  listener({ origin, source: {}, data: 'authorizing:github' });
  listener({ origin, source: opener, data: 'another:message' });
  assert.equal(messages.length, 1);
  listener({ origin, source: opener, data: 'authorizing:github' });
  assert.equal(listener, undefined);
  assert.equal(messages.length, 2);
  assert.equal(messages[1][1], origin);
  assert.equal(messages[1][0], 'authorization:github:success:' + JSON.stringify({ provider: 'github', token: fixtureToken }));
});
