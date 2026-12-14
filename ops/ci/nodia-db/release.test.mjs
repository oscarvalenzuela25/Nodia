import assert from 'node:assert/strict';
import test from 'node:test';
import { repository } from '../cd-github.mjs';
import { selection } from './release.mjs';
import { verifyCandidate } from './candidate.mjs';
import { pagesClient, lab, project } from './pages.mjs';
import { planDelivery, reconcile, releaseMarker, submit } from './delivery.mjs';

const sha = 'b'.repeat(40);
const inputs = { branch: 'development', runId: '70', attempt: '2' };
const owner = { id: 12, full_name: repository };
const run = { id: 70, run_attempt: 2, name: 'Nodia CI', path: '.github/workflows/ci.yml', status: 'completed',
  event: 'push', conclusion: 'success', head_sha: sha, head_branch: 'development', repository: owner, head_repository: owner };
const file = { name: 'nodia-db-' + sha + '-70-2', id: 8, digest: 'sha256:' + '3'.repeat(64), size_in_bytes: 324,
  expired: false, workflow_run: { id: 70, head_branch: 'development', head_sha: sha } };

function github(source = run, files = [file], head = sha, conclusion = 'skipped') {
  return {
    async get(resource) {
      if (resource === 'actions/runs/70') return source;
      if (resource.startsWith('git/ref/')) return { ref: 'refs/heads/development', object: { type: 'commit', sha: head } };
      if (resource.includes('/jobs?')) return { jobs: [{ name: 'Nodia DB - typecheck, lint, tests and build', conclusion }] };
      assert.fail(resource);
    },
    async artifacts() { return files; },
  };
}

test('CI trust requires the official push or manual run, current SHA and exact attempt', async () => {
  assert.equal((await verifyCandidate(inputs, github())).status, 'verified');
  assert.equal((await verifyCandidate(inputs, github(run, [file], 'a'.repeat(40)))).status, 'superseded');
  for (const other of [{ event: 'pull_request' }, { run_attempt: 1 }, { head_branch: 'master' }, { conclusion: 'failure' },
    { head_repository: { id: 111, full_name: repository } }, { path: 'other.yml' }, { repository: { full_name: 'a/fork' } }]) {
    await assert.rejects(verifyCandidate(inputs, github({ ...run, ...other })), /db_ci_run_not_trusted/);
  }
});

test('a docs push can skip packaging, a missing selected or changed artifact fails closed', async () => {
  assert.equal((await verifyCandidate(inputs, github(run, []))).status, 'not_selected');
  await assert.rejects(verifyCandidate(inputs, github(run, [], sha, 'success')), /artifact_missing/);
  await assert.rejects(verifyCandidate(inputs, github(run, [file, file])), /artifact_missing/);
  for (const other of [{ expired: true }, { digest: 'sha256:bad' }, { size_in_bytes: 1e9 }, { workflow_run: { id: 99 } }]) {
    await assert.rejects(verifyCandidate(inputs, github(run, [{ ...file, ...other }])), /artifact_not_trusted/);
  }
});

const first = '01234567-1111-2222-3333-456789abcdef';
const second = '12345678-1111-2222-3333-456789abcdef';
const manifest = { source_sha: sha, tree_sha256: '3'.repeat(64), ci_run_id: '70', ci_run_attempt: '2', branch: 'development' };

test('production requires master dispatch and cannot target the lab or the legacy Git project', () => {
  const env = { GITHUB_REPOSITORY: repository, GITHUB_REF: 'refs/heads/master', GITHUB_REF_NAME: 'master',
    GITHUB_EVENT_NAME: 'workflow_dispatch', OPERATION: 'rollback', TARGET_ID: first, CURRENT_ID: second };
  assert.equal(selection(env).historical, true);
  assert.throws(() => selection({ ...env, GITHUB_EVENT_NAME: 'workflow_run' }), /ref_invalid/);
  assert.throws(() => selection({ ...env, CURRENT_ID: first }), /ids_required/);
  for (const name of [lab, 'nodia-db', '']) {
    assert.throws(() => pagesClient({ GITHUB_ACTIONS: 'true', NODIA_DB_PAGES_PROJECT: name }), /forbidden/);
  }
  assert.throws(() => pagesClient({ NODIA_DB_PAGES_PROJECT: project }), /credentials_required/);
});

function fixture(candidate = manifest) {
  const state = { current: first, writes: 0, history: [] };
  const origin = 'https://' + project + '.pages.dev';
  const record = { environment: candidate.branch === 'master' ? 'production' : 'preview', id: second,
    url: 'https://12345678.' + project + '.pages.dev', latest_stage: { name: 'deploy', status: 'success' },
    deployment_trigger: { metadata: { branch: candidate.branch, commit_hash: sha, commit_message: releaseMarker(candidate) } } };
  const provider = { name: project, origin,
    async baseline() { return state.current; },
    async history() { return state.history; },
    async deploy() { state.writes++; state.history.push(record); throw new Error('response lost'); },
    async rollback(id) { state.writes++; state.current = id; } };
  return { state, record, provider, manifest: candidate, inspect: async ({ url }) => url, attempts: 1 };
}

test('lost submission response is reconciled through history and bytes without replay', async () => {
  const ctx = fixture();
  const intent = await planDelivery({ ...ctx, action: 'publish' });
  assert.equal(await submit({ ...ctx, intent }), 'unknown');
  assert.equal(await submit({ ...ctx, intent }), 'observe');
  assert.equal((await reconcile({ ...ctx, intent })).deployment.id, second);
  assert.equal(ctx.state.writes, 1);
  await assert.rejects(reconcile({ ...ctx, intent, inspect: async () => { throw Error('bad hash'); } }), /bad hash/);
  ctx.state.history.push(ctx.record);
  await assert.rejects(reconcile({ ...ctx, intent }), /duplicate_marker/);
});

test('an uncertain missing marker cannot trigger a write during reconciliation', async () => {
  const ctx = fixture();
  const intent = await planDelivery({ ...ctx, action: 'reconcile' });
  assert.equal(await submit({ ...ctx, intent }), 'observe');
  await assert.rejects(reconcile({ ...ctx, intent }), /reconcile_only/);
  assert.equal(ctx.state.writes, 0);
});

test('two promotions cannot replace an intervening release, including a concurrent rollback', async () => {
  const ctx = fixture({ ...manifest, branch: 'master' });
  const pending = await planDelivery({ ...ctx, action: 'publish' });
  ctx.state.history.push(ctx.record);
  const intent = await planDelivery({ ...ctx, action: 'rollback', current: first, target: second });
  await submit({ ...ctx, intent });
  assert.equal((await reconcile({ ...ctx, intent })).stable, ctx.provider.origin);
  await assert.rejects(submit({ ...ctx, intent: pending }), /baseline_changed/);
  await assert.rejects(submit({ ...ctx, intent }), /baseline_changed/);
  assert.equal(ctx.state.writes, 1);
});
