import { timingSafeEqual } from 'node:crypto';
import { pipeline } from 'node:stream/promises';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const languages = ['fr', 'en'];
const images = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']);
const translations = {
  pages: { shared: [], local: ['body', 'asset_id'] },
  institutions: { shared: ['acronym', 'website_url', 'is_partner_school'], local: ['country_name', 'asset_id'] },
  people: { shared: ['full_name', 'institution_id', 'portrait_id'], local: ['academic_title', 'grade', 'discipline', 'expertise', 'professional_email', 'asset_id'] },
  committees: { shared: [], local: [] },
  work_packages: { shared: [], local: ['body', 'funding_scope'] },
  activities: { shared: ['work_package_id'], local: ['body'] },
  categories: { shared: [], local: [] },
  site_settings: { shared: [], local: ['footer_text', 'body', 'asset_id'] },
  contact_information: { shared: ['institution_id', 'email', 'phone'], local: ['address'] },
  articles: { shared: ['event_date', 'work_package_id', 'activity_id'], local: ['body', 'asset_id', 'publication_date', 'location'] },
  resources: { shared: ['document_date', 'version_label', 'work_package_id', 'activity_id'], local: ['asset_id', 'access_mode', 'external_url', 'authors', 'document_language'] },
  media: { shared: ['kind', 'media_date', 'work_package_id'], local: ['asset_id', 'alt_text', 'caption', 'outlet', 'external_url', 'transcript_url'] },
};
const dedicated = new Set(['articles', 'resources', 'media']);
const ordered = new Set(['pages','institutions','people','committees','work_packages','activities','categories','contact_information']);
const tableFor = collection => dedicated.has(collection) ? collection + '_translations' : 'content_translations';
const ownerFor = {
  pages: 'page_id', institutions: 'institution_id', people: 'person_id', committees: 'committee_id',
  work_packages: 'work_package_id', activities: 'activity_id', categories: 'category_id', site_settings: 'setting_id',
  contact_information: 'contact_id', articles: 'article_id', resources: 'resource_id', media: 'media_id',
};

const previewRelations = [
  ['committee_members', 'committees', 'committee_id', 'people', 'person_id'],
  ['people_work_packages', 'work_packages', 'work_package_id', 'people', 'person_id'],
  ['articles_categories', 'articles', 'article_id', 'categories', 'category_id'],
  ['resources_categories', 'resources', 'resource_id', 'categories', 'category_id'],
  ['articles_resources', 'articles', 'article_id', 'resources', 'resource_id'],
  ['articles_media', 'articles', 'article_id', 'media', 'media_id'],
];

function fileReferences(db) {
  const branches = [...new Set(Object.keys(translations).map(tableFor))].map(table =>
    db({ eligible: 'jumlage_delivery.eligible_translations' })
      .join({ translation: 'public.' + table }, 'translation.id', 'eligible.translation_id')
      .whereIn('eligible.collection', Object.keys(translations).filter(collection => tableFor(collection) === table))
      .whereNotNull('translation.asset_id')
      .select('translation.asset_id', 'eligible.language_code'),
  );
  branches.push(db({ gallery: 'jumlage_delivery.eligible_gallery_entries' })
    .join({ eligible: 'jumlage_delivery.eligible_translations' }, 'eligible.translation_id', 'gallery.media_translation_id')
    .where('eligible.collection', 'media').select('gallery.asset_id', 'eligible.language_code'));
  branches.push(db({ eligible: 'jumlage_delivery.eligible_translations' })
    .join({ person: 'public.people' }, 'person.id', 'eligible.parent_id')
    .where('eligible.collection', 'people').whereNotNull('person.portrait_id')
    .select({ asset_id: 'person.portrait_id' }, 'eligible.language_code'));
  return db.unionAll(branches, true).as('reference');
}

function usableFiles(db) {
  return db(fileReferences(db))
    .join({ eligible_file: 'jumlage_delivery.eligible_files' }, 'eligible_file.asset_id', 'reference.asset_id')
    .join({ approval: 'public.file_assets' }, 'approval.id', 'reference.asset_id')
    .join({ file: 'public.directus_files' }, 'file.id', 'eligible_file.file_id')
    .where('file.filesize', '<=', 4_000_000)
    .whereNotNull('file.filename_disk');
}

async function previewLinks(trx, rows) {
  const index = new Map(rows.map(row => [[row.collection, row.language_code, row.parent_id].join(':'), row.translation_id]));
  const lookup = (collection, language, id) => index.get([collection, language, id].join(':'));
  const result = [];
  const programme = await trx('public.categories').select('id','programme_package_id','programme_activity_id')
    .whereNotNull('programme_package_id').orWhereNotNull('programme_activity_id');
  const programmeCategories = new Map(programme.map(row => [row.id, row]));
  for (const [relation, source, sourceId, target, targetId] of previewRelations) {
    const fields = relation === 'committee_members' ? ['representation_id','role_fr','role_en']
      : relation === 'people_work_packages' ? ['assignment'] : [];
    const links = await trx('public.' + relation).select(sourceId, targetId, ...fields).orderBy('position').orderBy('id');
    for (const link of links) {
      for (const locale of languages) {
        const from = lookup(source, locale, link[sourceId]);
        const category = target === 'categories' ? programmeCategories.get(link[targetId]) : undefined;
        if (from && category) {
          const destination = category.programme_package_id ? 'work_packages' : 'activities';
          const to = lookup(destination, locale, category.programme_package_id ?? category.programme_activity_id);
          if (to) result.push({ relation: source + '_' + destination, source_translation_id: from, target_translation_id: to });
          continue;
        }
        const to = lookup(target, locale, link[targetId]);
        if (!from || !to) continue;
        result.push({ relation, source_translation_id: from, target_translation_id: to, assignment: link.assignment,
          role_name: link['role_' + locale], representation_translation_id: lookup('institutions', locale, link.representation_id) });
      }
    }
  }
  return result;
}

