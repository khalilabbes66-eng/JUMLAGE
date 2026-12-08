import { env } from 'node:process';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({ options: { port: { type: 'string' } }, allowPositionals: true });
const defaultPort = env.npm_lifecycle_event === 'dev' ? '4321' : '4388';
const requestedPort = values.port ?? positionals[0] ?? defaultPort;
if (positionals.length > (values.port ? 0 : 1) || !/^[1-9]\d{0,4}$/u.test(requestedPort) || Number(requestedPort) > 65535) {
	throw new Error('Usage: npm run dev -- [--port <port>]');
}
if (env.VERCEL || env.JUMLAGE_ADAPTER === 'vercel') throw new Error('Institutional review requires a local development server.');

env.JUMLAGE_EDITORIAL_PREVIEW = '1';
const { dev } = await import('astro');
const review = await dev({ server: { host: '127.0.0.1', port: Number(requestedPort) } });
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, () => { void review.stop(); });
}
