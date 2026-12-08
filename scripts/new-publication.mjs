import { mkdir, writeFile } from 'node:fs/promises';

const [kind, language, slug] = process.argv.slice(2);
const collection = kind === 'article' ? 'articles' : kind === 'event' ? 'events' : undefined;
if (!collection || !['fr', 'en'].includes(language) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') || slug.length > 120) {
	console.error('Usage: npm run new:article -- fr titre-court (or npm run new:event -- en event-title)');
	process.exit(1);
}

const path = new URL(`../src/content/${collection}/${language}/`, import.meta.url);
await mkdir(path, { recursive: true });
const entry = new URL(`${slug}.md`, path);
const title = slug.split('-').join(' ');
const markdown = `---\ntitle: ${JSON.stringify(title)}\nlanguage: ${language}\ntranslationKey: ${slug}\nslug: ${slug}\ncategory: ${kind === 'event' ? 'event' : 'news'}\npublicationStatus: draft\nauthorizationStatus: pending\n---\n\n`;
try {
	await writeFile(entry, markdown, { flag: 'wx' });
	console.log(`Draft created in src/content/${collection}/${language}/${slug}.md`);
} catch (error) {
	if (error?.code !== 'EEXIST') throw error;
	console.error('A draft with this filename already exists.');
	process.exitCode = 1;
}
