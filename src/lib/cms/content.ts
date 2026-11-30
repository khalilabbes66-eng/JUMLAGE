import { convert } from 'html-to-text';
import * as bundled from '../../content/institutional';
import { locales, sections, type Locale } from '../../i18n/navigation';
import type {
  Activity, Article, ContactInformation, ImageAsset, Institution, Media, Person, Resource, WorkPackage,
} from '../../types/institutional';

type Row = {
  collection: string;
  parent_id: string;
  translation_id: string;
  language_code: Locale;
  title: string;
  [field: string]: string | null | undefined;
};
type Link = { relation: string; source_translation_id: string; target_translation_id: string };
type File = { asset_id: string; language_code: Locale; type: string; width: number; height: number; credit?: string };
type GalleryEntry = { media_translation_id: string; asset_id: string; alt_text: string; caption?: string };
export type CmsPayload = { rows: Row[]; links: Link[]; gallery: GalleryEntry[]; files: File[] };
type PageCopy = { title: string; description: string; body?: string; image?: ImageAsset };
export type SiteContent = {
  articles: readonly Article[];
  resources: readonly Resource[];
  media: readonly Media[];
  institutions: readonly Institution[];
  people: readonly Person[];
  committees: readonly { id: string; title?: string }[];
  programme: readonly WorkPackage[];
  contactInformation: readonly ContactInformation[];
  pages: ReadonlyMap<string, PageCopy>;
  settings?: { title: string; footer?: string };
  fromCms: boolean;
};
export type CmsRequest = { content?: Record<Locale, SiteContent>; unavailable?: boolean };

const local: SiteContent = {
  ...bundled, pages: new Map(), committees: [{ id: 'restricted' }, { id: 'extended' }], fromCms: false,
};
const empty: SiteContent = {
  articles: [], resources: [], media: [], institutions: [], people: [], committees: [], programme: [],
  contactInformation: [], pages: new Map(), fromCms: true,
};
const publicStatus = { publicationStatus: 'published', authorizationStatus: 'authorized' } as const;
const raster = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']);
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const resourceCategories = ['reports', 'frameworks', 'methodology', 'education', 'publications', 'communications', 'international'] as const;
const newsCategories = ['news', 'event', 'workshop'] as const;
const resultTopics = ['competencies', 'curriculum', 'programme', 'pedagogy', 'clinical', 'library'] as const;

export const contentFor = (locals: App.Locals, locale: Locale) => locals.cms ? locals.cms.content?.[locale] ?? empty : local;
const plain = (html?: string | null) => html ? convert(html, { wordwrap: false, selectors: [
  { selector: 'a', options: { ignoreHref: true } },
  { selector: 'img', format: 'skip' },
  { selector: 'script', format: 'skip' },
  { selector: 'style', format: 'skip' },
] }).trim() || undefined : undefined;
const localized = (value = '') => ({ fr: value, en: value });
const cleanDate = (value?: string | null) => value?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];

function https(value?: string | null) {
  if (!value || !URL.canParse(value)) return undefined;
  const parsed = new URL(value);
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : undefined;
}

const keys = ['project','partners-and-governance','work-programme','news-and-events','results-and-resources','communication-and-media','contact'];
export function overviewKey(locale: Locale, pathname: string) {
  const [, language, section, detail] = pathname.split('/');
  if (language !== locale || detail || !section) return undefined;
  return keys[sections.findIndex(entry => entry[locale].slug === section)];
}

function group<T>(items: readonly T[], key: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const list = map.get(id);
    if (list) list.push(item);
    else map.set(id, [item]);
  }
  return map;
}

function provider(href: string) {
  if (!URL.canParse(href)) return {};
  const url = new URL(href);
  if (['www.youtube.com', 'youtube.com', 'youtu.be'].includes(url.hostname)) {
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) :
      url.pathname.startsWith('/embed/') ? url.pathname.slice(7) : url.searchParams.get('v');
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) return { provider: 'youtube' as const, videoId: id };
  }
  if (['vimeo.com','player.vimeo.com','www.vimeo.com'].includes(url.hostname)) {
    const id = url.pathname.split('/').at(-1);
    if (id && /^\d+$/.test(id)) return { provider: 'vimeo' as const, videoId: id };
  }
  return {};
}

