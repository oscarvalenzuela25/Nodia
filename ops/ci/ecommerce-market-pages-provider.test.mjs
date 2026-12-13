import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createMarketPagesProvider } from './ecommerce-market-pages-provider.mjs';

const project = 'nodia-ecommerce-pilot';
const host = project + '.pages.dev';
const branch = 'ec-f1-21-naranjo';
const alias = 'https://' + branch + '.' + host;
const stable = 'https://' + host;
const environment = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 'synthetic-token' };
const sourceSha = '7'.repeat(40);
const mark = (label, target = branch) => 'nodia-ecommerce-market-preview:v1:' + target + ':' + label.repeat(64);
const url = label => 'https://' + label.repeat(8) + '.' + host;
const id = label => [8, 4, 4, 4, 12].map(length => label.repeat(length)).join('-');
const metadata = (label, { target = branch, message = mark(label, target), sha = sourceSha, kind = 'preview', aliases = null } = {}) => ({
  id: id(label), url: url(label), project_name: project, environment: kind, aliases,
  latest_stage: { name: 'deploy', status: 'success' },
  deployment_trigger: { metadata: { branch: target, commit_hash: sha, commit_message: message } },
});
const canonical = metadata('a', { target: 'piloto', kind: 'production' });
const active = { id: id('b'), url: url('b'), sourceSha, marker: mark('b') };
const retired = { deployment: { id: id('c'), url: url('c') }, sourceSha, marker: mark('c'), active };
const success = result => Response.json({ success: true, errors: [], result });
const absent = () => Response.json({ success: false, errors: [{ code: 8000009 }] }, { status: 404 });

function fixture({ old = metadata('c'), current = metadata('b', { aliases: [alias] }), productionBranch = 'piloto',
  deletionCompletes = true } = {}) {
  let uploads = 0;
  let deletions = 0;
  let pendingAbsence = false;
  let staleReads = 0;
  const records = new Map([current, old].map(entry => [entry.id, entry]));
  const provider = createMarketPagesProvider({ branch, environment }, {
    wait: async () => {},
    upload: async (_directory, sha, marker) => {
      uploads++;
      records.set(id('d'), metadata('d', { message: marker, sha }));
      return null;
    },
    request: async (resource, { method, headers } = {}) => {
      const target = new URL(resource);
      if ([stable, canonical.url].includes(target.origin)) {
        assert.equal(headers, undefined);
        return new Response('stable home');
      }
      assert.equal(target.origin, 'https://api.cloudflare.com');
      assert.equal(headers.Authorization, 'Bearer ' + environment.CLOUDFLARE_API_TOKEN);
      const base = '/client/v4/accounts/' + environment.CLOUDFLARE_ACCOUNT_ID + '/pages/projects/' + project;
      if (target.pathname === base) return success({
        name: project, subdomain: host, production_branch: productionBranch, canonical_deployment: canonical,
      });
      if (target.pathname === base + '/deployments') return success([...records.values()]);
      assert.ok(target.pathname.startsWith(base + '/deployments/'));
      const key = target.pathname.split('/').at(-1);
      if (method === 'DELETE') {
        assert.equal(target.search, '');
        assert.equal(key, old.id);
        deletions++;
        pendingAbsence = deletionCompletes;
        throw Error('synthetic transport interruption');
      }
      if (key === old.id && pendingAbsence && staleReads++ > 0) records.delete(old.id);
      return records.has(key) ? success(records.get(key)) : absent();
    },
  });
  return { provider, records, uploads: () => uploads, deletions: () => deletions };
}

test('finds only exact preview branch, marker and source and rejects unsupported branch or credentials', async () => {
  const { provider, records } = fixture();
  records.set(id('d'), metadata('d', { target: 'ec-f1-21-bruma', message: active.marker }));
  records.set(id('e'), metadata('e', { message: active.marker, sha: '8'.repeat(40) }));
  records.set(id('f'), metadata('f'));
  assert.equal(provider.alias, alias);
  assert.deepEqual(await provider.find(active), { id: active.id, url: active.url });
  assert.deepEqual(await provider.production(), {
    id: canonical.id, homeSha256: createHash('sha256').update('stable home').digest('hex'),
  });
  await assert.rejects(provider.find({ ...active, marker: 'preexisting deployment' }), {
    message: 'ecommerce_market_pages_revision_identity_invalid',
  });
  assert.throws(() => createMarketPagesProvider({ branch: 'piloto', environment }), {
    message: 'ecommerce_market_pages_preview_branch_invalid',
  });
  assert.throws(() => createMarketPagesProvider({ branch, environment: {} }), {
    message: 'ecommerce_market_pages_credentials_required',
  });
});

test('does not upload to a changed project branch and reconciles an uncertain upload without creating it twice', async () => {
  const forbidden = fixture({ productionBranch: branch });
  const desired = { directory: '/synthetic', sourceSha, marker: mark('d') };
  await assert.rejects(forbidden.provider.publish(desired), { message: 'ecommerce_pages_project_configuration_mismatch' });
  assert.equal(forbidden.uploads(), 0);
  const { provider, uploads } = fixture();
  assert.deepEqual(await provider.publish(desired), { id: id('d'), url: url('d') });
  await assert.rejects(provider.publish(desired), { message: 'ecommerce_market_pages_existing_preview_requires_reconciliation' });
  assert.deepEqual(await provider.find(desired), { id: id('d'), url: url('d') });
  assert.equal(uploads(), 1);
});

test('protects active, canonical, foreign and still-aliased releases, and requires an active alias proof', async () => {
  const setup = fixture();
  await assert.rejects(setup.provider.revoke({ ...retired, deployment: active }), {
    message: 'ecommerce_market_pages_release_still_active',
  });
  await assert.rejects(setup.provider.revoke({ ...retired, deployment: canonical }), {
    message: 'ecommerce_market_pages_canonical_deployment_protected',
  });
  assert.equal(setup.deletions(), 0);

  const foreign = fixture({ old: metadata('c', { target: 'ec-f1-21-bruma', message: retired.marker }) });
  await assert.rejects(foreign.provider.revoke(retired), { message: 'ecommerce_market_pages_preview_identity_mismatch' });
  assert.equal(foreign.deletions(), 0);

  const retained = fixture({ old: metadata('c', { aliases: ['https://retained.' + host] }) });
  await assert.rejects(retained.provider.revoke(retired), { message: 'ecommerce_market_pages_prior_release_still_aliased' });
  assert.equal(retained.deletions(), 0);

  const stale = fixture({ current: metadata('b', { aliases: null }) });
  await assert.rejects(stale.provider.revoke(retired), { message: 'ecommerce_market_pages_current_alias_unconfirmed' });
  assert.equal(stale.deletions(), 0);
});

test('reconciles eventual absence by exact deployment ID after one unforced DELETE', async () => {
  const { provider, deletions } = fixture();
  await provider.revoke(retired);
  await provider.revoke(retired);
  assert.equal(deletions(), 1);
});

test('reports pending cleanup if the deletion outcome remains unresolved', async () => {
  const { provider, deletions } = fixture({ deletionCompletes: false });
  await assert.rejects(provider.revoke(retired), { message: 'ecommerce_market_pages_revoke_unconfirmed' });
  assert.equal(deletions(), 1);
});
