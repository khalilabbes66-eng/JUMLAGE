import type { Loader } from 'astro/loaders';
import { lstat, readdir, readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';
import { safePublicationHtml } from './markdown';
import { canPublish, type PublicationCollection } from './schema';

const locales = ['fr', 'en'] as const;
const maxMarkdownBytes = 512 * 1024;
const markdownName = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/u;

function markdownParts(content: string, file: string) {
	const source = content.replace(/^\ufeff/u, '');
	const parts = source.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/u);
	if (!parts) throw new Error(`${file} needs YAML frontmatter.`);
	const document = parseDocument(parts[1], { uniqueKeys: true });
	if (document.errors.length) throw new Error(`${file} has invalid YAML frontmatter.`);
	let data: unknown;
	try { data = document.toJS({ maxAliasCount: 0 }); } catch { throw new Error(`${file} has unsupported YAML aliases.`); }
	if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`${file} frontmatter must be an object.`);
	return { data: data as Record<string, unknown>, body: parts[2] };
}

export function publicationLoader(collection: PublicationCollection): Loader {
	return {
		name: 'authorized-' + collection,
		async load({ config, store, watcher, logger, parseData, renderMarkdown, generateDigest }) {
			const root = new URL(`./src/content/${collection}/`, config.root);
			const repository = await realpath(config.root);
			const sync = async () => {
				store.clear();
				for (const locale of locales) {
					const directory = new URL(locale + '/', root);
					const location = await realpath(directory).catch(error => {
						if (error?.code === 'ENOENT') return undefined;
						throw error;
					});
					if (!location) continue;
					if (location !== resolve(repository, 'src', 'content', collection, locale)) {
						throw new Error(`Publication directory ${collection}/${locale} must be inside the repository and cannot be a symlink.`);
					}
					const entries = await readdir(directory, { withFileTypes: true });
					for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
						if (!entry.name.endsWith('.md')) continue;
						const label = `${collection}/${locale}/${entry.name}`;
						if (!entry.isFile() || !markdownName.test(entry.name)) throw new Error(`Invalid publication path ${label}.`);
						const file = new URL(entry.name, directory);
						if ((await lstat(file)).size > maxMarkdownBytes) throw new Error(`${label} exceeds the Markdown size limit.`);
						const source = await readFile(file, 'utf8');
						const { data, body } = markdownParts(source, label);
						if (data.language !== locale) throw new Error(`${label} language must match its directory.`);
						const filenameSlug = entry.name.slice(0, -3);
						const slug = data.slug == null || (typeof data.slug === 'string' && !data.slug.trim()) ? filenameSlug : data.slug;
						const translationKey = data.translationKey == null || (typeof data.translationKey === 'string' && !data.translationKey.trim())
							? filenameSlug : data.translationKey;
						const id = `${locale}/${typeof slug === 'string' ? slug.trim() : entry.name}`;
						const validated = await parseData({ id, data: { ...data, slug, translationKey }, filePath: fileURLToPath(file) });
						if (!canPublish(validated as { publicationStatus?: string; authorizationStatus?: string })) continue;
						if (store.has(id)) throw new Error(`Duplicate publication slug ${collection}/${id}.`);
						if (!body.trim()) throw new Error(`${label} needs a Markdown body.`);
						// Store only sanitized HTML. No file URL, image imports, original Markdown or drafts enter the collection output.
						const html = safePublicationHtml((await renderMarkdown('---\n{}\n---\n\n' + body)).html);
						if (!html) throw new Error(`${label} needs a visible Markdown body.`);
						store.set({ id, data: validated, digest: generateDigest(source), rendered: { html } });
					}
				}
			};
			await sync();
			if (!watcher) return;
			watcher.add(fileURLToPath(root));
			const rootPath = fileURLToPath(root);
			let refresh = Promise.resolve();
			watcher.on('all', (event, path) => {
				if (!['add', 'change', 'unlink'].includes(event) || !path.startsWith(rootPath) || !path.endsWith('.md')) return;
				refresh = refresh.catch(() => {}).then(sync);
				void refresh.catch(error => logger.error(`Publication reload failed: ${String(error)}`));
			});
		},
	};
}
