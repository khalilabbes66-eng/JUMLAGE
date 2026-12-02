import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

export const directusEnvFile = process.env.JUMLAGE_DIRECTUS_ENV_FILE
  ? resolve(process.env.JUMLAGE_DIRECTUS_ENV_FILE) : fileURLToPath(new URL('../.env', import.meta.url));
const composeFile = fileURLToPath(new URL('../compose.yaml', import.meta.url));
const base = new URL(process.env.JUMLAGE_DIRECTUS_URL ?? 'http://127.0.0.1:8055');
const loopback = base.hostname === '127.0.0.1' && base.protocol === 'http:';
if ((!loopback && base.protocol !== 'https:') || base.pathname !== '/' || base.username || base.password || base.search || base.hash) {
  throw new Error('JUMLAGE_DIRECTUS_URL must point to a loopback HTTP or hosted HTTPS origin.');
}
export const directusOrigin = base.origin;

export class ApiError extends Error {
  constructor(method, route, status, body) {
    const code = body?.errors?.[0]?.extensions?.code;
    const isSensitive = route.startsWith('/auth/') || route.startsWith('/items/');
    const detail = isSensitive ? '' : (body?.errors?.[0]?.message ?? '').slice(0, 300);
    super([method, route.split('?')[0], 'HTTP ' + status, code, detail].filter(Boolean).join(' '));
    this.status = status;
    this.code = code;
  }
}

export function apiClient(token) {
  return async (route, { method = 'GET', body } = {}) => {
    const multipart = body instanceof FormData;
    const response = await fetch(new URL(route, base), {
      method,
      headers: {
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(body !== undefined && !multipart && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined || multipart ? body : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(60_000),
    });
    const text = await response.text();
    const parsed = text && response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : text;
    if (!response.ok) throw new ApiError(method, route, response.status, parsed);
    return parsed?.data ?? parsed;
  };
}

export const anonymous = apiClient();

export async function withAdmin(run) {
  let token = process.env.JUMLAGE_DIRECTUS_TOKEN;
  let session;
  if (!token) {
    if (!loopback) throw new Error('Hosted administration requires an explicitly supplied JUMLAGE_DIRECTUS_TOKEN.');
    const env = parseEnv(await readFile(directusEnvFile, 'utf8'));
    const email = process.env.DIRECTUS_ADMIN_EMAIL ?? env.DIRECTUS_ADMIN_EMAIL;
    const password = process.env.DIRECTUS_ADMIN_PASSWORD ?? env.DIRECTUS_ADMIN_PASSWORD;
    if (!email || !password) throw new Error('Live Directus administrator credentials are required.');
    session = await anonymous('/auth/login', { method: 'POST', body: { email, password, mode: 'json' } });
    token = session.access_token;
  }
  try {
    return await run(apiClient(token));
  } finally {
    if (session?.refresh_token) {
      await anonymous('/auth/logout', {
        method: 'POST', body: { refresh_token: session.refresh_token, mode: 'json' },
      });
    }
  }
}

export function postgres(sql) {
  if (!loopback) {
    if (process.env.PGSSLMODE !== 'verify-full' || !process.env.PGSSLROOTCERT || !process.env.PGHOST || !process.env.PGUSER || !process.env.PGDATABASE) {
      throw new Error('Hosted schema operations require explicit PostgreSQL connection variables and verify-full TLS.');
    }
    const remote = spawnSync('psql', ['-X', '-qAt', '-w', '-v', 'ON_ERROR_STOP=1'], {
      input: sql, encoding: 'utf8', timeout: 120_000,
    });
    if (remote.error) throw new Error('Hosted psql command failed: ' + remote.error.code);
    if (remote.status !== 0) throw new Error('Hosted PostgreSQL command failed: ' + remote.stderr.trim());
    return remote.stdout.trim();
  }
  const args = ['compose', '-f', composeFile];
  if (process.env.JUMLAGE_COMPOSE_OVERRIDE) args.push('-f', process.env.JUMLAGE_COMPOSE_OVERRIDE);
  if (process.env.JUMLAGE_COMPOSE_PROJECT) args.push('-p', process.env.JUMLAGE_COMPOSE_PROJECT);
  args.push('--env-file', directusEnvFile, 'exec', '-T', 'database', 'sh', '-c',
    'exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"');
  const result = spawnSync('docker', args, { input: sql, encoding: 'utf8', timeout: 60_000 });
  if (result.error) throw new Error('PostgreSQL Docker command failed: ' + result.error.code);
  if (result.status !== 0) throw new Error('PostgreSQL command failed: ' + result.stderr.trim());
  return result.stdout.trim();
}
