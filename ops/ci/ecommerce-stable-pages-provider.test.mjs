import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inventory } from '../production/package-backend-release.mjs';
import { createStablePagesProvider } from './ecommerce-stable-pages-provider.mjs';

const project = 'nodia-ecommerce-pilot';
const host = project + '.pages.dev';
const stable = 'https://ecommerce.nodia-tools.cv';
const environment = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 'synthetic-pages-token' };
const sourceSha = 'e'.repeat(40);
const marker = 'nodia-ecommerce-stable:v1:' + 'f'.repeat(64);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const treeSha256 = directory => digest(JSON.stringify(inventory(directory, { source: true })
  .map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }))));
const id = label => [8, 4, 4, 4, 12].map(length => label.repeat(length)).join('-');
const url = label => 'https://' + label.repeat(8) + '.' + host;
const identity = { sourceSha, marker };
const baseline = { id: id('a'), url: url('a'), homeSha256: digest('stable home') };
const oldDeployment = {
  ...baseline, project_name: project, environment: 'production', latest_stage: { name: 'deploy', status: 'success' },
  deployment_trigger: { metadata: { branch: 'piloto', commit_hash: 'a'.repeat(40), commit_message: 'initial snapshot' } },
};
const newDeployment = {
  id: id('b'), url: url('b'), project_name: project, environment: 'production',
  latest_stage: { name: 'deploy', status: 'success' },
  deployment_trigger: { metadata: { branch: 'piloto', commit_hash: sourceSha, commit_message: marker } },
};
const success = result => Response.json({ success: true, errors: [], result });

function fixture(t, { unknownResponse = false, commitDeployment = true, movedDuringStaging = false,
  deployed = newDeployment, submissionReceipt = deployed } = {}) {
  const temporary = fs.realpathSync(os.tmpdir());
  const directory = fs.mkdtempSync(path.join(temporary, 'nodia-stable-pages-test-'));
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync(directory)), temporary);
    fs.rmSync(directory, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(directory, 'index.html'), '<h1>Nueva revisión</h1>\n');
  fs.writeFileSync(path.join(directory, '_headers'), '/*\n  Cache-Control: no-store\n');
  fs.writeFileSync(path.join(directory, '_redirects'), '/anterior /retirado 302\n');
  const state = { current: oldDeployment, history: [oldDeployment], events: [], fields: null, uploads: null,
    productionConfig: undefined, networkCalls: 0 };
  const apiPath = '/client/v4/accounts/' + environment.CLOUDFLARE_ACCOUNT_ID + '/pages/projects/' + project;
  const provider = createStablePagesProvider({
    environment, wait: async () => {},
    tools: { hash: (bytes, filename) => digest(Buffer.concat([bytes, Buffer.from(filename)])).slice(0, 32),
      contentType: () => 'text/html' },
    async request(resource, { method = 'GET', headers, body } = {}) {
      state.networkCalls++;
      const target = new URL(resource);
      if ([stable, baseline.url, newDeployment.url].includes(target.origin)) {
        assert.equal(headers, undefined);
        assert.equal(method, 'GET');
        return new Response(target.origin === baseline.url || target.origin === stable && state.current.id === baseline.id
          ? 'stable home' : 'new home');
      }
      assert.equal(target.origin, 'https://api.cloudflare.com');
      assert.equal(headers.Authorization, 'Bearer ' +
        (target.pathname.startsWith('/client/v4/pages/assets/') ? 'synthetic-upload-token' : environment.CLOUDFLARE_API_TOKEN));
      if (target.pathname === apiPath) {
        state.events.push('project');
        return success({ name: project, subdomain: host, production_branch: 'piloto', canonical_deployment: state.current,
          deployment_configs: { production: state.productionConfig } });
      }
      if (target.pathname === apiPath + '/deployments' && method === 'GET') {
        assert.equal(target.searchParams.get('env'), 'production');
        state.events.push('history');
        const page = Number(target.searchParams.get('page'));
        const perPage = Number(target.searchParams.get('per_page'));
        return success(state.history.slice((page - 1) * perPage, page * perPage));
      }
      if (target.pathname === apiPath + '/upload-token') {
        assert.equal(method, 'GET');
        state.events.push('upload-token');
        return success({ jwt: 'synthetic-upload-token' });
      }
      if (target.pathname === '/client/v4/pages/assets/check-missing') {
        assert.equal(method, 'POST');
        return success(JSON.parse(body).hashes);
      }
      if (target.pathname === '/client/v4/pages/assets/upload') {
        state.events.push('asset-upload');
        state.uploads = JSON.parse(body);
        return new Response(null, { status: 204 });
      }
      if (target.pathname === '/client/v4/pages/assets/upsert-hashes') {
        state.events.push('asset-registration');
        if (movedDuringStaging) state.current = newDeployment;
        return new Response(null, { status: 204 });
      }
      assert.equal(target.pathname, apiPath + '/deployments');
      assert.equal(method, 'POST');
      state.events.push('deployment-submit');
      state.fields = { branch: body.get('branch'), hash: body.get('commit_hash'), marker: body.get('commit_message'),
        dirty: body.get('commit_dirty'), manifest: JSON.parse(body.get('manifest')),
        headers: await body.get('_headers').text(), redirects: await body.get('_redirects').text(),
        worker: await body.get('_worker.js')?.text(), workerType: body.get('_worker.js')?.type,
        routes: await body.get('_routes.json')?.text(), routesType: body.get('_routes.json')?.type,
        bundle: body.has('_worker.bundle') };
      if (commitDeployment) {
        state.current = deployed;
        state.history.push(deployed);
      }
      if (unknownResponse) throw Error('synthetic transport failure');
      return success(submissionReceipt);
    },
  });
  return {
    provider, directory, state,
    input: { directory, ...identity, expectedBaseline: baseline, expectedTreeSha256: treeSha256(directory),
      beforeUpload: async () => { state.events.push('journal'); } },
  };
}

