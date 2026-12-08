import type { Locale } from '../i18n/navigation';
import type { ImageMetadata } from 'astro';

export type Localized<T> = Record<Locale, T>;
export type WorkPackageId = string;
export type InstitutionId = string;
export type Committee = string;
export type ResultsTopic = 'competencies' | 'curriculum' | 'programme' | 'pedagogy' | 'clinical' | 'library';

export interface Publication {
	publicationStatus: 'draft' | 'published';
	authorizationStatus: 'pending' | 'authorized' | 'restricted';
}

export interface ImageAsset extends Publication {
	src: string;
	local?: ImageMetadata;
	width: number;
	height: number;
	alt: string;
	caption?: string;
	credit?: string;
	sources?: readonly { src: string; width: number }[];
}

export interface Institution {
	id: InstitutionId;
	key?: string;
	acronym?: string;
	name: string;
	country: Localized<string>;
	website?: string;
	description?: string;
	logo?: ImageAsset;
	partnerSchool?: boolean;
}

export interface Person extends Publication {
	id: string;
	fullName?: string;
	portrait?: Partial<Localized<ImageAsset>>;
	academicTitle?: Partial<Localized<string>>;
	grade?: Partial<Localized<string>>;
	professionalEmail?: string;
	discipline?: Partial<Localized<string>>;
	expertise?: Partial<Localized<string>>;
	institution: InstitutionId;
	workPackages: readonly WorkPackageId[];
	institutionalRole?: Partial<Localized<string>>;
	assignments: readonly ('coordination' | 'work-package-coordinator' | 'twinning-team')[];
	committees: readonly Committee[];
}

export interface GovernanceMembership {
	group: string;
	personId: string;
	institutionId?: InstitutionId;
	role?: string;
}

export interface Activity {
	id: string;
	title: Localized<string>;
	description?: string;
	relatedArticleIds?: readonly string[];
	relatedResourceIds?: readonly string[];
}

export interface WorkPackage {
	id: WorkPackageId;
	code: string;
	title: Localized<string>;
	description?: string;
	activities: readonly Activity[];
	fundingScope?: string;
	leaderIds?: readonly string[];
	focus?: readonly Localized<string>[];
	relatedArticleIds?: readonly string[];
	relatedResourceIds?: readonly string[];
}

export interface Article extends Publication {
	id: string;
	translationKey: string;
	slug: string;
	language: Locale;
	title: string;
	summary: string;
	eventDate?: string;
	publicationDate: string;
	location?: string;
	category: 'news' | 'event' | 'workshop';
	categoryLabel?: string;
	workPackage?: WorkPackageId;
	workPackages?: readonly WorkPackageId[];
	activity?: string;
	activities?: readonly string[];
	featuredImage?: ImageAsset;
	context?: string;
	bodyHtml?: string;
	participants?: readonly string[];
	workCompleted?: string;
	outcomes?: string;
	perspectives?: string;
	gallery?: readonly ImageAsset[];
	relatedResourceIds?: readonly string[];
	relatedArticleIds?: readonly string[];
	relatedMediaIds?: readonly string[];
	attachments?: readonly { label: string; href: string }[];
}

export type ResourceCategory = 'reports' | 'frameworks' | 'methodology' | 'education' | 'publications' | 'communications' | 'international';
export type ResourceLanguage = Locale | 'multilingual';

export interface Resource extends Publication {
	id: string;
	title: string;
	authors: readonly string[];
	date?: string;
	version?: string;
	category: ResourceCategory;
	categoryLabel?: string;
	workPackage?: WorkPackageId;
	workPackages?: readonly WorkPackageId[];
	activity?: string;
	activities?: readonly string[];
	topic?: ResultsTopic;
	language: ResourceLanguage;
	format?: string;
	summary: string;
	access: { type: 'consultation' | 'download' | 'external'; href: string };
}

type ContentReference = { type: 'article' | 'resource'; id: string };

export type Media = Publication & {
	id: string;
	language: Locale;
	workPackages?: readonly WorkPackageId[];
	title: string;
	summary?: string;
} & (
	| { kind: 'gallery'; photos: readonly ImageAsset[] }
	| { kind: 'video'; provider?: 'youtube' | 'vimeo'; videoId?: string; externalHref?: string; transcriptHref?: string }
	| { kind: 'press'; outlet: string; date?: string; source: ContentReference | { type: 'external'; href: string } }
	| { kind: 'communication'; source?: ContentReference | { type: 'external'; href: string } }
);

export interface ContactInformation extends Publication {
	id: string;
	institution?: InstitutionId;
	label: Localized<string>;
	description?: string;
	email?: string;
	telephone?: string;
	address?: readonly string[];
}

export interface CompetencyNode {
	id: string;
	title: string;
	description?: string;
}

export interface CompetencyFramework extends Publication {
	macroCompetencies: readonly (CompetencyNode & {
		subCompetencies: readonly (CompetencyNode & { capacities: readonly CompetencyNode[] })[];
	})[];
}

export type CurriculumContribution = 'direct' | 'indirect' | 'absent';

export interface CurriculumAnalysis extends Publication {
	subCompetencies: readonly { id: string; title: string }[];
	rows: readonly {
		id: string;
		title: string;
		contributions: Partial<Record<string, CurriculumContribution>>;
	}[];
	gaps: readonly { title: string; description: string }[];
}
