import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createDraftWriter, readOffice, withDraftImport } from './import-team.mjs';

const reviewedFingerprint = '3f53cb474365a9131929f7a900ef31f891119b2179f21ee3edc83ba723a22bbb';
const priorBodies = Symbol('prior reviewed French draft bodies');
const draft = { language_code: 'fr', publication_status: 'draft', authorization_status: 'not_requested' };
const html = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const body = lines => lines.map(line => '<p>' + html(line) + '</p>').join('\n');
const overviewShellTitles = {
  home: { fr: 'Accueil', en: 'Home' },
  project: { fr: 'Projet', en: 'Project' },
  'partners-and-governance': { fr: 'Partenaires et gouvernance', en: 'Partners and Governance' },
  'work-programme': { fr: 'Programme de travail', en: 'Work Programme' },
  'results-and-resources': { fr: 'Résultats et ressources', en: 'Results and Resources' },
  contact: { fr: 'Contact', en: 'Contact' },
};

export function prepareEditorial(paragraphs) {
  const fingerprint = createHash('sha256').update(JSON.stringify(paragraphs)).digest('hex');
  if (fingerprint !== reviewedFingerprint) {
    throw new Error('This is not the reviewed V1.9 document. Reconcile the editorial selectors before importing.');
  }
  const at = index => paragraphs[index - 1];
  const range = (from, to) => paragraphs.slice(from - 1, to);
  const heading = index => at(index).replace(/^\d+(?:\.\d+)*\.?\s+/u, '');
  const pages = [];
  const previousFrenchBodies = new Map();
  const page = (key, title, description, lines = []) => pages.push({ key, title, description, body: body(lines) || null });
  const reviseBody = (key, previous, revised) => {
    const entry = pages.find(page => page.key === key);
    previousFrenchBodies.set('pages:' + key, previous);
    entry.body = body(revised);
  };
  page('home', at(137), at(138), [at(139)]);
  page('project', at(157), null);
  for (const [index, key] of ['overview','cooperation','objectives','methodology','impact'].entries()) {
    const line = 158 + index * 2;
    page('project-' + key, heading(line), null, [at(line + 1)]);
  }
  page('partners-and-governance', 'Partenaires et gouvernance', at(192).replace(/^Sous-titre proposé pour le site\s*:\s*/u, ''));
  for (const [id, line] of [['institutions',268],['support',270],['team',276],['restricted',278],['extended',280]]) {
    page('partners-' + id, heading(line), null, [at(line + 1)]);
  }
  page('partners-coordination', heading(272), null, [at(273)]);
  page('partners-coordinators', heading(274), null, [at(275)]);
  reviseBody('partners-coordinators', body([at(275)]), at(275).split(/(?<=\.)\s*(?=WP[23] :)/u));
  reviseBody('partners-team', body([at(277)]), [at(277), at(730)]);
  page('work-programme', 'Programme de travail', at(303));
  page('results-and-resources', 'Résultats et ressources', at(393));
  page('result-competencies', heading(395), at(400), [at(402)]);
  page('result-competencies-macro', 'Macro-compétences', null, range(403, 409));
  page('result-curriculum', heading(410), at(415), range(417, 418));
  page('result-programme', heading(419), at(424));
  page('result-programme-curriculum', 'Évolution du cursus', null, [at(426)]);
  page('result-programme-internship', 'Évolution de l’internat', null, [at(427)]);
  page('result-programme-perspectives', 'Perspectives et prochaines étapes', null, [at(428)]);
  page('result-pedagogy', heading(429), at(434), range(436, 438));
  page('result-pedagogy-approaches', at(439), null, range(440, 448));
  page('result-pedagogy-kit', at(449), null, range(450, 458));
  page('result-pedagogy-staff', at(459), null, range(460, 461));
  page('result-pedagogy-experimentation', at(462), null, range(463, 464));
  page('result-clinical', heading(465), at(470), range(472, 474));
  page('result-clinical-organisation', at(478), null, range(475, 477).concat(range(479, 487)));
  page('result-clinical-environment', at(488), null, range(489, 490));
  page('result-clinical-emergencies', at(491), null, range(492, 493));
  page('result-clinical-funding', at(494), null, [at(495)]);
  page('result-library', heading(496), at(501), range(503, 515));
  const libraryHeadings = new Set([503, 506, 508, 511, 513]);
  pages.at(-1).body = range(503, 515).map((line, index) =>
    libraryHeadings.has(503 + index) ? '<h2>' + html(line) + '</h2>' : body([line])).join('\n');
  page('contact', 'Contact', at(542));
  page('contact-general', at(551), null, [at(552)]);
  page('legal-notice', at(603), null, range(604, 611));
  const legalBody = separator => [604, 606, 608, 610].map(index =>
    '<h2>' + html(at(index)) + '</h2>\n' + body(at(index + 1).split(separator))).join('\n');
  previousFrenchBodies.set('pages:legal-notice', legalBody(/(?<=\.)\s*(?=(?:Pr |Contact :))/u));
  pages.at(-1).body = legalBody(/(?<=\.)\s*(?=(?:Il |Pr |Contact :|Les logos |Toute reproduction ))/u);
  const privacyParagraphs = at(613).split(/(?<=\.)\s*(?=L[ae]s? |Pour )/u);
  page('privacy-policy', at(612), null, privacyParagraphs);
  reviseBody('privacy-policy', body(privacyParagraphs), privacyParagraphs.map(line =>
    line.replace(/\s*:\s*(?=\S+@)/u, ' : ')));
  const workPackages = ['wp1','wp2','wp3'].map((key, position) => ({
    key, position, title: at(308 + position), description: at(147 + position * 2),
    funding_scope: key === 'wp2' ? at(495) : null,
  }));
  const activities = range(330, 335).map((line, position) => ({
    key: 'wp1-' + (position + 1), wp: 'wp1', position, title: line.replace(/^1\.\d+\s*/u, '').replace(/\s*▾$/u, ''),
  }));
  activities[2].body = body([at(336).match(/Élaborer[^.]+\./u)[0]]);
  previousFrenchBodies.set('activities:wp1-3', null);
  activities.push({ key: 'wp3-1', wp: 'wp3', position: 0, title: 'Restitution finale' });
  const contacts = [
    ['project','Contact général',553], ['enmv','ENMV',555], ['envt','ENVT',556],
  ].map(([key, title, line]) => {
    const email = at(line).match(/[^<>\s@?&#]+@[^<>\s@?&#]+\.[^<>\s@?&#]+/u)?.[0];
    if (!email) throw new Error('No email found in the reviewed contact field.');
    return { key, title, email };
  });
  return Object.assign({ pages, workPackages, activities, contacts }, {
    [priorBodies]: previousFrenchBodies,
  });
}

export function prepareEnglish(plan, sidecar) {
  const english = new Map();
  for (const [group, records] of Object.entries(sidecar)) {
    if (!Object.hasOwn(plan, group) || !records || typeof records !== 'object' || Array.isArray(records)) {
      throw new Error('Unknown English draft group.');
    }
    const keys = new Set(plan[group].map(record => record.key));
    for (const [key, copy] of Object.entries(records)) {
      if (!keys.has(key) || typeof copy?.title !== 'string' || !copy.title.trim() ||
          (copy.description != null && typeof copy.description !== 'string') ||
          (copy.funding_scope != null && (group !== 'workPackages' || typeof copy.funding_scope !== 'string')) ||
          (copy.paragraphs != null && (!Array.isArray(copy.paragraphs) || copy.paragraphs.some(line => typeof line !== 'string')))) {
        throw new Error('Invalid English draft record for ' + group + '.');
      }
      english.set(group + ':' + key, {
        title: copy.title.trim(), ...(copy.description && { description: copy.description }),
        ...(copy.funding_scope && { funding_scope: copy.funding_scope }),
        ...(copy.paragraphs && { body: body(copy.paragraphs) }),
      });
    }
  }
  return english;
}

export async function writeEditorial(api, plan, english = new Map()) {
  const { ensure, created, existing } = createDraftWriter(api);
  const slug = key => key;
  let filledOverviewDrafts = 0;
  let refreshedFrenchDrafts = 0;
  async function translation(owner, id, group, key, values) {
    const translations = [['fr', values], ['en', english.get(group + ':' + key)]];
    for (const [language_code, copy] of translations) {
      if (!copy) continue;
      const fields = { [owner]: id, language_code };
      const translationId = await ensure('content_translations', fields, { ...draft, ...fields,
        ...(owner !== 'contact_id' && { slug: slug(key) }), ...copy });
      const recordKey = group + ':' + key;
      if (language_code === 'fr' && plan[priorBodies]?.has(recordKey)) {
        const previousBody = plan[priorBodies].get(recordKey);
        const updated = await api('/items/content_translations?fields=id', {
          method: 'PATCH', body: { query: { filter: { id: { _eq: translationId },
            title: { _eq: copy.title }, description: { _null: true },
            body: previousBody === null ? { _null: true } : { _eq: previousBody },
            publication_status: { _eq: 'draft' }, authorization_status: { _eq: 'not_requested' },
          } }, data: { body: copy.body } },
        });
        refreshedFrenchDrafts += updated.length;
      }
      const originalTitle = group === 'pages' && overviewShellTitles[key]?.[language_code];
      if (!originalTitle || (!copy.body && !copy.description && originalTitle === copy.title)) continue;
      const filter = { id: { _eq: translationId }, title: { _eq: originalTitle },
        description: { _null: true }, body: { _null: true }, asset_id: { _null: true },
        publication_status: { _eq: 'draft' }, authorization_status: { _eq: 'not_requested' } };
      const updated = await api('/items/content_translations?fields=id', {
        method: 'PATCH', body: { query: { filter }, data: copy },
      });
      filledOverviewDrafts += updated.length;
    }
  }
  for (const [position, { key, ...copy }] of plan.pages.entries()) {
    const id = await ensure('pages', { key }, { key, position });
    await translation('page_id', id, 'pages', key, copy);
  }
  const packages = new Map();
  for (const { key, position, ...copy } of plan.workPackages) {
    const id = await ensure('work_packages', { key }, { key, position });
    packages.set(key, id);
    await translation('work_package_id', id, 'workPackages', key, copy);
  }
  for (const { key, wp, position, ...copy } of plan.activities) {
    const id = await ensure('activities', { key }, { key, position, work_package_id: packages.get(wp) });
    await translation('activity_id', id, 'activities', key, copy);
  }
  const institutions = await api('/items/institutions?fields=id,key&limit=-1');
  const institutionsByKey = new Map(institutions.map(row => [row.key, row.id]));
  for (const { key, title, email } of plan.contacts) {
    const institutionId = key === 'project' ? undefined : institutionsByKey.get(key);
    if (key !== 'project' && !institutionId) throw new Error('Import the team institution records before contact drafts.');
    const id = await ensure('contact_information', { key }, { key, email, institution_id: institutionId });
    await translation('contact_id', id, 'contacts', key, { title });
  }
  return { created, existing, filledOverviewDrafts, refreshedFrenchDrafts };
}

async function main() {
  const [path, ...options] = process.argv.slice(2);
  const englishPath = options.find(option => option.startsWith('--english-json='))?.slice('--english-json='.length);
  const mode = options.filter(option => ['--apply', '--apply-hosted-drafts', '--dry-run'].includes(option));
  if (!path || mode.length > 1 ||
      options.some(option => !mode.includes(option) && option !== '--extracted-json' && !option.startsWith('--english-json='))) {
    throw new Error('Usage: node infrastructure/directus/import-editorial-v19.mjs <reviewed-docx> [--dry-run | --apply | --apply-hosted-drafts] [--english-json=PATH]');
  }
  const source = options.includes('--extracted-json')
    ? JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')) : readOffice(path, 'Document');
  const plan = prepareEditorial(source);
  const english = englishPath ? prepareEnglish(plan, JSON.parse(readFileSync(englishPath, 'utf8').replace(/^\uFEFF/u, ''))) : new Map();
  console.log(JSON.stringify({ ...Object.fromEntries(Object.entries(plan).map(([key, records]) => [key, records.length])), english: english.size }));
  if (!mode.length || mode[0] === '--dry-run') return;
  console.log(JSON.stringify(await withDraftImport(mode[0] === '--apply-hosted-drafts', api => writeEditorial(api, plan, english)), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); }
  catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid input data.' : error.message);
    process.exitCode = 1;
  }
}
