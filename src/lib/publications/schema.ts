import { z } from 'astro/zod';

export type PublicationCollection = 'articles' | 'events';
export const publicApproval = { publicationStatus: 'published', authorizationStatus: 'authorized' } as const;
const slug = z.string().trim().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).refine(value => {
	const parsed = new Date(value);
	return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'Use a real calendar date in YYYY-MM-DD format.');
const optionalText = (max: number) => z.string().trim().max(max).optional().transform(value => value || undefined);
const rights = z.enum(['pending', 'authorized', 'restricted']);

export const publicationSchema = (collection: PublicationCollection) => z.object({
	title: z.string().trim().min(1).max(180),
	translationKey: slug,
	slug,
	language: z.enum(['fr', 'en']),
	summary: optionalText(800),
	publicationDate: date.optional(),
	category: collection === 'articles' ? z.literal('news').default('news') : z.enum(['event', 'workshop']).default('event'),
	eventDate: date.optional(),
	location: optionalText(200),
	workPackages: z.array(z.enum(['wp1', 'wp2', 'wp3'])).max(3).default([]).transform(values => [...new Set(values)]),
	cover: optionalText(400),
	coverAlt: optionalText(300),
	gallery: z.array(z.object({
		image: z.string().trim().min(1).max(400),
		alt: z.string().trim().min(1).max(300),
		caption: optionalText(350),
	})).max(20).default([]),
	attachments: z.array(z.object({
		file: z.string().trim().min(1).max(400),
		label: z.string().trim().min(1).max(180),
		authorizationStatus: rights.default('pending'),
	})).max(12).default([]),
	publicationStatus: z.enum(['draft', 'review', 'published', 'archived']).default('draft'),
	authorizationStatus: rights.default('pending'),
}).superRefine((entry, context) => {
	if (!canPublish(entry)) return;
	if (!entry.summary) context.addIssue({ code: 'custom', path: ['summary'], message: 'Published entries need a summary.' });
	if (!entry.publicationDate) context.addIssue({ code: 'custom', path: ['publicationDate'], message: 'Published entries need a publication date.' });
	if (entry.cover && !entry.coverAlt) context.addIssue({ code: 'custom', path: ['coverAlt'], message: 'A cover image needs alternative text.' });
	if (collection === 'events' && !entry.eventDate) context.addIssue({ code: 'custom', path: ['eventDate'], message: 'Published events need an event date.' });
	if (collection === 'events' && !entry.location) context.addIssue({ code: 'custom', path: ['location'], message: 'Published events need a location.' });
});

export function canPublish(entry: { publicationStatus?: string; authorizationStatus?: string }) {
	return entry.publicationStatus === publicApproval.publicationStatus && entry.authorizationStatus === publicApproval.authorizationStatus;
}
