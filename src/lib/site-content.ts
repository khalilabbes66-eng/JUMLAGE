import { staticContent } from '../content/institutional';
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
};

export const contentFor = staticContent;

const overviewKeys = ['project', 'partners-and-governance', 'work-programme', 'news-and-events', 'results-and-resources', 'communication-and-media', 'contact'];

export function overviewKey(locale: Locale, pathname: string) {
	const [, language, section, detail] = pathname.split('/');
	if (language !== locale || detail || !section) return;
	return overviewKeys[sections.findIndex(entry => entry[locale].slug === section)];
}