export function mapCms(payload: CmsPayload): Record<Locale, SiteContent> {
  const byId = new Map(payload.rows.map(row => [row.translation_id, row]));
  const owners = new Map(payload.rows.map(row => [row.collection + ':' + row.language_code + ':' + row.parent_id, row]));
  const find = (collection: string, row: Row, parent?: string | null) => parent ? owners.get(collection + ':' + row.language_code + ':' + parent) : undefined;
  const groupedRows = group(payload.rows, row => row.language_code + ':' + row.collection);
  const rows = (locale: Locale, collection: string) => groupedRows.get(locale + ':' + collection) ?? [];
  const outgoing = group(payload.links, link => link.relation + ':' + link.source_translation_id);
  const incoming = group(payload.links, link => link.relation + ':' + link.target_translation_id);
  const children = (row: Row, relation: string) => (outgoing.get(relation + ':' + row.translation_id) ?? [])
    .map(link => byId.get(link.target_translation_id)).filter((item): item is Row => item?.language_code === row.language_code);
  const parents = (row: Row, relation: string) => (incoming.get(relation + ':' + row.translation_id) ?? [])
    .map(link => byId.get(link.source_translation_id)).filter((item): item is Row => item?.language_code === row.language_code);
  const supportedFiles = new Map(payload.files.map(file => [file.language_code + ':' + file.asset_id, file]));
  const gallery = group(payload.gallery, entry => entry.media_translation_id);
  const file = (row: Row, asset = row.asset_id) => asset && uuid.test(asset) ? supportedFiles.get(row.language_code + ':' + asset) : undefined;
  const filePath = (item: File) => '/api/cms/assets/' + item.language_code + '/' + item.asset_id;
  function image(row: Row, asset?: string | null, alt?: string | null, caption?: string | null): ImageAsset | undefined {
    const item = file(row, asset);
    if (!item || !raster.has(item.type) || !(item.width > 0 && item.height > 0)) return undefined;
    return { ...publicStatus, src: filePath(item), width: item.width, height: item.height,
      alt: alt || row.title, caption: caption || undefined, credit: item.credit };
  }
  function workLinks(row: Row) {
    const activity = find('activities', row, row.activity_id);
    const wp = find('work_packages', row, activity?.work_package_id ?? row.work_package_id);
    return { workPackage: wp?.key ?? undefined, activity: activity?.key ?? undefined };
  }
  function pageContent(row: Row): PageCopy {
    return { title: row.title, description: row.description ?? '', body: plain(row.body), image: image(row) };
  }

  const resources: Resource[] = locales.flatMap(locale => rows(locale, 'resources').flatMap(row => {
    const asset = file(row);
    const href = row.access_mode === 'download' ? (asset && filePath(asset))
      : row.access_mode === 'external' ? https(row.external_url) : (asset ? filePath(asset) : https(row.external_url));
    if (!href) return [];
    const categories = children(row, 'resources_categories');
    const categoryRow = categories[0];
    const category = resourceCategories.find(value => value === categoryRow?.key) ?? 'publications';
    const topic = resultTopics.find(value => categories.some(c => c.key === value));
    return [{ ...publicStatus, id: row.translation_id, language: locale, title: row.title,
      summary: row.description ?? '', authors: [], date: cleanDate(row.document_date), version: row.version_label ?? undefined,
      ...workLinks(row), category, categoryLabel: categoryRow?.title, topic,
      access: { type: row.access_mode === 'download' || row.access_mode === 'external' ? row.access_mode : 'consultation', href } }];
  }));

  function mediaPhotos(row: Row) {
    const entries = gallery.get(row.translation_id) ?? [];
    return entries.map(entry => image(row, entry.asset_id, entry.alt_text, entry.caption))
      .filter((item): item is ImageAsset => Boolean(item));
  }

  const articles: Article[] = locales.flatMap(locale => rows(locale, 'articles').flatMap(row => {
    if (!row.slug || !slug.test(row.slug) || !row.publication_date) return [];
    const categoryRow = children(row, 'articles_categories')[0];
    const category = newsCategories.find(value => value === categoryRow?.key) ?? 'news';
    const relatedMedia = children(row, 'articles_media');
    return [{
      ...publicStatus, id: row.translation_id, translationKey: row.parent_id, slug: row.slug, language: locale,
      title: row.title, summary: row.description ?? '', eventDate: cleanDate(row.event_date),
      publicationDate: cleanDate(row.publication_date) ?? row.publication_date, location: row.location ?? undefined,
      category, categoryLabel: categoryRow?.title, ...workLinks(row),
      context: plain(row.body), featuredImage: image(row),
      gallery: relatedMedia.flatMap(item => (item.kind === 'image' ? [image(item, item.asset_id, item.alt_text, item.caption)] : mediaPhotos(item)))
        .filter((item): item is ImageAsset => Boolean(item)),
      relatedResourceIds: children(row, 'articles_resources').map(item => item.translation_id),
    }];
  }));

  function content(locale: Locale): SiteContent {
    const institutions = rows(locale, 'institutions').flatMap((row): Institution[] => {
      const website = https(row.website_url);
      return website ? [{ id: row.parent_id, name: row.title,
        country: localized(row.country_name ?? ''), website }] : [];
    });
    const committees = rows(locale, 'committees').map(row => ({ id: row.key ?? row.parent_id, title: row.title }));
    const people = rows(locale, 'people').map((row): Person => {
      const portrait = image(row);
      return {
        ...publicStatus, id: row.parent_id, fullName: row.full_name ?? row.title,
        institution: find('institutions', row, row.institution_id)?.parent_id ?? '',
        portrait: portrait && { [locale]: portrait },
        academicTitle: localized(row.academic_title ?? ''), discipline: localized(row.discipline ?? ''), expertise: localized(row.expertise ?? ''),
        institutionalRole: localized(row.title),
        workPackages: parents(row, 'people_work_packages').map(item => item.key ?? item.parent_id),
        committees: parents(row, 'committee_members').map(item => item.key ?? item.parent_id),
        assignments: ['twinning-team'],
      };
    });
    const programme = rows(locale, 'work_packages').map((row): WorkPackage => {
      const id = row.key ?? row.parent_id;
      const activities = rows(locale, 'activities').filter(item => item.work_package_id === row.parent_id)
        .map((item): Activity => ({ id: item.key ?? item.parent_id, title: localized(item.title), description: plain(item.body) ?? item.description ?? undefined }));
      return { id, code: id.toUpperCase(), title: localized(row.title), description: plain(row.body) ?? row.description ?? undefined, activities };
    });
    const contactInformation = rows(locale, 'contact_information').map((row): ContactInformation => ({
      ...publicStatus, id: row.parent_id, label: localized(row.title),
      institution: find('institutions', row, row.institution_id)?.parent_id,
      email: row.email ?? undefined, telephone: row.phone ?? undefined, address: row.address?.split(/\r?\n/).filter(Boolean),
    }));
    const media = rows(locale, 'media').flatMap((row): Media[] => {
      const core = { ...publicStatus, id: row.translation_id, language: locale, title: row.title, summary: row.description ?? undefined };
      const asset = file(row);
      const href = https(row.external_url) ?? (asset ? filePath(asset) : undefined);
      switch (row.kind) {
        case 'gallery': return [{ ...core, kind: 'gallery', photos: mediaPhotos(row) }];
        case 'image': {
          const photo = image(row, row.asset_id, row.alt_text, row.caption);
          return photo ? [{ ...core, kind: 'gallery', photos: [photo] }] : [];
        }
        case 'video': return href ? [{ ...core, kind: 'video', ...provider(href), externalHref: href, transcriptHref: https(row.transcript_url) }] : [];
        case 'press': return href ? [{ ...core, kind: 'press', outlet: row.outlet ?? row.title, date: cleanDate(row.media_date), source: { type: 'external', href } }] : [];
        case 'communication': return [{ ...core, kind: 'communication', source: href ? { type: 'external', href } : undefined }];
        default: return [];
      }
    });
    const pages = new Map(rows(locale, 'pages').map(row => [row.key ?? '', pageContent(row)]));
    const settings = rows(locale, 'site_settings')[0];
    return { fromCms: true, articles, resources, media, institutions, people, programme, committees, contactInformation, pages,
      settings: settings && { title: settings.title, footer: settings.footer_text ?? plain(settings.body) } };
  }

  return { fr: content('fr'), en: content('en') };
}