test('reads stable Worker bindings without exposing the credential and rejects a literal IP origin', async t => {
  const { provider, state } = fixture(t);
  state.productionConfig = { compatibility_date: '2026-12-11', compatibility_flags: [], env_vars: {
    NODIA_STOREFRONT_SERVER_ORIGIN: { type: 'plain_text', value: 'https://192.0.2.1' },
    NODIA_STOREFRONT_INTERNAL_TOKEN: { type: 'secret_text', value: 'opaque-secret' },
  } };
  const rejected = await provider.runtimeConfiguration();
  assert.deepEqual(rejected, { compatibilityDate: '2026-12-11', workerCompatible: true,
    originConfigured: false, rendererKeyConfigured: true });
  state.productionConfig.env_vars.NODIA_STOREFRONT_SERVER_ORIGIN.value = 'https://api.example.test';
  assert.equal((await provider.runtimeConfiguration('https://api.example.test')).originConfigured, true);
  assert.equal((await provider.runtimeConfiguration('https://other.example.test')).originConfigured, false);
  assert.deepEqual(state.events, ['project', 'project', 'project']);
});

test('reads the exact baseline and reconciles one unknown POST by marker, source, ID and canonical production', async t => {
  const { provider, state, input } = fixture(t, { unknownResponse: true });
  assert.deepEqual(await provider.baseline(), baseline);
  assert.equal(await provider.find(identity), null);
  const reference = { id: newDeployment.id, url: newDeployment.url };
  assert.deepEqual(await provider.publish(input), reference);
  assert.deepEqual(await provider.find(identity), reference);
  assert.equal(state.events.filter(event => event === 'deployment-submit').length, 1);
  const staged = state.events.indexOf('asset-registration');
  assert.deepEqual(state.events.slice(staged, staged + 5), [
    'asset-registration', 'project', 'history', 'journal', 'deployment-submit',
  ]);
  assert.deepEqual(Object.keys(state.fields.manifest), ['/index.html']);
  assert.equal(state.fields.branch, 'piloto');
  assert.equal(state.fields.hash, sourceSha);
  assert.equal(state.fields.marker, marker);
  assert.equal(state.fields.dirty, 'false');
  assert.equal(state.fields.headers, '/*\n  Cache-Control: no-store\n');
  assert.equal(state.fields.redirects, '/anterior /retirado 302\n');
  assert.equal(Buffer.from(state.uploads[0].value, 'base64').toString(), '<h1>Nueva revisión</h1>\n');
});

