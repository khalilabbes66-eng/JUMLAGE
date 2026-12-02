import { model, translationTable } from './model.mjs';

const checks = [];
const indexes = [];
const sharedSlugs = [];
const column = name => '"' + name + '"';
const value = text => "'" + text.replaceAll("'", "''") + "'";
const table = name => 'public.' + column(name);
const add = (tableName, suffix, definition) => checks.push([tableName, 'j1_' + tableName + '_' + suffix, definition]);
const check = (tableName, suffix, predicate) => add(tableName, suffix, 'CHECK (' + predicate + ')');
const unique = (tableName, suffix, fields) => add(tableName, suffix, 'UNIQUE (' + fields.map(column).join(', ') + ')');

for (const entry of model.tables) {
  const name = entry.collection;
  for (const field of entry.fields) {
    const c = column(field.field);
    const rule = field.rule;
    if (rule?.values) check(name, field.field + '_enum', c + ' IN (' + rule.values.map(value).join(', ') + ')');
    if (rule?.min !== undefined) check(name, field.field + '_min', c + ' >= ' + rule.min);
    if (rule?.regex) check(name, field.field + '_format', c + ' ~ ' + value(rule.regex));
    if (field.type === 'string' && field.schema.is_nullable === false && !rule) {
      check(name, field.field + '_present', 'btrim(' + c + ") <> ''");
    }
    if (field.relation && !field.schema.is_unique) indexes.push([name, [field.field]]);
  }
  if (entry.fields.some(f => f.field === 'publication_status')) {
    check(name, 'publication_gate', "publication_status <> 'published' OR authorization_status = 'granted'");
    indexes.push([name, name === 'file_assets' ? ['publication_status', 'authorization_status'] :
      ['language_code', 'publication_status', 'authorization_status']]);
  }
}

for (const def of model.definitions) {
  const name = translationTable(def);
  unique(name, def.parent + '_locale', [def.parent, 'language_code']);
  if (name === 'content_translations' && def.slug) sharedSlugs.push(def.parent);
  else if (def.slug) unique(name, 'locale_slug', ['language_code', 'slug']);
}

const sharedOwners = model.definitions.filter(def => translationTable(def) === 'content_translations');
check('content_translations', 'single_owner', 'num_nonnulls(' + sharedOwners.map(def => def.parent).join(', ') + ') = 1');
check('content_translations', 'slug_required', 'num_nonnulls(' + sharedSlugs.join(', ') + ') = 0 OR slug IS NOT NULL');

for (const link of model.links) {
  if (link.name === 'committee_members') {
    add(link.name, 'representation', 'UNIQUE NULLS NOT DISTINCT (committee_id, person_id, representation_id)');
  } else {
    unique(link.name, 'pair', [link.sourceField, link.targetField]);
  }
}
unique('media_gallery_entries', 'pair', ['media_translation_id', 'asset_id']);

for (const name of ['articles', 'resources']) {
  check(name, 'programme_reference', 'num_nonnulls(work_package_id, activity_id) <= 1');
}
check('categories', 'programme_reference', 'num_nonnulls(programme_package_id, programme_activity_id) <= 1');
check('articles_translations', 'publication_date_required', "publication_status <> 'published' OR publication_date IS NOT NULL");
check('resources_translations', 'source_required', "publication_status <> 'published' OR CASE access_mode " +
  "WHEN 'download' THEN asset_id IS NOT NULL WHEN 'external' THEN external_url IS NOT NULL " +
  "ELSE asset_id IS NOT NULL OR external_url IS NOT NULL END");

function eligibleTranslation(def) {
  const name = translationTable(def);
  const checks = ["t.publication_status = 'published'", "t.authorization_status = 'granted'", 'lang.enabled'];
  if (name === 'content_translations') checks.push('t.' + def.parent + ' IS NOT NULL');
  let join = '';
  if (def.name === 'people') {
    join = '\nJOIN public.people p ON p.id = t.person_id';
    checks.push('p.active');
  }
  if (def.name === 'categories') {
    join = '\nJOIN public.categories c ON c.id = t.category_id';
    checks.push('c.programme_package_id IS NULL AND c.programme_activity_id IS NULL');
  }
  if (def.local?.some(f => f.field === 'asset_id')) {
    checks.push('(t.asset_id IS NULL OR EXISTS (SELECT 1 FROM jumlage_delivery.eligible_files f WHERE f.asset_id = t.asset_id))');
  }
  if (def.name === 'media') {
    join = '\nJOIN public.media m ON m.id = t.media_id';
    checks.push(`(CASE m.kind
    WHEN 'image' THEN t.asset_id IS NOT NULL AND nullif(btrim(t.alt_text), '') IS NOT NULL
    WHEN 'gallery' THEN EXISTS (SELECT 1 FROM public.media_gallery_entries g WHERE g.media_translation_id = t.id)
      AND NOT EXISTS (
        SELECT 1 FROM public.media_gallery_entries g
        LEFT JOIN jumlage_delivery.eligible_files f ON f.asset_id = g.asset_id
        WHERE g.media_translation_id = t.id AND f.asset_id IS NULL
      )
    WHEN 'communication' THEN t.asset_id IS NOT NULL OR t.external_url IS NOT NULL OR nullif(btrim(t.description), '') IS NOT NULL
    ELSE t.asset_id IS NOT NULL OR t.external_url IS NOT NULL
  END)`);
  }
  return `SELECT '${def.name}'::text AS collection, t.id AS translation_id,
       t.${def.parent} AS parent_id, t.language_code
FROM ${table(name)} t
JOIN public.languages lang ON lang.code = t.language_code${join}
WHERE ${checks.join('\n  AND ')}`;
}

