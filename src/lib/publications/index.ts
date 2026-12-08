import { getCollection } from 'astro:content';
import type { Locale } from '../../i18n/navigation';
import type { Article, ImageAsset } from '../../types/institutional';
import { preparePublicationImage, preparePublicationPdf, publicationMediaPrefix, type OutputAsset } from './assets';
import { canPublish, publicApproval } from './schema';

async function buildPublicationCatalogue() {
	const [articles, events] = await Promise.all([getCollection('articles'), getCollection('events')]);
	const entries = [...articles, ...events];
	const routes = new Set<string>();
	const translations = new Set<string>();
	const kinds = new Map<string, 'articles' | 'events'>();
	const assets = new Map<string, OutputAsset>();
	const images = new Map<string, ReturnType<typeof preparePublicationImage>>();
	const documents = new Map<string, ReturnType<typeof preparePublicationPdf>>();
	const records: Article[] = [];

	async function image(path: string, alt: string, caption?: string): Promise<ImageAsset> {
		let prepared = images.get(path);
		if (!prepared) {
			prepared = preparePublicationImage(path);
			images.set(path, prepared);
		}
		const { width, height, widths, outputs } = await prepared;
		for (const output of outputs) assets.set(output.file, output);
		const sources = outputs.map((asset, index) => ({ src: publicationMediaPrefix + asset.file, width: widths[index] }));
		return { ...publicApproval, src: sources[sources.length - 1].src, width, height, alt, caption, sources };
	}

	for (const entry of entries) {
		const { data } = entry;
		if (!canPublish(data)) continue;
		const routeKey = `${data.language}/${data.slug}`;
		const translationKey = `${data.language}/${data.translationKey}`;
		if (routes.has(routeKey)) throw new Error(`Duplicate article or event route ${routeKey}.`);
		if (translations.has(translationKey)) throw new Error(`Duplicate translation identifier ${translationKey}.`);
		const kind = kinds.get(data.translationKey);
		if (kind && kind !== entry.collection) throw new Error(`A translation identifier cannot link an article and an event (${data.translationKey}).`);
		routes.add(routeKey);
		translations.add(translationKey);
		kinds.set(data.translationKey, entry.collection);
		if (!data.publicationDate || !data.summary) throw new Error(`Publication ${routeKey} is missing its date or summary.`);

		const featuredImage = data.cover && data.coverAlt ? await image(data.cover, data.coverAlt) : undefined;
		const gallery = [];
		for (const photo of data.gallery) gallery.push(await image(photo.image, photo.alt, photo.caption));
		const attachments = [];
		for (const attachment of data.attachments) {
			if (attachment.authorizationStatus !== 'authorized') continue;
			let prepared = documents.get(attachment.file);
			if (!prepared) {
				prepared = preparePublicationPdf(attachment.file);
				documents.set(attachment.file, prepared);
			}
			const document = await prepared;
			assets.set(document.file, document);
			attachments.push({ label: attachment.label, href: publicationMediaPrefix + document.file });
		}
		records.push({ ...publicApproval, id: translationKey, translationKey: data.translationKey, slug: data.slug, language: data.language,
			title: data.title, summary: data.summary, publicationDate: data.publicationDate, category: data.category,
			eventDate: data.eventDate, location: data.location, workPackages: data.workPackages,
			bodyHtml: entry.rendered?.html, featuredImage, gallery, attachments });
	}
	return { records, assets: [...assets.values()] };
}

let catalogue: ReturnType<typeof buildPublicationCatalogue> | undefined;
function publicationCatalogue() {
	if (import.meta.env.DEV) return buildPublicationCatalogue();
	return catalogue ??= buildPublicationCatalogue();
}

export async function listPublications(locale?: Locale): Promise<Article[]> {
	const { records } = await publicationCatalogue();
	return locale ? records.filter(record => record.language === locale) : [...records];
}

export async function listPublicationAssets(): Promise<OutputAsset[]> {
	return (await publicationCatalogue()).assets;
}
