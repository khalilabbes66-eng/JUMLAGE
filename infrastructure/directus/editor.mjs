import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { withAdmin, directusEnvFile, directusOrigin } from './client.mjs';
import { model } from './model.mjs';
import { provisionDashboard } from './editor-dashboard.mjs';

const roleName = 'JUMLAGE Editor';
const policyName = 'JUMLAGE Editorial';
const description = 'Managed by infrastructure/directus/editor.mjs';
const junctions = new Set([...model.links.map(link => link.name), 'media_gallery_entries']);
const data = (method, body) => ({ method, body });

function permissions() {
  const entries = [];
  for (const table of model.tables) {
    const collection = table.collection;
    entries.push({ collection, action: 'read', fields: ['*'] });
    if (collection === 'languages') continue;
    // Directus Core supports action-level access. The installed hook validates writes.
    entries.push({ collection, action: 'create', fields: ['*'] }, { collection, action: 'update', fields: ['*'] });
    if (junctions.has(collection)) entries.push({ collection, action: 'delete', fields: ['*'] });
  }
  entries.push(
    { collection: 'directus_files', action: 'read', fields: ['*'] },
    { collection: 'directus_files', action: 'create', fields: ['*'] },
    { collection: 'directus_folders', action: 'read', fields: ['*'] },
    { collection: 'directus_dashboards', action: 'read', fields: ['*'] },
    { collection: 'directus_panels', action: 'read', fields: ['*'] },
  );
  return entries;
}

async function provision(api) {
  async function managed(path, name, extra) {
    const matches = await api(path + '?filter[name][_eq]=' + encodeURIComponent(name));
    assert.ok(matches.length <= 1, 'Duplicate managed Directus name: ' + name);
    const existing = matches[0];
    if (existing) assert.equal(existing.description, description, 'Unexpected existing record named ' + name);
    return existing ?? api(path, data('POST', { name, description, ...extra }));
  }
  const role = await managed('/roles', roleName, { icon: 'edit_document' });
  const policy = await managed('/policies', policyName, { icon: 'edit_document', admin_access: false, app_access: true });
  assert.ok(!policy.admin_access && policy.app_access, 'Unexpected editor policy privileges.');
  const assigned = await api('/access?filter[role][_eq]=' + role.id + '&fields=id,policy');
  assert.ok(assigned.length <= 1 && assigned.every(item => item.policy === policy.id), 'Unexpected policy attached to the editor role.');
  if (!assigned.length) await api('/access', data('POST', { role: role.id, policy: policy.id }));

  const installed = await api('/permissions?filter[policy][_eq]=' + policy.id + '&limit=-1');
  await provisionDashboard(api);
  const desired = permissions();
  const same = (left, right) => left.collection === right.collection && left.action === right.action;
  assert.ok(installed.every(item => desired.some(expected => same(item, expected))), 'Unexpected permissions on the managed editor policy.');
  for (const permission of desired) {
    const existing = installed.find(item => same(item, permission));
    const body = { permissions: null, validation: null, presets: null, ...permission, policy: policy.id };
    if (!existing) await api('/permissions', data('POST', body));
    else if (JSON.stringify([existing.fields, existing.permissions, existing.validation, existing.presets]) !==
             JSON.stringify([body.fields, body.permissions, body.validation, body.presets])) {
      await api('/permissions/' + existing.id, data('PATCH', body));
    }
  }
  console.log('Configured ' + desired.length + ' editor permission rules. Public permissions were untouched.');
}

try {
  const token = process.env.JUMLAGE_DELIVERY_TOKEN ?? (directusOrigin.startsWith('http:') ?
    parseEnv(await readFile(directusEnvFile, 'utf8')).JUMLAGE_DELIVERY_TOKEN : undefined);
  if (!token || token.length < 32) throw new Error('Configure the delivery token before granting editor access.');
  const health = await fetch(directusOrigin + '/jumlage-delivery/editor-ready', {
    headers: { 'X-JUMLAGE-Delivery': token }, redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  const readiness = health.ok ? (await health.json()).data : undefined;
  if (readiness?.ready !== true || readiness.editorVersion !== 19) {
    throw new Error('The V1.9 editor guard is unavailable. Editor grants were left unchanged.');
  }
  await withAdmin(provision);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
