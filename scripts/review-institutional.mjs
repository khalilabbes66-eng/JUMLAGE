import { env } from 'node:process';

const [requestedPort = '4388', ...extra] = process.argv.slice(2);
if (extra.length || !/^[1-9]\d{0,4}$/u.test(requestedPort) || Number(requestedPort) > 65535) {
	throw new Error('Usage: npm run review:institutional -- [port]');
}
if (env.VERCEL || env.JUMLAGE_ADAPTER === 'vercel') throw new Error('Institutional review requires a local development server.');

env.JUMLAGE_EDITORIAL_PREVIEW = '1';
const { dev } = await import('astro');
const review = await dev({ server: { host: '127.0.0.1', port: Number(requestedPort) } });
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, () => { void review.stop(); });
}
