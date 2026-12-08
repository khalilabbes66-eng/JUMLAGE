import { z } from 'astro/zod';
import type { Locale } from '../i18n/navigation';
import type { Activity, ContactInformation, ImageAsset, Media, Publication } from '../types/institutional';
import { governanceFromProfiles } from '../content/shared/governance';
import { editorialHtml } from './cms/editorial-html';
import { isPublic, publicHref } from './institutional';
import type { SiteContent } from './site-content';

const staged = { publicationStatus: 'draft', authorizationStatus: 'pending' } as const;
const status = { publicationStatus: z.literal(staged.publicationStatus), authorizationStatus: z.literal(staged.authorizationStatus) };
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
const localeSchema = z.enum(['fr', 'en']);
const wp = z.enum(['wp1', 'wp2', 'wp3']);
const optionalText = z.string().nullish();
const localized = z.object({ fr: z.string(), en: z.string() });
const translation = localized.partial();
const page = z.object({ title: z.string().min(1), description: optionalText, body: optionalText });
const draftCopy = z.object({
	pages: z.record(id, page),
	workPackages: z.record(wp, page.extend({ funding_scope: optionalText, position: z.number().optional() })),
	activities: z.record(id, z.object({ title: z.string(), body: optionalText, wp, position: z.number().optional() })),
	contacts: z.record(id, z.object({ title: z.string(), email: z.email(), description: optionalText, institution: id.nullish() })),
});
const photoSchema = z.object({ ...status, width: z.number().int().positive(), height: z.number().int().positive(),
	alt: localized, caption: localized, personId: id.optional() });
const reviewSchema = z.object({
	...status,
	editorReview: z.object({ fr: draftCopy, en: draftCopy }),
	profiles: z.array(z.object({ ...status, id, fullName: z.string().min(1), institution: id.nullish(), locales: z.array(localeSchema),
		academicTitle: translation.optional(), grade: translation.optional(), discipline: translation.optional(), expertise: translation.optional(),
		institutionalRole: translation.optional(), professionalEmail: z.email().optional(),
		memberships: z.array(z.object({ group: id, institutionId: id.nullish(), role: translation.optional() })),
		workPackages: z.array(z.object({ id: wp, assignment: z.enum(['member', 'coordinator']) })),
	})),
	photographs: z.object({ 'homepage-group': photoSchema.optional(), 'coordinator-portrait': photoSchema.optional() }),
	institutions: z.array(z.object({ id, key: id, acronym: z.string(), name: localized,
		country: localized.optional(), website: localized.optional(), partnerSchool: z.boolean() })),
	competencies: z.object({ macroCompetencies: z.number().int().positive(), subCompetencies: z.number().int().positive(), capacities: z.number().int().positive() }),
	footers: z.object({ fr: z.object({ title: z.string(), footer_text: z.string() }), en: z.object({ title: z.string(), footer_text: z.string() }) }),
});

function plainBody(html?: string | null) {
	return html?.replace(/<br\s*\/?>|<\/(?:p|li|blockquote|h[1-6])>/giu, '\n')
		.replace(/<[^>]*>/gu, '').replaceAll('&amp;', '&').trim() || undefined;
}

export function visibleInstitutionalRecord(record: Publication, editorialReview = false) {
	return isPublic(record) || (import.meta.env.DEV && editorialReview &&
		record.publicationStatus === staged.publicationStatus && record.authorizationStatus === staged.authorizationStatus);
}

type PhotoId = keyof z.infer<typeof reviewSchema>['photographs'];
const widths = [512, 768, 1024, 1440];
function image(id: PhotoId, photo: z.infer<typeof photoSchema>, locale: Locale): ImageAsset {
	const path = `/__editorial-preview/image/${id}/`;
	const terminalWidth = widths.find(width => width >= photo.width) ?? widths[widths.length - 1];
	const sources = widths.filter(width => width <= terminalWidth).map(width => ({ src: `${path}${width}.webp`, width: Math.min(width, photo.width) }));
	return { ...staged, src: `${path}${terminalWidth}.webp`, width: photo.width, height: photo.height,
		alt: photo.alt[locale], caption: photo.caption[locale], sources };
}

export function buildEditorialReview(raw: unknown, locale: Locale, base: SiteContent): SiteContent {
	const review = reviewSchema.parse(raw);
	const draft = review.editorReview[locale];
	const hero = review.photographs['homepage-group'];
	const portrait = review.photographs['coordinator-portrait'];
	const heroImage = hero && image('homepage-group', hero, locale);
	// Public locale clearances stay in the source. The local view uses the selected locale.
	const profiles = review.profiles.map(profile => ({
		...profile,
		locales: [locale],
		institution: profile.institution ?? undefined,
		memberships: profile.memberships.map(membership => ({ ...membership, institutionId: membership.institutionId ?? undefined })),
		portrait: portrait && portrait.personId === profile.id ? { [locale]: image('coordinator-portrait', portrait, locale) } : undefined,
	}));
	const { people, governance, leadersFor } = governanceFromProfiles(locale, profiles);
	const pages = new Map(base.pages);
	const noEmbeddedImages = new Set<string>();
	for (const [key, source] of Object.entries(draft.pages)) {
		const bodyHtml = editorialHtml(source.body, noEmbeddedImages);
		pages.set(key, { title: source.title, description: source.description ?? '', bodyHtml, body: plainBody(bodyHtml),
			image: key === 'home' ? heroImage : undefined });
	}
	const institutions = new Map(base.institutions.map(institution => [institution.id, institution]));
	for (const source of review.institutions) {
		const current = institutions.get(source.id);
		institutions.set(source.id, { ...source, name: source.name[locale], country: source.country ?? { fr: '', en: '' },
			website: (source.website?.[locale] ? publicHref(source.website[locale]) : undefined) ?? current?.website, logo: current?.logo });
	}
	const programme = base.programme.map(item => {
		const key = wp.parse(item.id);
		const source = draft.workPackages[key];
		const activities = Object.entries(draft.activities).filter(([, value]) => value.wp === key)
			.sort(([, a], [, b]) => (a.position ?? 0) - (b.position ?? 0))
			.map(([activityId, activity]): Activity => ({ id: activityId, title: { fr: '', en: '', [locale]: activity.title },
				description: plainBody(editorialHtml(activity.body, noEmbeddedImages)) }));
		return { ...item, title: source ? { ...item.title, [locale]: source.title } : item.title,
			description: source?.description ?? plainBody(editorialHtml(source?.body, noEmbeddedImages)) ?? item.description,
			fundingScope: source?.funding_scope ?? item.fundingScope, activities, leaderIds: leadersFor(item.id) };
	});
	const contacts = Object.entries(draft.contacts).map(([contactId, contact]): ContactInformation => ({ ...staged, id: contactId,
		institution: contact.institution ?? (contactId === 'project' ? undefined : contactId),
		label: { fr: '', en: '', [locale]: contact.title }, email: contact.email, description: contact.description ?? undefined }));
	const groupMedia: Media[] = heroImage ? [{ ...staged, id: 'review-group-photograph', kind: 'gallery', language: locale,
		title: locale === 'fr' ? 'Photographie du groupe' : 'Group photograph', photos: [heroImage] }] : [];
	const footer = review.footers[locale];
	return { ...base, editorialReview: true, pages, institutions: [...institutions.values()], people, governance, programme,
		media: [...base.media, ...groupMedia], contactInformation: contacts, settings: { title: footer.title, footer: footer.footer_text },
		competencyCounts: [review.competencies.macroCompetencies, review.competencies.subCompetencies, review.competencies.capacities] };
}
