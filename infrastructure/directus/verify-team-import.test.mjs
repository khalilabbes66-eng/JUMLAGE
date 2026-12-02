import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { prepareTeam, stableId, writeTeam } from './import-team.mjs';

const basic = ['ID','Nom et prénom','Grade / titre','Établissement','Spécialité / expertise','WP','Fonction','Photo','Vérification / source'];
const row = (number, ...values) => ({ number, cells: Object.fromEntries(values.map((value, i) => [String.fromCharCode(65 + i), value])) });
const entries = {
  a: ['P01','Personne Exemple A','Grade A','ENMV','Discipline A','WP1 et WP2','Coordinatrice Tunisie ; Responsable WP1','Disponible','Fixture'],
  b: ['P02','Personne Exemple B','Grade B','ENVT','Discipline B','Transversal','Relations internationales','À demander','Fixture'],
};
function fixture() {
  const { a, b } = entries;
  return {
    'Équipe du jumelage': [row(3, ...basic), row(4, ...a), row(5, ...b)],
    'Comité restreint': [row(3, ...basic), row(4, ...a)],
    'Comité élargi': [row(3, ...basic), row(4, ...a), row(5, ...a.map((value, i) => i === 3 ? 'CNOMVT' : value))],
    'Fiches individuelles': [
      row(3, ...basic, 'Équipe','Restreint','Élargi','Autorisation photo'),
      row(4, ...a.map((value, i) => i === 3 ? 'ENMV / CNOMVT' : value), 'Oui','Oui','Oui','À confirmer'),
      row(5, ...b, 'Oui','Non','Non','À confirmer'),
    ],
  };
}

function repository() {
  const collections = new Map();
  const api = async (route, options) => {
    const url = new URL(route, 'http://127.0.0.1');
    const name = url.pathname.split('/').at(-1);
    if (!collections.has(name)) collections.set(name, []);
    const rows = collections.get(name);
    if (options?.method === 'POST') {
      const record = { id: randomUUID(), ...options.body };
      rows.push(record);
      return record;
    }
    const conditions = [...url.searchParams].flatMap(([key,value]) => {
      const field = key.match(/^filter\[(\w+)\]\[_eq\]$/u)?.[1];
      return field ? [[field, value]] : [];
    });
    return rows.filter(record => conditions.every(([key,value]) => record[key] === value));
  };
  return { api, collections };
}

test('reconciles all four sheets and preserves two representations of one identity', () => {
  const plan = prepareTeam(fixture());
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.report.profiles, 2);
  assert.equal(plan.report.extendedPeople, 1);
  assert.equal(plan.report.extendedRepresentations, 2);
  assert.deepEqual(plan.report.teamCountries, { TN: 1, FR: 1 });
  assert.deepEqual(plan.packages.map(({ wp, assignment }) => [wp, assignment]), [['wp1','coordinator'],['wp2','member']]);
  assert.equal(plan.report.availablePortraits, 1);
});

test('rejects duplicate representations, disagreeing membership flags and unrecognized WPs', () => {
  const workbook = fixture();
  workbook['Comité élargi'].push(row(6, ...entries.a));
  workbook['Fiches individuelles'][2].cells.K = 'Oui';
  workbook['Équipe du jumelage'][2].cells.F = 'WP9';
  const { errors } = prepareTeam(workbook);
  assert.equal(errors.length, 3);
  assert.ok(errors.some(message => message.includes('double')));
  assert.ok(errors.some(message => message.includes('incohérente')));
});

test('repeated imports preserve drafts, foreign keys and editorial changes', async () => {
  const { api, collections } = repository();
  const plan = prepareTeam(fixture());
  const first = await writeTeam(api, plan);
  assert.equal(first.created.people, 2);
  assert.equal(first.created.committee_members, 6);
  assert.equal(first.created.people_work_packages, 2);
  const person = collections.get('people').find(item => item.id === stableId('person', 'P01'));
  assert.ok(person);
  person.full_name = 'Nom corrigé en rédaction';
  const second = await writeTeam(api, plan);
  assert.deepEqual(second.created, {});
  assert.equal(collections.get('people').length, 2);
  assert.equal(person.full_name, 'Nom corrigé en rédaction');
  assert.ok(collections.get('content_translations').every(item =>
    item.publication_status === 'draft' && item.authorization_status === 'not_requested'));
  assert.ok(collections.get('committee_members').every(item => !item.visible));
  assert.ok(collections.get('people').every(item => !item.portrait_id));
});

test('asks for manual reconciliation when an outside profile already has the same name', async () => {
  const { api } = repository();
  await api('/items/people', { method: 'POST', body: { full_name: entries.a[1] } });
  await assert.rejects(() => writeTeam(api, prepareTeam(fixture())), /rapprocher manuellement/u);
});