test('keeps an unresolved attempt unconfirmed and issues no second deployment request', async t => {
  const { provider, state, input } = fixture(t, { unknownResponse: true, commitDeployment: false });
  assert.equal(await provider.publish(input), null);
  assert.equal(await provider.find(identity), null);
  assert.equal(state.events.filter(event => event === 'deployment-submit').length, 1);
});

test('requires the confirmed canonical ID and URL to match an acknowledged POST', async t => {
  const { provider, state, input } = fixture(t, { submissionReceipt: { ...newDeployment, id: id('c'), url: url('c') } });
  await assert.rejects(provider.publish(input), { message: 'ecommerce_stable_pages_deployment_receipt_mismatch' });
  assert.equal(state.events.filter(event => event === 'deployment-submit').length, 1);
});

test('refuses a changed canonical baseline before journaling or submitting', async t => {
  const { provider, state, input } = fixture(t, { movedDuringStaging: true });
  await assert.rejects(provider.publish(input), { message: 'ecommerce_stable_pages_baseline_changed' });
  assert.ok(state.events.includes('asset-registration'));
  assert.ok(!state.events.includes('journal'));
  assert.ok(!state.events.includes('deployment-submit'));
});

test('refuses an existing attempt and does not confirm a historical non-canonical deployment', async t => {
  const { provider, state, input } = fixture(t);
  state.history.push(newDeployment);
  await assert.rejects(provider.find(identity), { message: 'ecommerce_stable_pages_deployment_not_canonical' });
  await assert.rejects(provider.publish(input), { message: 'ecommerce_stable_pages_existing_attempt_requires_reconciliation' });
  assert.ok(!state.events.includes('upload-token'));
  assert.ok(!state.events.includes('journal'));
  assert.ok(!state.events.includes('deployment-submit'));
});

test('rejects mismatched project, branch, source, environment and hash URL in reconciliation', async t => {
  const { provider, state } = fixture(t);
  state.current = newDeployment;
  for (const record of [
    { ...newDeployment, project_name: 'another-project' },
    { ...newDeployment, environment: 'preview' },
    { ...newDeployment, deployment_trigger: { metadata: { branch: 'development', commit_hash: sourceSha, commit_message: marker } } },
    { ...newDeployment, deployment_trigger: { metadata: { branch: 'piloto', commit_hash: 'd'.repeat(40), commit_message: marker } } },
  ]) {
    state.history = [record];
    await assert.rejects(provider.find(identity), { message: 'ecommerce_stable_pages_deployment_identity_mismatch' });
  }
  state.history = [{ ...newDeployment, url: stable }];
  await assert.rejects(provider.find(identity), { message: 'ecommerce_pages_deployment_identity_invalid' });
  assert.ok(!state.events.includes('deployment-submit'));
});

test('does not send a deployment without a saved journal or with a Functions package', async t => {
  const { provider, state, input, directory } = fixture(t);
  await assert.rejects(provider.publish({ ...input, beforeUpload: async () => { throw Error('journal unavailable'); } }),
    { message: 'journal unavailable' });
  assert.ok(!state.events.includes('deployment-submit'));
  state.events.length = 0;
  fs.writeFileSync(path.join(directory, '_worker.js'), 'export default {};\n');
  await assert.rejects(provider.publish({ ...input, expectedTreeSha256: treeSha256(directory) }), {
    message: 'ecommerce_stable_pages_functions_not_supported',
  });
  assert.deepEqual(state.events, []);
});

function writeFunctions(directory) {
  const worker = 'export default { fetch() { return new Response("working"); } };\n';
  const routes = '{"version":1,"include":["/*"],"exclude":["/assets/*"]}\n';
  fs.writeFileSync(path.join(directory, '_worker.js'), worker);
  fs.writeFileSync(path.join(directory, '_routes.json'), routes);
  return { worker, routes, functions: { workerSha256: digest(worker), routesSha256: digest(routes) } };
}

