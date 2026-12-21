import copy from './institutional-content.json';
import groupPhoto from '../assets/institutional/homepage-group.webp';
import coordinatorPortrait from '../assets/institutional/coordinator-portrait.webp';
import { institutionsFor } from './shared/institutions';
import { workPackages } from '../i18n/homepage';
import type { Locale } from '../i18n/navigation';
import { buildApprovedInstitutionalContent } from '../lib/editorial-review';
import type { SiteContent } from '../lib/site-content';
import type { CompetencyFramework, CurriculumAnalysis, Localized } from '../types/institutional';

export { officialInstitutionWebsite } from './shared/institutions';

const committees = [{ id: 'restricted' }, { id: 'extended' }];

export function staticContent(locale: Locale): SiteContent {
	const base: SiteContent = {
		media: [], resources: [], contactInformation: [], articles: [],
		institutions: institutionsFor(locale), people: [], governance: [], committees, pages: new Map(),
		programme: workPackages.map(({ code, fr, en }) => ({
			id: code.toLowerCase(), code, title: { fr, en }, activities: [],
		})),
	};
	return buildApprovedInstitutionalContent(copy, locale, base, {
		'homepage-group': groupPhoto,
		'coordinator-portrait': coordinatorPortrait,
	});
}

export const competencyFramework: Localized<CompetencyFramework | undefined> = { fr: undefined, en: undefined };
export const curriculumAnalysis: Localized<CurriculumAnalysis | undefined> = { fr: undefined, en: undefined };
