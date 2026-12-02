import { realpathSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Reuse Directus's own error classes from its pinned image, including the same identity used by its API.
const requireFromDirectus = createRequire(realpathSync('/directus/node_modules/@directus/api/package.json'));
const { ForbiddenError } = await import(pathToFileURL(requireFromDirectus.resolve('@directus/errors')).href);

const ordinary = new Set(['pages','institutions','people','committees','work_packages','activities','articles','categories','resources','media','contact_information','site_settings']);
const workflow = new Set(['content_translations','articles_translations','resources_translations','media_translations','file_assets']);
const links = new Set(['committee_id','person_id','work_package_id','article_id','resource_id','category_id',
  'media_id','institution_id','activity_id','asset_id','page_id','file_id','setting_id','contact_id',
  'representation_id','portrait_id','media_translation_id']);
const junctions = new Set(['committee_members','people_work_packages','articles_categories',
  'resources_categories','articles_resources','articles_media','media_gallery_entries']);
const aliases = new Set(['translations','activities','members','committees','team','work_packages',
  'categories','resources','media','gallery_entries']);
const statuses = new Set(['draft','pending_review','published','archived']);
const authorizations = new Set(['not_requested','pending','granted','refused']);
const slugOwners = ['page_id','work_package_id','activity_id','category_id'];
const forbidden = () => { throw new ForbiddenError(); };

function scalarReference(field, value) {
  if (value === null || typeof value === 'string') return value;
  const key = field === 'language_code' ? 'code' : 'id';
  if (value && typeof value === 'object' && Object.keys(value).length === 1 && typeof value[key] === 'string') return value[key];
  return forbidden();
}

function validateOperations(value, mode, allowDelete) {
  if (Array.isArray(value)) {
    if (mode !== 'create') forbidden();
    value = { create: value };
  }
  if (!value || typeof value !== 'object' ||
      Object.keys(value).some(key => !['create','update','delete'].includes(key) || !Array.isArray(value[key])) ||
      (!allowDelete && value.delete?.length) || (mode === 'create' && (value.update?.length || value.delete?.length))) forbidden();
  return value;
}

export default function register({ filter }) {
  for (const mode of ['create','update','delete']) {
    filter('items.' + mode, async (payload, { collection, keys }, context) => {
      const { accountability, database } = context;
      if (!accountability || accountability.admin) return payload;
      if (collection === 'languages') return forbidden();
      if (!ordinary.has(collection) && !workflow.has(collection) && !junctions.has(collection)) return payload;
      if (mode === 'delete') return junctions.has(collection) ? payload : forbidden();
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) forbidden();

      const normalized = { ...payload };
      if (collection === 'categories' && ('programme_package_id' in normalized || 'programme_activity_id' in normalized)) forbidden();
      const references = Object.keys(normalized).filter(key => links.has(key) || key === 'language_code');
      for (const key of references) normalized[key] = scalarReference(key, normalized[key]);
      for (const alias of Object.keys(normalized).filter(key => aliases.has(key))) {
        normalized[alias] = validateOperations(normalized[alias], mode, alias !== 'translations' && alias !== 'activities');
      }
      if ('source_notes' in normalized) forbidden();
      if (mode === 'create' && ordinary.has(collection) && !['people','site_settings'].includes(collection) && !normalized.key) {
        normalized.key = randomUUID();
      }
      if (mode === 'create' && !normalized.slug &&
          (['articles_translations','resources_translations','media_translations'].includes(collection) ||
           (collection === 'content_translations' && slugOwners.some(field => normalized[field])))) {
        const title = typeof normalized.title === 'string' ? normalized.title : '';
        const stem = title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
          .replace(/[^a-z0-9]+/g, '-').slice(0, 110).replace(/^-|-$/g, '');
        normalized.slug = [stem, randomUUID()].filter(Boolean).join('-');
      }
      if (mode === 'update' && ordinary.has(collection) && ('id' in normalized || 'key' in normalized)) {
        const immutable = ['id','key'].filter(key => key in normalized);
        const rows = await database(collection).select(immutable).whereIn('id', keys ?? []);
        if (rows.length !== keys?.length || rows.some(row => immutable.some(key => row[key] !== normalized[key]))) forbidden();
      }
      if (!workflow.has(collection)) return normalized;

      if (('authorization_status' in normalized && !authorizations.has(normalized.authorization_status))
          || ('publication_status' in normalized && !statuses.has(normalized.publication_status))) forbidden();
      if (mode === 'update') {
        const immutable = references.filter(key => key !== 'asset_id');
        const rows = await database(collection).select('id', ...immutable).whereIn('id', keys ?? []);
        if (rows.length !== keys?.length || rows.some(row => (normalized.id !== undefined && normalized.id !== row.id) ||
            immutable.some(key => normalized[key] !== row[key]))) forbidden();
      }
      return normalized;
    });
  }
  globalThis[Symbol.for('jumlage.editor.guard')] = true;
  globalThis[Symbol.for('jumlage.editor.version')] = 19;
}