function eligibleLink(link) {
  const governance = ['committee_members', 'people_work_packages'].includes(link.name);
  return `SELECT '${link.name}'::text AS relation, s.translation_id AS source_translation_id,
       t.translation_id AS target_translation_id, s.language_code, j.position,
       ${link.name === 'people_work_packages' ? 'j.assignment::text' : 'NULL::text'} AS assignment,
       ${link.name === 'committee_members' ? "CASE s.language_code WHEN 'fr' THEN j.role_fr ELSE j.role_en END::text" : 'NULL::text'} AS role_name,
       ${link.name === 'committee_members' ? 'i.translation_id' : 'NULL::uuid'} AS representation_translation_id
FROM ${table(link.name)} j
JOIN jumlage_delivery.eligible_translations s ON s.collection = '${link.source}' AND s.parent_id = j.${link.sourceField}
JOIN jumlage_delivery.eligible_translations t ON t.collection = '${link.target}' AND t.parent_id = j.${link.targetField}
  AND t.language_code = s.language_code${link.name === 'committee_members' ? `
LEFT JOIN jumlage_delivery.eligible_translations i ON i.collection = 'institutions'
  AND i.parent_id = j.representation_id AND i.language_code = s.language_code` : ''}
${governance ? 'WHERE j.visible' : ''}${link.name === 'committee_members' ? ' AND (j.representation_id IS NULL OR i.translation_id IS NOT NULL)' : ''}`;
}

function eligibleProgrammeLink(collection, target, targetField) {
  const owner = model.definitions.find(def => def.name === collection).parent;
  return `SELECT '${collection}_${target}'::text AS relation, s.translation_id AS source_translation_id,
       t.translation_id AS target_translation_id, s.language_code, j.position,
       NULL::text AS assignment, NULL::text AS role_name, NULL::uuid AS representation_translation_id
FROM ${table(collection + '_categories')} j
JOIN public.categories c ON c.id = j.category_id
JOIN jumlage_delivery.eligible_translations s ON s.collection = '${collection}' AND s.parent_id = j.${owner}
JOIN jumlage_delivery.eligible_translations t ON t.collection = '${target}' AND t.parent_id = c.${targetField}
  AND t.language_code = s.language_code`;
}

