import assert from 'node:assert/strict';
import test from 'node:test';
import { repository } from '../cd-github.mjs';
import { dispatchDb } from './dispatch.mjs';

const sha = 'b'.repeat(40);
const owner = { id: 12, full_name: repository };
const event = { id: 70, run_attempt: 2, event: 'push', conclusion: 'success', head_sha: sha,
  head_branch: 'master', head_repository: owner };
const run = { ...event, name: 'Nodia CI', path: '.github/workflows/ci.yml', status: 'completed', repository: owner };
const artifact = { id: 8, name: 'nodia-db-' + sha + '-70-2', digest: 'sha256:' + '3'.repeat(64),
  size_in_bytes: 324, expired: false, workflow_run: { id: 70, head_branch: 'master', head_sha: sha } };

function fixture({ head = sha, source = run, files = [artifact], dbResult = 'skipped' } = {}) {
  const dispatched = [];
  const inputs = { eventName: 'workflow_run', repo: repository, event,
    async dispatch(params) { dispatched.push(params); } };
  const client = {
    async get(resource) {
      if (resource === 'actions/runs/70') return source;
      if (resource === 'git/ref/heads/master') return { ref: 'refs/heads/master', object: { type: 'commit', sha: head } };
      if (resource === 'actions/runs/70/attempts/2/jobs?per_page=100') {
        return { jobs: [{ name: 'Nodia DB - typecheck, lint, tests and build', conclusion: dbResult }] };
      }
      assert.fail(resource);
    },
    async artifacts({ run_id }) { assert.equal(run_id, '70'); return files; },
  };
  return { inputs, client, dispatched };
}

test('successful current master dispatches the exact DB artifact on the protected branch', async () => {
  const { inputs, client, dispatched } = fixture();
  const result = await dispatchDb(inputs, client);
  assert.deepEqual(dispatched, [{ owner: 'oscarvalenzuela25', repo: 'Nodia', workflow_id: 'nodia-db-pages.yml',
    ref: 'master', inputs: { ci_run_id: '70', ci_run_attempt: '2', operation: 'publish' }, request: { timeout: 20_000 } }]);
  assert.deepEqual(result, { status: 'dispatch_acknowledged', source_sha: sha, deployment_confirmed: false });
});

test('superseded runs and skips are harmless, a missing artifact from a selected job fails', async () => {
  for (const [options, status] of [[{ head: 'a'.repeat(40) }, 'superseded'], [{ files: [] }, 'not_selected']]) {
    const { inputs, client, dispatched } = fixture(options);
    assert.equal((await dispatchDb(inputs, client)).status, status);
    assert.deepEqual(dispatched, []);
  }
  const { inputs, client, dispatched } = fixture({ files: [], dbResult: 'success' });
  await assert.rejects(dispatchDb(inputs, client), /artifact_missing/);
  assert.deepEqual(dispatched, []);
});

test('no dispatch follows a failed, foreign or mismatched run, or retries an uncertain request', async () => {
  for (const change of [{ conclusion: 'failure' }, { head_branch: 'development' },
    { event: 'workflow_dispatch' }, { head_repository: { full_name: 'fork/Nodia' } }]) {
    const { inputs, client, dispatched } = fixture();
    await assert.rejects(dispatchDb({ ...inputs, event: { ...event, ...change } }, client), /db_dispatch_event_not_trusted/);
    assert.deepEqual(dispatched, []);
  }
  const mismatch = fixture({ source: { ...run, head_sha: 'a'.repeat(40) } });
  await assert.rejects(dispatchDb(mismatch.inputs, mismatch.client), /ci_run_not_trusted/);
  assert.deepEqual(mismatch.dispatched, []);

  const { inputs, client } = fixture();
  let calls = 0;
  inputs.dispatch = async () => { calls++; throw new Error('lost response'); };
  await assert.rejects(dispatchDb(inputs, client), /db_dispatch_outcome_unknown_do_not_retry_automatically/);
  assert.equal(calls, 1);
});
