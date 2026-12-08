import { pages as en } from './en/pages';
import { pages as fr } from './fr/pages';
import { governanceFor } from './shared/governance';
import { institutionsFor } from './shared/institutions';
import type { StaticPages } from './shared/pages';
import { programmeFor } from './shared/programme';
import type { Locale } from '../i18n/navigation';
import { isPublic } from '../lib/institutional';
import type { SiteContent } from '../lib/site-content';
import type { CompetencyFramework, CurriculumAnalysis, Localized } from '../types/institutional';

export { officialInstitutionWebsite } from './shared/institutions';

const localizedPages: Localized<StaticPages> = { fr, en };
const permanent: Localized<Pick<SiteContent, 'media' | 'resources' | 'contactInformation'>> = {
	fr: { media: [], resources: [], contactInformation: [] },
	en: { media: [], resources: [], contactInformation: [] },
};
const committees = [{ id: 'restricted' }, { id: 'extended' }];

function escapeParagraph(value: string) {
	return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function staticContent(locale: Locale): SiteContent {
	const { people, governance, leadersFor } = governanceFor(locale);
	const { media, resources, contactInformation } = permanent[locale];
	const pages = new Map(Object.entries(localizedPages[locale]).map(([key, { title, description, paragraphs, image }]) => [key, {
		title, description: description ?? '', image,
		body: paragraphs?.join('\n\n'),
		bodyHtml: paragraphs?.map(line => '<p>' + escapeParagraph(line) + '</p>').join('\n'),
	}]));
	return {
		media: media.filter(isPublic), resources, contactInformation: contactInformation.filter(isPublic),
		articles: [], institutions: institutionsFor(locale), people, governance, committees,
		programme: programmeFor(locale, leadersFor), pages,
	};
}

export const competencyFramework: Localized<CompetencyFramework | undefined> = { fr: undefined, en: undefined };
export const curriculumAnalysis: Localized<CurriculumAnalysis | undefined> = { fr: undefined, en: undefined };