export function migrationSql() {
  const statements = checks.map(([name, constraint, definition]) => {
    const relation = table(name);
    return `IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '${relation}'::regclass AND conname = '${constraint}'
  ) THEN
    ALTER TABLE ${relation} ADD CONSTRAINT ${column(constraint)} ${definition};
  END IF;`;
  });
  const createIndexes = indexes.map(([name, fields]) => {
    const key = 'j1_' + name + '_' + (fields.length === 1 ? fields[0] : 'workflow') + '_idx';
    return `CREATE INDEX IF NOT EXISTS ${column(key)} ON ${table(name)} (${fields.map(column).join(', ')});`;
  });
  for (const parent of sharedSlugs) {
    createIndexes.push('CREATE UNIQUE INDEX IF NOT EXISTS j1_content_translations_' + parent +
      '_slug_idx ON public.content_translations (language_code, slug) WHERE ' + parent + ' IS NOT NULL;');
  }

  return `BEGIN;
SET LOCAL lock_timeout = '8s';
DO $constraints$
BEGIN
  ${statements.join('\n  ')}
END;
$constraints$;
ALTER TABLE public.committee_members DROP CONSTRAINT IF EXISTS j1_committee_members_pair;
${createIndexes.join('\n')}

CREATE SCHEMA IF NOT EXISTS jumlage_delivery;
REVOKE ALL ON SCHEMA jumlage_delivery FROM PUBLIC;

CREATE OR REPLACE FUNCTION jumlage_delivery.ensure_programme_association()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $programme$
BEGIN
  IF TG_TABLE_NAME = 'work_packages' THEN
    INSERT INTO public.categories (id, key, programme_package_id)
    VALUES (gen_random_uuid(), 'volet-' || left(NEW.key, 56) || '-' || NEW.id, NEW.id)
    ON CONFLICT (programme_package_id) DO NOTHING;
  ELSE
    INSERT INTO public.categories (id, key, programme_activity_id)
    VALUES (gen_random_uuid(), 'activite-' || left(NEW.key, 53) || '-' || NEW.id, NEW.id)
    ON CONFLICT (programme_activity_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$programme$;
CREATE OR REPLACE TRIGGER j19_programme_association AFTER INSERT ON public.work_packages
FOR EACH ROW EXECUTE FUNCTION jumlage_delivery.ensure_programme_association();
CREATE OR REPLACE TRIGGER j19_programme_association AFTER INSERT ON public.activities
FOR EACH ROW EXECUTE FUNCTION jumlage_delivery.ensure_programme_association();
INSERT INTO public.categories (id, key, programme_package_id)
SELECT gen_random_uuid(), 'volet-' || left(key, 56) || '-' || id, id FROM public.work_packages
ON CONFLICT (programme_package_id) DO NOTHING;
INSERT INTO public.categories (id, key, programme_activity_id)
SELECT gen_random_uuid(), 'activite-' || left(key, 53) || '-' || id, id FROM public.activities
ON CONFLICT (programme_activity_id) DO NOTHING;

CREATE OR REPLACE FUNCTION jumlage_delivery.keep_approved_revision()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $review$
BEGIN
  IF OLD.publication_status = 'published' OR OLD.authorization_status = 'granted' THEN
    IF (to_jsonb(OLD) - 'publication_status' - 'authorization_status') IS DISTINCT FROM
       (to_jsonb(NEW) - 'publication_status' - 'authorization_status') THEN
      RAISE EXCEPTION 'Withdraw approval before modifying the approved revision' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$review$;
${["content_translations","articles_translations","resources_translations","media_translations","file_assets"].map(name => 'CREATE OR REPLACE TRIGGER j1_keep_approved_revision BEFORE UPDATE ON public.' + name + ' FOR EACH ROW EXECUTE FUNCTION jumlage_delivery.keep_approved_revision();').join('\n')}

CREATE OR REPLACE FUNCTION jumlage_delivery.keep_approved_gallery()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $gallery$
DECLARE
  parent_ids uuid[] := ARRAY[]::uuid[];
BEGIN
  IF TG_OP <> 'INSERT' THEN parent_ids := array_append(parent_ids, OLD.media_translation_id); END IF;
  IF TG_OP <> 'DELETE' THEN parent_ids := array_append(parent_ids, NEW.media_translation_id); END IF;
  PERFORM id FROM public.media_translations WHERE id = ANY(parent_ids) ORDER BY id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.media_translations WHERE id = ANY(parent_ids) AND authorization_status = 'granted') THEN
    RAISE EXCEPTION 'Withdraw the gallery approval before changing its entries' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$gallery$;
CREATE OR REPLACE TRIGGER j19_keep_approved_gallery BEFORE INSERT OR UPDATE OR DELETE ON public.media_gallery_entries
FOR EACH ROW EXECUTE FUNCTION jumlage_delivery.keep_approved_gallery();

CREATE OR REPLACE VIEW jumlage_delivery.eligible_files WITH (security_barrier = true) AS
SELECT id AS asset_id, file_id
FROM public.file_assets
WHERE publication_status = 'published' AND authorization_status = 'granted';

CREATE OR REPLACE VIEW jumlage_delivery.eligible_translations WITH (security_barrier = true) AS
${model.definitions.map(eligibleTranslation).join('\nUNION ALL\n')};

CREATE OR REPLACE VIEW jumlage_delivery.eligible_links WITH (security_barrier = true) AS
${[
  ...model.links.map(eligibleLink),
  ...['articles','resources'].flatMap(name => [
    eligibleProgrammeLink(name, 'work_packages', 'programme_package_id'),
    eligibleProgrammeLink(name, 'activities', 'programme_activity_id'),
  ]),
].join('\nUNION ALL\n')};

CREATE OR REPLACE VIEW jumlage_delivery.eligible_gallery_entries WITH (security_barrier = true) AS
SELECT g.id AS gallery_entry_id, g.media_translation_id, g.asset_id
FROM public.media_gallery_entries g
JOIN jumlage_delivery.eligible_translations t ON t.collection = 'media' AND t.translation_id = g.media_translation_id
JOIN jumlage_delivery.eligible_files f ON f.asset_id = g.asset_id;

REVOKE ALL ON ALL TABLES IN SCHEMA jumlage_delivery FROM PUBLIC;
COMMIT;
`;
}

export const constraints = checks.map(([, name]) => name);
