import { readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { anonymous, ApiError, postgres, withAdmin } from './client.mjs';
import { constraints, migrationSql } from './constraints.mjs';
import { languages, model } from './model.mjs';

const snapshotLocation = new URL('./schema.snapshot.json', import.meta.url);
const collectionNames = new Set([...model.groups, ...model.tables].map(c => c.collection));
const fieldKey = f => f.collection + '/' + f.field;
const relationKey = r => fieldKey(r);
const collectionKey = c => c.collection;
const sections = { collections: collectionKey, fields: fieldKey, relations: relationKey };
const request = (api, route, method, body) => api(route, { method, body });
const post = (api, route, body) => request(api, route, 'POST', body);

function restField({ rule, relation, ...field }) {
  return field;
}

async function createModel(api) {
  const current = await api('/schema/snapshot');
  const byName = new Map(current.collections.map(c => [c.collection, c]));
  const fields = new Set(current.fields.map(fieldKey));
  const relations = new Map(current.relations.map(r => [relationKey(r), r]));
  for (const collection of [...model.groups, ...model.tables]) {
    const existing = byName.get(collection.collection);
    if (existing && (existing.meta?.note !== collection.meta.note || !existing.schema !== !collection.schema)) {
      throw new Error('Collection already exists with an unrelated definition: ' + collection.collection);
    }
  }

  // Create collections and fields before connecting foreign keys or inverse aliases.
  for (const group of model.groups) {
    if (!byName.has(group.collection)) await post(api, '/collections', group);
  }
  for (const entry of model.tables) {
    const { fields: declared, ...collection } = entry;
    const name = entry.collection;
    if (!byName.has(name)) {
      await post(api, '/collections', { ...collection, fields: declared.map(restField) });
    } else {
      for (const field of declared) {
        if (!fields.has(name + '/' + field.field)) await post(api, '/fields/' + name, restField(field));
      }
    }
  }

  for (const entry of model.tables) {
    for (const field of entry.fields.filter(f => f.relation)) {
      const { target, reverse, junction, onDelete, sort } = field.relation;
      const existing = relations.get(entry.collection + '/' + field.field);
      if (existing) {
        if (existing.related_collection !== target || existing.meta?.one_field !== (reverse ?? null) ||
            existing.meta?.junction_field !== (junction ?? null) || existing.schema?.on_delete !== onDelete) {
          throw new Error('Existing relation differs: ' + entry.collection + '.' + field.field);
        }
        continue;
      }
      await post(api, '/relations', {
        collection: entry.collection,
        field: field.field,
        related_collection: target,
        schema: { on_delete: onDelete },
        meta: {
          one_field: reverse ?? null,
          junction_field: junction ?? null,
          sort_field: sort ?? null,
          one_deselect_action: onDelete === 'CASCADE' ? 'delete' : 'nullify',
        },
      });
    }
  }
}

function scopedSnapshot(snapshot) {
  const { version, directus, vendor } = snapshot;
  const result = { version, directus, vendor };
  for (const [section, key] of Object.entries(sections)) {
    result[section] = snapshot[section]
      .filter(item => collectionNames.has(item.collection))
      .sort((a, b) => key(a).localeCompare(key(b), 'en'));
  }
  return result;
}

function mergeSnapshot(current, target) {
  const merged = { ...current };
  for (const [section, key] of Object.entries(sections)) {
    const entries = new Map(current[section].map(item => [key(item), item]));
    for (const item of target[section]) entries.set(key(item), item);
    merged[section] = [...entries.values()];
  }
  return merged;
}

function differences(result) {
  return Object.entries(result?.diff ?? {}).flatMap(([section, objects]) =>
    objects.flatMap(item => item.diff.map(change => ({
      section, collection: item.collection, field: item.field, kind: change.kind, path: change.path,
    }))));
}

async function compare(api, snapshot, baseline) {
  const current = baseline ?? await api('/schema/snapshot');
  if (snapshot.directus !== current.directus || snapshot.vendor !== current.vendor || snapshot.version !== current.version) {
    throw new Error('Snapshot and running Directus version or database vendor differ. Use the pinned stack.');
  }
  return post(api, '/schema/diff', mergeSnapshot(current, snapshot));
}

async function migrateStudioValidation(api, snapshot, dryRun) {
  const current = await api('/schema/snapshot');
  const versioned = new Map(snapshot.fields.map(field => [fieldKey(field), field]));
  const live = new Map(current.fields.map(field => [fieldKey(field), field]));
  const fields = [];
  const pending = new Set();
  for (const { collection, fields: declared } of model.tables) {
    for (const field of declared) {
      const generated = field.meta?.hidden || field.field === 'key' ||
        (field.field === 'slug' && ['articles_translations','resources_translations','media_translations'].includes(collection));
      if (!generated || field.meta?.required !== false || field.schema?.is_nullable !== false) continue;
      const key = collection + '/' + field.field;
      const existing = live.get(key);
      const expected = versioned.get(key);
      if (expected?.meta?.required !== false || existing?.meta?.hidden !== expected.meta.hidden ||
          existing.type !== expected.type || !isDeepStrictEqual(existing.schema, expected.schema) ||
          !isDeepStrictEqual(existing.meta.special, expected.meta.special) ||
          typeof existing.meta.required !== 'boolean') {
        throw new Error('Unexpected field definition for the Studio validation migration: ' + key);
      }
      fields.push({ ...existing, meta: { ...existing.meta, required: false } });
      if (existing.meta.required) pending.add(key);
    }
  }
  const diff = await compare(api, { ...snapshot, collections: [], fields, relations: [] }, current);
  const changes = differences(diff);
  if (changes.length !== pending.size || changes.some(change =>
    change.section !== 'fields' || change.kind !== 'E' ||
    !isDeepStrictEqual(change.path, ['meta', 'required']) || !pending.delete(fieldKey(change)))) {
    throw new Error('Unexpected diff. The Studio validation migration only changes approved required flags.');
  }
  if (dryRun || !changes.length) {
    console.log((dryRun ? 'Planned ' : 'Found ') + changes.length + ' Studio validation flag changes.');
    return;
  }
  await post(api, '/schema/apply', diff);
  const updated = await api('/schema/snapshot');
  const updatedFields = new Map(updated.fields.map(field => [fieldKey(field), field]));
  for (const field of fields) {
    const actual = updatedFields.get(fieldKey(field));
    if (!isDeepStrictEqual(actual, field)) throw new Error('Unexpected field change after migration: ' + fieldKey(field));
  }
  const updatedRelations = new Map(updated.relations.map(relation => [relationKey(relation), relation]));
  if (updatedRelations.size !== current.relations.length ||
      current.relations.some(relation => !isDeepStrictEqual(updatedRelations.get(relationKey(relation)), relation))) {
    throw new Error('Unexpected relation change after Studio validation migration.');
  }
  console.log('Updated ' + changes.length + ' generated-field Studio flags. Column definitions and relationships matched the pre-migration state.');
}

async function seedLanguages(api) {
  const existing = await api('/items/languages?fields=code&limit=-1');
  for (const row of languages) {
    if (!existing.some(item => item.code === row.code)) await post(api, '/items/languages', row);
  }
}

async function verify(api, snapshot) {
  const live = scopedSnapshot(await api('/schema/snapshot'));
  for (const [section, items] of Object.entries(sections).map(([section, key]) => [section, new Set(live[section].map(key))])) {
    const missing = snapshot[section].filter(item => !items.has(sections[section](item)));
    if (missing.length) throw new Error('Missing ' + section + ': ' + missing.map(sections[section]).join(', '));
  }
  const result = await compare(api, snapshot);
  const drift = differences(result);
  if (drift.length) throw new Error('Schema snapshot has unexpected differences: ' + JSON.stringify(drift.slice(0, 6)));

  const present = new Set(postgres("SELECT conname FROM pg_constraint WHERE contype IN ('c','u') AND convalidated AND conname LIKE 'j1_%';").split(/\r?\n/));
  if (constraints.some(name => !present.has(name))) throw new Error('A Phase 1 database constraint is missing.');
  const locales = await api('/items/languages?fields=code&filter[code][_in]=fr,en');
  if (locales.length !== languages.length) throw new Error('French and English language records are required.');
  const publicState = postgres(`
    SELECT NOT EXISTS (SELECT 1 FROM public.directus_settings WHERE public_registration IS TRUE)
      AND NOT EXISTS (
        SELECT 1 FROM public.directus_access a JOIN public.directus_permissions p ON p.policy = a.policy
        WHERE a.role IS NULL AND a."user" IS NULL
      );
  `);
  if (publicState !== 't') throw new Error('Phase 1 expects registration and anonymous content permissions to be disabled.');

  for (const route of ['/items/pages', '/items/content_translations', '/items/resources', '/items/file_assets', '/files']) {
    for (const method of route === '/files' ? ['GET'] : ['GET', 'POST']) {
      try {
        await request(anonymous, route, method, method === 'POST' ? {} : undefined);
        throw new Error('Unexpected anonymous access: ' + method + ' ' + route);
      } catch (error) {
        if (!(error instanceof ApiError) || ![401, 403].includes(error.status)) throw error;
      }
    }
  }
  console.log('Verified ' + live.collections.filter(c => c.schema).length + ' data collections, ' +
    model.groups.length + ' Studio folders, ' + live.relations.length + ' relationships, ' +
    constraints.length + ' custom constraints, both languages, matching snapshot and anonymous denials.');
}

async function main(api) {
  const command = process.argv[2];
  if (command === 'build-model') {
    await createModel(api);
    postgres(migrationSql());
    await seedLanguages(api);
    const snapshot = scopedSnapshot(await api('/schema/snapshot'));
    const chunks = Object.entries(snapshot).map(([key, value]) =>
      '  ' + JSON.stringify(key) + ': ' + (Array.isArray(value) ?
        '[\n' + value.map(item => '    ' + JSON.stringify(item)).join(',\n') + '\n  ]' : JSON.stringify(value)));
    await writeFile(snapshotLocation, '{\n' + chunks.join(',\n') + '\n}\n');
    await verify(api, snapshot);
    return;
  }
  if (!['install', 'verify', 'apply-model', 'migrate-studio-validation'].includes(command)) {
    throw new Error('Use install, verify, build-model, apply-model, or migrate-studio-validation.');
  }

  const snapshot = JSON.parse(await readFile(snapshotLocation, 'utf8'));
  if (command === 'migrate-studio-validation') {
    const option = process.argv[3];
    if (option !== undefined && option !== '--dry-run') throw new Error('Use migrate-studio-validation [--dry-run].');
    return migrateStudioValidation(api, snapshot, option === '--dry-run');
  }
  if (command === 'apply-model') await createModel(api);
  if (command === 'install') {
    const result = await compare(api, snapshot);
    const changes = differences(result);
    const unsafe = changes.filter(change => change.kind !== 'N' || change.path?.length ||
      !Object.hasOwn(sections, change.section) || !collectionNames.has(change.collection));
    if (unsafe.length) throw new Error('Install is additive. Resolve existing schema differences first: ' + JSON.stringify(unsafe.slice(0, 6)));
    if (changes.length) await post(api, '/schema/apply', result);
  }
  if (command !== 'verify') {
    postgres(migrationSql());
    await seedLanguages(api);
  }
  await verify(api, snapshot);
}

try {
  await withAdmin(main);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
