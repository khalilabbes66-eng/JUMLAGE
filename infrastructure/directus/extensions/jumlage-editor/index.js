import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Reuse Directus's own error classes from its pinned image, including the same identity used by its API.
const requireFromDirectus = createRequire(realpathSync('/directus/node_modules/@directus/api/package.json'));
const { ForbiddenError } = await import(pathToFileURL(requireFromDirectus.resolve('@directus/errors')).href);

const ordinary = new Set(['pages','institutions','people','committees','work_packages','activities','articles','categories','resources','media','contact_information']);
const workflow = new Set(['content_translations','articles_translations','resources_translations','media_translations','file_assets']);
const draft = new Set(['draft', 'pending_review']);
const links = new Set(['committee_id','person_id','work_package_id','article_id','resource_id','category_id',
  'media_id','institution_id','activity_id','asset_id','page_id','file_id','setting_id','contact_id']);
const custom = new Set(['languages','site_settings','committee_members','people_work_packages','articles_categories',
  'resources_categories','articles_resources','articles_media','media_gallery_entries']);
const forbidden = () => { throw new ForbiddenError(); };

function scalarReference(field, value) {
  if (value === null || typeof value === 'string') return value;
  const key = field === 'language_code' ? 'code' : 'id';
  if (value && typeof value === 'object' && Object.keys(value).length === 1 && typeof value[key] === 'string') return value[key];
  return forbidden();
}

function validateTranslations(value) {
  if (Array.isArray(value)) {
    // Directus Studio uses explicit operations on edits. Arrays can deselect existing translations.
    forbidden();
  }
  if (!value || typeof value !== 'object' ||
      Object.keys(value).some(key => !['create','update','delete'].includes(key) || !Array.isArray(value[key])) ||
      (value.delete && value.delete.length)) forbidden();
}

export default function register({ filter }) {
  for (const mode of ['create','update','delete']) {
    filter('items.' + mode, async (payload, { collection, keys }, context) => {
      const { accountability, database } = context;
      if (!accountability || accountability.admin) return payload;
      if (!ordinary.has(collection) && !workflow.has(collection) && !custom.has(collection)) return payload;
      if (mode === 'delete' || custom.has(collection)) forbidden();
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) forbidden();

      const normalized = { ...payload };
      if (ordinary.has(collection)) {
        if (mode === 'update' && Object.keys(normalized).some(key => key !== 'translations')) forbidden();
        if ('translations' in normalized) {
          if (mode === 'create' && Array.isArray(normalized.translations)) normalized.translations = { create: normalized.translations };
          validateTranslations(normalized.translations);
          if (mode === 'create' && normalized.translations.update?.length) forbidden();
        }
        for (const key of Object.keys(normalized)) {
          if (links.has(key)) normalized[key] = scalarReference(key, normalized[key]);
        }
        return normalized;
      }

      if ((mode === 'create' && 'authorization_status' in normalized && normalized.authorization_status !== 'not_requested')
          || ('publication_status' in normalized && !draft.has(normalized.publication_status))
          || 'gallery_entries' in normalized || (mode === 'create' && 'id' in normalized)) forbidden();
      const references = Object.keys(normalized).filter(key => links.has(key) || key === 'language_code');
      for (const key of references) normalized[key] = scalarReference(key, normalized[key]);
      if (mode === 'update') {
        const rows = await database(collection).select('id','publication_status','authorization_status', ...references).whereIn('id', keys ?? []);
        if (rows.length !== keys?.length || rows.some(row => !draft.has(row.publication_status) || row.authorization_status === 'granted' ||
            ('authorization_status' in normalized && normalized.authorization_status !== row.authorization_status) ||
            (normalized.id !== undefined && normalized.id !== row.id) ||
            references.some(key => key !== 'asset_id' && normalized[key] !== row[key]))) forbidden();
      }
      return normalized;
    });
  }
  globalThis[Symbol.for('jumlage.editor.guard')] = true;
}
