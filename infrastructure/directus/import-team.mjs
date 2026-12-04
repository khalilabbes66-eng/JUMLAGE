import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sheets = {
  team: 'Équipe du jumelage',
  restricted: 'Comité restreint',
  extended: 'Comité élargi',
  profiles: 'Fiches individuelles',
};
const headers = ['ID', 'Nom et prénom', 'Grade / titre', 'Établissement', 'Spécialité / expertise',
  'WP', 'Fonction', 'Photo', 'Vérification / source'];
const flags = { team: 'J', restricted: 'K', extended: 'L' };
const institutions = new Map([
  ['ENMV', 'enmv'], ['ENVT', 'envt'], ['VetAgro Sup', 'vetagro-sup'], ['EnvA', 'enva'], ['Oniris', 'oniris'],
  ['OMSA', 'omsa'], ['DGSV', 'dgsv'], ['CNOMVT', 'cnomvt'],
  ['Université de la Manouba', 'universite-de-la-manouba'], ['IRESA', 'iresa'],
]);
const schools = new Set([...institutions.keys()].slice(0, 5));
const committeeTitles = {
  team: 'Équipe du jumelage', coordination: 'Coordination du projet',
  restricted: 'Comité de pilotage restreint', extended: 'Comité de pilotage élargi',
};
const englishCommitteeTitles = {
  team: 'Twinning team', coordination: 'Project coordination',
  restricted: 'Restricted Steering Committee', extended: 'Extended Steering Committee',
};
const draft = { publication_status: 'draft', authorization_status: 'not_requested' };
const normalize = value => (value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ');
const normalizedName = value => normalize(value).toLocaleLowerCase('fr');

export function stableId(...parts) {
  const bytes = createHash('sha256').update(JSON.stringify(['jumlage-team-v1', ...parts])).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function readOffice(path, kind = 'Workbook') {
  const shell = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
  const script = fileURLToPath(new URL('./read-office.ps1', import.meta.url));
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-File', script, '-Path', resolve(path), '-Kind', kind],
    { encoding: 'utf8', timeout: 30_000, maxBuffer: 4_000_000, windowsHide: true });
  if (result.status !== 0) throw new Error('Office reader failed' + (result.error?.code ? ' (' + result.error.code + ')' : '') + '.');
  return JSON.parse(result.stdout);
}

export function prepareTeam(workbook) {
  const errors = [];
  const notes = [];
  const positions = new Map();
  const records = {};
  const report = {
    profiles: 0, team: 0, restricted: 0, extendedPeople: 0, extendedRepresentations: 0,
    availablePortraits: 0, portraitsToCollect: 0, teamByInstitution: {}, teamCountries: { TN: 0, FR: 0 },
    coordinators: 0, workPackageLeaders: { wp1: 0, wp2: 0, wp3: 0 }, namesRequiringReview: 0,
    photoAuthorizationsPending: 0, crossSheetDifferences: { grades: 0, specialties: 0, photos: 0 },
  };
  for (const [key, label] of Object.entries(sheets)) {
    const entries = workbook[label];
    const expected = key === 'profiles' ? [...headers, 'Équipe', 'Restreint', 'Élargi', 'Autorisation photo'] : headers;
    const header = entries?.find(row => row.number === 3);
    const fields = expected.map((_, index) => String.fromCharCode(65 + index));
    if (!header || fields.some((field, index) => normalize(header.cells[field]) !== expected[index])) {
      errors.push(label + ' · ligne 3 · en-têtes manquants ou modifiés.');
    }
    records[key] = (entries ?? []).filter(row => row.number > 3 && Object.values(row.cells).some(Boolean)).flatMap(row => {
      const location = label + ' · ligne ' + row.number;
      const values = Object.fromEntries(fields.map(field => [field, normalize(row.cells[field])]));
      const { A: sourceId, B: name, D: affiliation, F: wp } = values;
      const represented = affiliation.split(/\s*\/\s*/u);
      if (!/^P[0-9]+$/u.test(sourceId) || !name || represented.some(item => !institutions.has(item))) {
        errors.push(location + ' · identifiant, nom ou établissement invalide.');
        return [];
      }
      if (key !== 'profiles' && represented.length !== 1) errors.push(location + ' · représentation ambiguë.');
      if (wp && !/^(?:WP[123](?: et WP[123])*|Transversal)$/u.test(wp)) errors.push(location + ' · volet non reconnu.');
      if (!['Disponible', 'À demander'].includes(values.H)) errors.push(location + ' · état du portrait non reconnu.');
      if (key === 'profiles' && !['À confirmer', 'Autorisée', 'Refusée'].includes(values.M)) {
        errors.push(location + ' · autorisation photo non reconnue.');
      }
      const identity = key === 'extended' ? sourceId + ':' + affiliation : sourceId;
      const seen = key + ':' + identity;
      if (positions.has(seen)) errors.push(location + ' · entrée en double avec ' + positions.get(seen) + '.');
      positions.set(seen, location);
      return [{ location, values, sourceId, name, represented, workPackages: (wp.match(/WP[123]/gu) ?? []).map(value => value.toLowerCase()) }];
    });
  }
  if (Object.keys(workbook).some(name => !Object.values(sheets).includes(name))) {
    errors.push('Onglet supplémentaire à examiner avant import.');
  }
  const profiles = new Map(records.profiles.map(item => [item.sourceId, item]));
  const names = new Map();
  for (const profile of profiles.values()) {
    const name = normalizedName(profile.name);
    if (names.has(name)) errors.push(profile.location + ' · nom présent sous plusieurs identifiants.');
    names.set(name, profile.sourceId);
  }
  for (const key of Object.keys(flags)) {
    const identities = new Set(records[key].map(item => item.sourceId));
    for (const row of records[key]) {
      const profile = profiles.get(row.sourceId);
      if (!profile || normalizedName(row.name) !== normalizedName(profile.name)) {
        errors.push(row.location + ' · aucune identité concordante dans les fiches.');
      } else if (!row.represented.every(item => profile.represented.includes(item))) {
        errors.push(row.location + ' · représentation absente de la fiche.');
      }
      if (profile) {
        for (const [field, metric] of [['C','grades'], ['E','specialties'], ['H','photos']]) {
          if (row.values[field] && profile.values[field] && row.values[field] !== profile.values[field]) {
            report.crossSheetDifferences[metric]++;
          }
        }
      }
    }
    for (const profile of profiles.values()) {
      const flag = profile.values[flags[key]];
      if (flag !== (identities.has(profile.sourceId) ? 'Oui' : 'Non')) {
        errors.push(profile.location + ' · appartenance incohérente avec ' + sheets[key] + '.');
      }
    }
  }
  for (const row of records.team) {
    const institution = row.represented[0];
    if (!schools.has(institution)) errors.push(row.location + ' · établissement absent des écoles partenaires.');
    report.teamByInstitution[institution] = (report.teamByInstitution[institution] ?? 0) + 1;
    report.teamCountries[institution === 'ENMV' ? 'TN' : 'FR']++;
  }
  report.profiles = profiles.size;
  report.team = new Set(records.team.map(row => row.sourceId)).size;
  report.restricted = new Set(records.restricted.map(row => row.sourceId)).size;
  report.extendedPeople = new Set(records.extended.map(row => row.sourceId)).size;
  report.extendedRepresentations = records.extended.length;
  report.availablePortraits = [...profiles.values()].filter(row => row.values.H === 'Disponible').length;
  report.portraitsToCollect = [...profiles.values()].filter(row => row.values.H === 'À demander').length;
  report.photoAuthorizationsPending = [...profiles.values()].filter(row => row.values.M === 'À confirmer').length;
  report.namesRequiringReview = report.profiles;
  notes.push('Le classeur contient un nom complet par personne. Les champs nom et prénom séparés restent à confirmer.');
  notes.push('Les portraits restent détachés. Vérifier l’attribution et les droits avant de les associer.');
  const coordination = [];
  const packages = [];
  for (const row of records.team) {
    const role = row.values.G;
    if (/\bCoordina(?:teur|trice) (?:France|Tunisie)\b/u.test(role)) coordination.push(row);
    const leadership = [...role.matchAll(/\bresponsable (WP[123])\b/giu)].map(match => match[1].toLowerCase());
    if (leadership.some(id => !row.workPackages.includes(id))) errors.push(row.location + ' · responsabilité hors du volet indiqué.');
    for (const wp of new Set(row.workPackages)) {
      const assignment = leadership.includes(wp) ? 'coordinator' : 'member';
      packages.push({ sourceId: row.sourceId, wp, assignment });
      if (assignment === 'coordinator') report.workPackageLeaders[wp]++;
    }
  }
  report.coordinators = coordination.length;
  return { profiles, records, coordination, packages, report, errors, notes };
}

export function createDraftWriter(api) {
  const created = {};
  const existing = {};
  async function ensure(collection, filter, body) {
    const query = new URLSearchParams({ fields: 'id', limit: '2' });
    for (const [key, value] of Object.entries(filter)) query.set('filter[' + key + '][_eq]', value);
    const find = () => api('/items/' + collection + '?' + query);
    let rows = await find();
    if (rows.length > 1) throw new Error('Plusieurs correspondances pour ' + collection + '.');
    if (!rows.length) {
      try {
        const record = await api('/items/' + collection, { method: 'POST', body });
        created[collection] = (created[collection] ?? 0) + 1;
        return record.id;
      } catch (error) {
        if (![400, 409].includes(error.status)) throw error;
        rows = await find();
        if (rows.length !== 1) throw error;
      }
    }
    existing[collection] = (existing[collection] ?? 0) + 1;
    return rows[0].id;
  }
  return { ensure, created, existing };
}

export async function withDraftImport(hosted, write) {
  const { directusOrigin, withAdmin } = await import('./client.mjs');
  const target = hosted ? 'https://jumlage-cms.onrender.com' : 'http://127.0.0.1:8056';
  if (directusOrigin !== target) throw new Error('The import target does not match the selected draft mode.');
  return withAdmin(async api => {
    if (hosted) {
      const { fields } = await api('/schema/snapshot');
      if (!fields.some(field => field.collection === 'committee_members' && field.field === 'representation_id')) {
        throw new Error('The hosted draft import requires the installed V1.9 schema.');
      }
    }
    return write(api);
  });
}

export async function writeTeam(api, plan) {
  if (plan.errors.length) throw new Error('Vérifier le classeur avant tout import.');
  const { ensure, created, existing } = createDraftWriter(api);
  const people = await api('/items/people?fields=id,full_name&limit=-1');
  const knownNames = new Map();
  for (const row of people) {
    const name = normalizedName(row.full_name);
    knownNames.set(name, [...(knownNames.get(name) ?? []), row.id]);
  }
  for (const row of plan.profiles.values()) {
    if ((knownNames.get(normalizedName(row.name)) ?? []).some(id => id !== stableId('person', row.sourceId))) {
      throw new Error(row.location + ' · fiche existante à rapprocher manuellement avant import.');
    }
  }
  const institutionIds = new Map();
  for (const [name, key] of institutions) {
    const id = await ensure('institutions', { key }, { key, acronym: name, is_partner_school: schools.has(name) });
    institutionIds.set(name, id);
    await ensure('content_translations', { institution_id: id, language_code: 'fr' },
      { institution_id: id, language_code: 'fr', title: name, ...draft });
    await ensure('content_translations', { institution_id: id, language_code: 'en' },
      { institution_id: id, language_code: 'en', title: name, ...draft });
  }
  const committeeIds = {};
  for (const [key, title] of Object.entries(committeeTitles)) {
    const id = await ensure('committees', { key }, { key });
    committeeIds[key] = id;
    await ensure('content_translations', { committee_id: id, language_code: 'fr' },
      { committee_id: id, language_code: 'fr', title, ...draft });
    await ensure('content_translations', { committee_id: id, language_code: 'en' },
      { committee_id: id, language_code: 'en', title: englishCommitteeTitles[key], ...draft });
  }
  const packageIds = new Map();
  for (const key of new Set(plan.packages.map(row => row.wp))) {
    packageIds.set(key, await ensure('work_packages', { key }, { key }));
  }
  for (const profile of plan.profiles.values()) {
    const id = stableId('person', profile.sourceId);
    const team = plan.records.team.find(row => row.sourceId === profile.sourceId);
    const primary = team?.represented[0] ?? (profile.represented.length === 1 ? profile.represented[0] : undefined);
    const sources = Object.values(plan.records).flat().filter(row => row.sourceId === profile.sourceId);
    await ensure('people', { id }, {
      id, full_name: profile.name, institution_id: institutionIds.get(primary),
      source_notes: JSON.stringify(sources.map(row => ({ location: row.location, cells: row.values }))),
    });
    const details = profile.values;
    await ensure('content_translations', { person_id: id, language_code: 'fr' }, {
      person_id: id, language_code: 'fr', title: profile.name, grade: details.C || null, expertise: details.E || null, ...draft,
    });
    await ensure('content_translations', { person_id: id, language_code: 'en' }, {
      person_id: id, language_code: 'en', title: profile.name, ...draft,
    });
  }
  for (const [key, rows] of Object.entries({ ...plan.records, profiles: undefined, coordination: plan.coordination })) {
    for (const row of rows ?? []) {
      const personId = stableId('person', row.sourceId);
      const representation = institutionIds.get(row.represented[0]);
      const filter = { committee_id: committeeIds[key], person_id: personId, representation_id: representation };
      await ensure('committee_members', filter, { ...filter, role_fr: row.values.G || null, visible: false });
    }
  }
  for (const row of plan.packages) {
    const filter = { work_package_id: packageIds.get(row.wp), person_id: stableId('person', row.sourceId) };
    await ensure('people_work_packages', filter, { ...filter, assignment: row.assignment, visible: false });
  }
  return { created, existing };
}

async function main() {
  const [path, ...options] = process.argv.slice(2);
  const mode = options.filter(value => ['--apply', '--apply-hosted-drafts', '--dry-run'].includes(value));
  if (!path || mode.length > 1 || options.some(value => !mode.includes(value) && value !== '--extracted-json')) {
    throw new Error('Usage: node infrastructure/directus/import-team.mjs <workbook> [--dry-run | --apply | --apply-hosted-drafts] [--extracted-json]');
  }
  const input = options.includes('--extracted-json')
    ? JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')) : readOffice(path);
  const plan = prepareTeam(input);
  console.log(JSON.stringify({ ...plan.report, errors: plan.errors, notes: plan.notes }, null, 2));
  if (plan.errors.length) { process.exitCode = 1; return; }
  if (!mode.length || mode[0] === '--dry-run') return;
  const result = await withDraftImport(mode[0] === '--apply-hosted-drafts', api => writeTeam(api, plan));
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); }
  catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid input data.' : error.message);
    process.exitCode = 1;
  }
}