test('sends sealed Functions as separate official multipart files outside the static asset manifest', async t => {
  const { provider, state, directory, input } = fixture(t, { deployed: { ...newDeployment, uses_functions: true } });
  const { worker, routes, functions } = writeFunctions(directory);
  assert.deepEqual(await provider.publish({ ...input, functions, expectedTreeSha256: treeSha256(directory) }), { id: newDeployment.id, url: newDeployment.url });
  assert.deepEqual(await provider.find({ ...identity, functions }), { id: newDeployment.id, url: newDeployment.url });
  assert.deepEqual(Object.keys(state.fields.manifest), ['/index.html']);
  assert.equal(state.uploads.length, 1);
  assert.equal(state.fields.worker, worker);
  assert.equal(state.fields.workerType, 'application/javascript');
  assert.equal(state.fields.routes, routes);
  assert.equal(state.fields.routesType, 'application/json');
  assert.equal(state.fields.bundle, false);
  assert.equal(state.events.filter(event => event === 'deployment-submit').length, 1);
  assert.ok(state.events.indexOf('journal') < state.events.indexOf('deployment-submit'));
});

test('rejects Functions if a sealed file changed or the routing JSON is invalid', async t => {
  const { provider, state, directory, input } = fixture(t);
  const { functions } = writeFunctions(directory);
  fs.appendFileSync(path.join(directory, '_worker.js'), '\n');
  await assert.rejects(provider.publish({ ...input, functions, expectedTreeSha256: treeSha256(directory) }), { message: 'ecommerce_stable_pages_functions_seal_mismatch' });
  const refreshed = writeFunctions(directory);
  const invalidRoutes = '{"version":1,"include":[],"exclude":[]}\n';
  fs.writeFileSync(path.join(directory, '_routes.json'), invalidRoutes);
  await assert.rejects(provider.publish({ ...input, expectedTreeSha256: treeSha256(directory),
    functions: { ...refreshed.functions, routesSha256: digest(invalidRoutes) } }),
  { message: 'ecommerce_stable_pages_functions_routes_invalid' });
  assert.deepEqual(state.events, []);
});

test('does not confirm a Functions attempt unless the production deployment reports Functions', async t => {
  const { provider, state, directory, input } = fixture(t, { deployed: { ...newDeployment, uses_functions: false } });
  const { functions } = writeFunctions(directory);
  await assert.rejects(provider.publish({ ...input, functions, expectedTreeSha256: treeSha256(directory) }), { message: 'ecommerce_stable_pages_functions_unconfirmed' });
  await assert.rejects(provider.find({ ...identity, functions }), { message: 'ecommerce_stable_pages_functions_unconfirmed' });
  assert.equal(state.events.filter(event => event === 'deployment-submit').length, 1);
});

test('rejects a changed HTML file after sealing before any network call', async t => {
  const { provider, state, input, directory } = fixture(t);
  fs.appendFileSync(path.join(directory, 'index.html'), '<p>Contenido posterior al sello</p>');
  await assert.rejects(provider.publish(input), { message: 'ecommerce_stable_pages_package_tree_changed' });
  assert.equal(state.networkCalls, 0);
  assert.deepEqual(state.events, []);
});

test('reads only successful owned production releases across all Pages history pages', async t => {
  const { provider, state } = fixture(t);
  const historical = { ...newDeployment, id: id('c'), url: url('c') };
  const foreignBranch = { ...newDeployment.deployment_trigger,
    metadata: { ...newDeployment.deployment_trigger.metadata, branch: 'development' } };
  const malformedMarker = { ...newDeployment.deployment_trigger,
    metadata: { ...newDeployment.deployment_trigger.metadata, commit_message: marker + '0' } };
  state.current = newDeployment;
  state.history = [
    newDeployment,
    { ...historical, environment: 'preview' },
    { ...historical, deployment_trigger: foreignBranch },
    { ...historical, deployment_trigger: malformedMarker },
    { ...historical, latest_stage: { name: 'deploy', status: 'failure' } },
    ...Array(20).fill(oldDeployment),
    historical,
  ];
  assert.deepEqual(await provider.ownedHistory(), [
    { id: newDeployment.id, url: newDeployment.url }, { id: historical.id, url: historical.url },
  ]);
  assert.deepEqual(state.events, ['project', 'history', 'history']);

  state.history[25] = { ...historical, url: 'https://outside.example.test' };
  await assert.rejects(provider.ownedHistory(), { message: 'ecommerce_pages_deployment_identity_invalid' });
  assert.ok(!state.events.includes('deployment-submit'));
});
