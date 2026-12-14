import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const virtualId = 'virtual:jumlage-editorial-preview';
const resolvedId = '\0' + virtualId;
const readerKey = 'jumlage.editorial-preview.reader';
const privatePaths = ['**/[pP][rR][iI][vV][aA][tT][eE]-[iI][nN][pP][uU][tT][sS]/**', '**/.[eE][nN][vV]*/**'];
const widths = new Set([512, 768, 1024, 1440]);
const photo = /^\/__editorial-preview\/image\/(homepage-group|coordinator-portrait)\/(\d+)\.webp$/u;
const bridgeHeaders = {
	'Cache-Control': 'private, no-store, max-age=0',
	'Cross-Origin-Resource-Policy': 'same-origin',
	'Referrer-Policy': 'no-referrer',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'X-Robots-Tag': 'noindex, nofollow, noarchive',
};
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const forwarding = ['forwarded', 'via', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip', 'x-vercel-id'];

function reply(response, status, body) {
	response.statusCode = status;
	response.end(body);
}

function requestIsLocal(request, address) {
	const host = request.headers.host;
	const socket = request.socket;
	if (!address || typeof address === 'string' || !loopback.has(address.address) ||
		!loopback.has(socket.localAddress) || !loopback.has(socket.remoteAddress) ||
		!host || !['localhost', '127.0.0.1'].some(name => host.toLowerCase() === `${name}:${address.port}` ||
			(address.port === 80 && host.toLowerCase() === name)) ||
		forwarding.some(header => request.headers[header] !== undefined)) return false;
	const origin = request.headers.origin;
	const source = request.headers['sec-fetch-site'];
	return (!origin || origin === 'http://' + host) && (!source || source === 'same-origin' || source === 'none');
}

function privateFile(project, filename, maxBytes) {
	try {
		const intended = resolve(project, 'private-inputs');
		const root = realpathSync(intended);
		if (root !== intended) return;
		const path = realpathSync(resolve(root, filename));
		const child = relative(root, path);
		if (!child || child === '..' || child.startsWith('..' + sep) || isAbsolute(child)) return;
		const stat = statSync(path);
		if (stat.isFile() && stat.size <= maxBytes) return { path, version: `${stat.mtimeMs}:${stat.size}` };
	} catch {
		return;
	}
}

function previewServer(server, project) {
	const manifest = 'institutional-review.json';
	const scope = new AsyncLocalStorage();
	const key = Symbol.for(readerKey);
	let model;
	let version;
	const images = new Map();
	const readModel = () => {
		const file = privateFile(project, manifest, 5_000_000);
		if (!file) {
			throw new Error(`Local review requires private-inputs/${manifest}. Prepare it with node private-inputs/prepare-institutional-review.mjs or run npm run dev.`);
		}
		if (file.version !== version) {
			try {
				const value = JSON.parse(readFileSync(file.path, 'utf8').replace(/^\uFEFF/u, ''));
				model = value?.editorReview?.fr && value.editorReview.en ? value : undefined;
			} catch {
				model = undefined;
			}
			version = file.version;
		}
		if (!model) throw new Error(`Local review requires French and English copy in private-inputs/${manifest}. Regenerate the review manifest.`);
		return model;
	};
	readModel();
	const read = () => scope.getStore() === true ? readModel() : undefined;

	globalThis[key] = read;
	server.httpServer?.once('close', () => {
		if (globalThis[key] === read) delete globalThis[key];
	});
	server.middlewares.use((request, response, next) => {
		for (const [name, value] of Object.entries(bridgeHeaders)) response.setHeader(name, value);
		if (!requestIsLocal(request, server.httpServer?.address())) return reply(response, 403);

		const url = request.url ?? '';
		if (!url.startsWith('/__editorial-preview/')) return scope.run(true, next);
		const match = photo.exec(url);
		const width = Number(match?.[2]);
		if (!match || !widths.has(width) || !['GET', 'HEAD'].includes(request.method)) return reply(response, 404);
		const [, id] = match;
		return scope.run(true, async () => {
			const filename = `institutional-review-media/${id}.webp`;
			try {
				if (read()?.photographs?.[id]?.derivative !== filename) return reply(response, 404);
				const file = privateFile(project, filename, 8_000_000);
				if (!file) return reply(response, 404);
				let cached = images.get(url);
				if (cached?.version !== file.version) {
					const { default: sharp } = await import('sharp');
					const input = sharp(file.path, { limitInputPixels: 24_000_000 });
					if ((await input.metadata()).format !== 'webp') return reply(response, 404);
					const bytes = await input.resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
					cached = { version: file.version, bytes };
					images.set(url, cached);
				}
				response.setHeader('Content-Type', 'image/webp');
				response.setHeader('Content-Length', cached.bytes.length);
				return reply(response, 200, request.method === 'HEAD' ? undefined : cached.bytes);
			} catch {
				return reply(response, 404);
			}
		});
	});
}

/** @param {{ requested: boolean; hosted: boolean }} options @returns {import('astro').AstroIntegration} */
export function editorialPreview({ requested, hosted }) {
	return {
		name: 'jumlage-editorial-preview',
		hooks: {
			'astro:config:setup': ({ command, config, logger, updateConfig }) => {
				const dev = command === 'dev';
				const enabled = dev && requested && !hosted;
				if (dev && !enabled && !hosted) {
					logger.info('Serving public institutional content. For private V1.9 copy and photographs, run npm run review:institutional.');
				}
				const plugin = {
					name: 'jumlage-editorial-preview',
					resolveId(id) { if (id === virtualId) return resolvedId; },
					load(id, options) {
						if (id !== resolvedId) return;
						// Only the development SSR graph can access the guarded server closure.
						return enabled && options?.ssr
							? `export const getEditorialPreview = () => globalThis[Symbol.for(${JSON.stringify(readerKey)})]?.();`
							: 'export const getEditorialPreview = () => undefined;';
					},
					configureServer(server) {
						if (enabled) previewServer(server, realpathSync(fileURLToPath(config.root)));
					},
				};
				updateConfig({
					...(enabled ? { server: { host: '127.0.0.1' } } : {}),
					vite: {
						plugins: [plugin],
						...(dev ? {
							// The dev SSR runner cannot evaluate the sanitizer's CommonJS source directly.
							ssr: { external: ['sanitize-html'] },
							server: {
								...(enabled ? { host: '127.0.0.1', cors: false } : {}),
								fs: { deny: [...privatePaths, '.env', '.env.*', '*.{crt,pem}', '**/.git/**'] },
								watch: { ignored: privatePaths },
							},
						} : {}),
					},
				});
			},
		},
	};
}
