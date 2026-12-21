import { staticContent } from '../content/institutional';
import { getEditorialPreview } from 'virtual:jumlage-editorial-preview';
import { buildEditorialReview } from './editorial-review';
import { sections, type Locale } from '../i18n/navigation';
import type { Article, ContactInformation, GovernanceMembership, ImageAsset, Institution, Media, Person, Resource, WorkPackage } from '../types/institutional';

type PageCopy = { title: string; description: string; body?: string; bodyHtml?: string; image?: ImageAsset };

export type SiteContent = {
	articles: readonly Article[];
	resources: readonly Resource[];
	media: readonly Media[];
	institutions: readonly Institution[];
	people: readonly Person[];
	committees: readonly { id: string; title?: string }[];
	governance: readonly GovernanceMembership[];
	programme: readonly WorkPackage[];
	contactInformation: readonly ContactInformation[];
	pages: ReadonlyMap<string, PageCopy>;
	settings?: { title: string; footer?: string };
	editorialReview?: boolean;
	competencyCounts?: readonly [number, number, number];
};

const approved: Record<Locale, SiteContent> = { fr: staticContent('fr'), en: staticContent('en') };
const reviewCache = new WeakMap<object, Partial<Record<Locale, SiteContent>>>();

export function contentFor(locale: Locale): SiteContent {
	// The virtual loader supplies drafts only inside a guarded localhost review request.
	const raw = getEditorialPreview();
	if (!raw || typeof raw !== 'object') return approved[locale];
	const cached = reviewCache.get(raw) ?? {};
	if (!reviewCache.has(raw)) reviewCache.set(raw, cached);
	return cached[locale] ??= buildEditorialReview(raw, locale, approved[locale]);
}

const overviewKeys = ['project', 'partners-and-governance', 'work-programme', 'news-and-events', 'results-and-resources', 'communication-and-media', 'contact'];

export function overviewKey(locale: Locale, pathname: string) {
	const [, language, section, detail] = pathname.split('/');
	if (language !== locale || detail || !section) return;
	return overviewKeys[sections.findIndex(entry => entry[locale].slug === section)];
}
