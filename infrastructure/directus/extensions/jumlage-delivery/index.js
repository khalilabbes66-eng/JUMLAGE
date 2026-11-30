import { timingSafeEqual } from 'node:crypto';
import { pipeline } from 'node:stream/promises';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const languages = ['fr', 'en'];
const images = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']);
const translations = {
  pages: { shared: [], local: ['body', 'asset_id'] },
  institutions: { shared: ['acronym', 'website_url'], local: ['country_name', 'asset_id'] },
  people: { shared: ['full_name', 'institution_id'], local: ['academic_title', 'discipline', 'expertise', 'asset_id'] },
  committees: { shared: [], local: [] },
  work_packages: { shared: [], local: ['body'] },
  activities: { shared: ['work_package_id'], local: ['body'] },
  categories: { shared: [], local: [] },
  site_settings: { shared: [], local: ['footer_text', 'body', 'asset_id'] },
  contact_information: { shared: ['institution_id', 'email', 'phone'], local: ['address'] },
  articles: { shared: ['event_date', 'work_package_id', 'activity_id'], local: ['body', 'asset_id', 'publication_date', 'location'] },
  resources: { shared: ['document_date', 'version_label', 'work_package_id', 'activity_id'], local: ['asset_id', 'access_mode', 'external_url'] },
  media: { shared: ['kind', 'media_date'], local: ['asset_id', 'alt_text', 'caption', 'outlet', 'external_url', 'transcript_url'] },
};
const dedicated = new Set(['articles', 'resources', 'media']);
const ordered = new Set(['pages','institutions','people','committees','work_packages','activities','categories','contact_information']);
const tableFor = collection => dedicated.has(collection) ? collection + '_translations' : 'content_translations';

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

async function content(db) {
  return db.transaction(async trx => {
    await trx.raw('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const rows = [];
    for (const [collection, { shared, local }] of Object.entries(translations)) {
      const result = await trx({ eligible: 'jumlage_delivery.eligible_translations' })
        .join({ trans: 'public.' + tableFor(collection) }, 'trans.id', 'eligible.translation_id')
        .join({ parent: 'public.' + collection }, 'parent.id', 'eligible.parent_id')
        .where('eligible.collection', collection).whereIn('eligible.language_code', languages)
        .select('eligible.collection', 'eligible.parent_id', 'eligible.translation_id', 'eligible.language_code',
          'trans.title', 'trans.description', ...(collection === 'people' ? [] : ['parent.key']),
          ...(tableFor(collection) === 'content_translations' || dedicated.has(collection) ? ['trans.slug'] : []),
          ...shared.map(field => 'parent.' + field), ...local.map(field => 'trans.' + field))
        .orderBy(ordered.has(collection) ? 'parent.position' : 'parent.id')
        .orderBy('eligible.translation_id');
      rows.push(...result);
    }
    const links = await trx('jumlage_delivery.eligible_links').select('relation', 'source_translation_id', 'target_translation_id')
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

function authorize(req, res, next) {
  const token = process.env.JUMLAGE_DELIVERY_TOKEN ?? '';
  const expected = Buffer.from(token);
  const presented = Buffer.from(req.get('X-JUMLAGE-Delivery') ?? '');
  res.set('Cache-Control', 'private, no-store');
  if (token.length < 32 || presented.length !== expected.length || !timingSafeEqual(presented, expected)) {
    return res.sendStatus(404);
  }
  if (globalThis[Symbol.for('jumlage.editor.guard')] !== true) return res.sendStatus(503);
  next();
}

function register(router, { database, services, getSchema, logger }) {
  router.use(authorize);
  router.get('/editor-ready', (_req, res) => res.json({ data: { ready: true } }));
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
