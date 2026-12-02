import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

const name = 'Tableau de bord éditorial JUMLAGE';
const note = 'JUMLAGE V1.9';
const eq = value => ({ _eq: value });
const translationMissing = locale => ({ translations: { _none: { language_code: { code: eq(locale) } } } });
const cards = [
  ['Articles publiés', 'articles', { translations: { _some: { publication_status: eq('published'), authorization_status: eq('granted') } } }],
  ['Articles en préparation', 'articles', { translations: { _some: { publication_status: { _in: ['draft','pending_review'] } } } }],
  ['Articles à traduire', 'articles', { _or: ['fr','en'].map(translationMissing) }],
  ['Portraits manquants', 'people', {
    active: eq(true),
    portrait_id: { id: { _null: true } },
    translations: { _none: { asset_id: { id: { _nnull: true } } } },
  }],
  ['Versions d’articles à autoriser', 'articles_translations', {
    authorization_status: { _in: ['not_requested','pending'] }, publication_status: { _neq: 'archived' },
  }],
];

export async function provisionDashboard(api) {
  const query = new URLSearchParams({ 'filter[name][_eq]': name, limit: '2' });
  const found = await api('/dashboards?' + query);
  assert.ok(found.length <= 1 && (!found.length || found[0].note === note), 'Unexpected editorial dashboard.');
  const dashboard = found[0] ?? await api('/dashboards', {
    method: 'POST', body: { name, note, icon: 'dashboard' },
  });
  const panels = cards.map(([name, collection, filter], i) => ({
    name, type: 'metric', show_header: true,
    position_x: 1 + i % 3 * 13, position_y: 1 + Math.floor(i / 3) * 6,
    width: 13, height: 6, options: { collection, field: 'id', function: 'count', filter },
  }));
  panels.push({
    name: 'Dernières publications', type: 'list', show_header: true,
    position_x: 1, position_y: 13, width: 39, height: 12,
    options: { collection: 'articles_translations', displayTemplate: '{{title}}',
      sortField: 'publication_date', sortDirection: 'desc', limit: 6, linkToItem: true,
      filter: { publication_status: eq('published'), authorization_status: eq('granted') } },
  });

  const existing = await api('/panels?filter[dashboard][_eq]=' + dashboard.id + '&limit=-1');
  for (const panel of panels) {
    const matches = existing.filter(item => item.name === panel.name);
    assert.ok(matches.length <= 1, 'Duplicate editorial dashboard panel.');
    const [current] = matches;
    if (!current) await api('/panels', { method: 'POST', body: { ...panel, dashboard: dashboard.id } });
    else if (Object.keys(panel).some(key => !isDeepStrictEqual(panel[key], current[key]))) {
      await api('/panels/' + current.id, { method: 'PATCH', body: panel });
    }
  }
  return dashboard.id;
}