async function content(db, preview = false) {
  return db.transaction(async trx => {
    await trx.raw('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const rows = [];
    for (const [collection, { shared, local }] of Object.entries(translations)) {
      const selected = preview
        ? trx({ trans: 'public.' + tableFor(collection) })
          .join({ parent: 'public.' + collection }, 'parent.id', 'trans.' + ownerFor[collection])
          .whereIn('trans.language_code', languages).whereNot('trans.publication_status', 'archived')
          .select(trx.raw('?::text AS collection', [collection]), 'parent.id as parent_id', 'trans.id as translation_id', 'trans.language_code')
        : trx({ eligible: 'jumlage_delivery.eligible_translations' })
          .join({ trans: 'public.' + tableFor(collection) }, 'trans.id', 'eligible.translation_id')
          .join({ parent: 'public.' + collection }, 'parent.id', 'eligible.parent_id')
          .where('eligible.collection', collection).whereIn('eligible.language_code', languages)
          .select('eligible.collection', 'eligible.parent_id', 'eligible.translation_id', 'eligible.language_code');
      const result = await selected.select(
          'trans.title', 'trans.description', ...(collection === 'people' ? [] : ['parent.key']),
          ...(tableFor(collection) === 'content_translations' || dedicated.has(collection) ? ['trans.slug'] : []),
          ...shared.filter(field => field !== 'portrait_id').map(field => 'parent.' + field),
          ...(collection === 'people' ? [trx.raw(`(SELECT asset_id FROM jumlage_delivery.eligible_files
            WHERE asset_id = parent.portrait_id) AS portrait_id`)] : []),
          ...local.map(field => 'trans.' + field))
        .orderBy(ordered.has(collection) ? 'parent.position' : 'parent.id')
        .orderBy('trans.id');
      rows.push(...result);
    }
    if (preview) return { rows, links: await previewLinks(trx, rows), gallery: [], files: [] };
    const links = await trx('jumlage_delivery.eligible_links').select('relation', 'source_translation_id', 'target_translation_id',
      'assignment', 'role_name', 'representation_translation_id')
      .orderBy('position').orderBy('target_translation_id');
    const gallery = await trx({ eligible: 'jumlage_delivery.eligible_gallery_entries' })
      .join({ entry: 'public.media_gallery_entries' }, 'entry.id', 'eligible.gallery_entry_id')
      .select('eligible.media_translation_id', 'eligible.asset_id', 'entry.alt_text', 'entry.caption')
      .orderBy('entry.position').orderBy('entry.id');
    const files = await usableFiles(trx).distinct('reference.asset_id', 'reference.language_code',
      'file.type', 'file.width', 'file.height', 'approval.credit');
    return { rows, links, gallery, files };
  });
}

function matchesToken(value, secret) {
  const expected = Buffer.from(secret ?? '');
  const presented = Buffer.from(value ?? '');
  return expected.length >= 32 && presented.length === expected.length && timingSafeEqual(presented, expected);
}

function authorize(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  if (!matchesToken(req.get('X-JUMLAGE-Delivery'), process.env.JUMLAGE_DELIVERY_TOKEN)) {
    return res.sendStatus(404);
  }
  if (globalThis[Symbol.for('jumlage.editor.guard')] !== true) return res.sendStatus(503);
  next();
}

function register(router, { database, services, getSchema, logger }) {
  router.get('/preview-content', async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (process.env.JUMLAGE_PREVIEW_MODE !== 'local' ||
        !matchesToken(req.get('X-JUMLAGE-Preview'), process.env.JUMLAGE_PREVIEW_TOKEN)) return res.sendStatus(404);
    try {
      res.json({ data: await content(database, true) });
    } catch {
      logger.error('JUMLAGE protected preview query failed');
      res.sendStatus(503);
    }
  });
  router.use(authorize);
  router.get('/editor-ready', (_req, res) => res.json({ data: { ready: true, editorVersion: globalThis[Symbol.for('jumlage.editor.version')] } }));
  router.get('/content', async (_req, res) => {
    try {
      res.json({ data: await content(database) });
    } catch {
      logger.error('JUMLAGE delivery content query failed');
      res.sendStatus(503);
    }
  });
  router.get('/files/:locale/:id', async (req, res) => {
    const { locale, id } = req.params;
    if (!languages.includes(locale) || !uuid.test(id)) return res.sendStatus(404);
    try {
      const file = await usableFiles(database).where('reference.language_code', locale).where('reference.asset_id', id)
        .first('file.id', 'file.type', 'file.filename_download');
      if (!file) return res.sendStatus(404);
      // The eligible reference and approved file are checked before opening private storage.
      const service = new services.AssetsService({ schema: await getSchema(), accountability: null });
      const { stream } = await service.getAsset(file.id);
      const inline = images.has(file.type);
      if (!inline) res.attachment(file.filename_download);
      res.set('Content-Type', inline ? file.type : 'application/octet-stream');
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Content-Security-Policy', "default-src 'none'; sandbox");
      await pipeline(stream, res);
    } catch (error) {
      logger.warn({ reason: error?.code ?? error?.name ?? 'unknown' }, 'JUMLAGE private asset read failed');
      if (!res.headersSent && !res.destroyed) res.sendStatus(404);
      else if (!res.destroyed) res.destroy();
    }
  });
}

export default { id: 'jumlage-delivery', handler: register };
