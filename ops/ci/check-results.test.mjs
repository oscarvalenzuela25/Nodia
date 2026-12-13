import assert from 'node:assert/strict';
import test from 'node:test';
import { checkResults } from './check-results.mjs';

function results(flags = {}) {
  return {
    changes: { result: 'success', outputs: {
      client: 'false', server: 'false', ecommerce: 'false', python: 'false', native: 'false', contracts: 'false',
      ecommerce_commercial: 'false', docs: 'true', ci: 'false', docs_only: 'true', ...flags,
    } },
    client: { result: flags.client === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    server: { result: flags.server === 'true' || flags.contracts === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    ecommerce: { result: flags.ecommerce === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    'ecommerce-commercial': { result: flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    python: { result: flags.python === 'true' ? 'success' : 'skipped' },
    native: { result: flags.native === 'true' ? 'success' : 'skipped' },
  };
}

test('documentation-only CI succeeds without requiring unrelated builds', () => {
  assert.equal(checkResults(results()).status, 'passed');
});

test('a frontend-only change requires its build while allowing the other jobs to skip', () => {
  const state = results({ client: 'true', docs_only: 'false' });
  assert.equal(checkResults(state).selected.client, true);
  state.client.result = 'skipped';
  assert.throws(() => checkResults(state), /client must be success/);
});

test('contract changes cannot silently bypass the backend verification', () => {
  const state = results({ contracts: 'true', docs_only: 'false' });
  assert.equal(checkResults(state).selected.server, true);
  state.server.result = 'skipped';
  assert.throws(() => checkResults(state), /server must be success/);
});

test('a storefront change requires the Ecommerce job without requiring Client or Server', () => {
  const state = results({ ecommerce: 'true', docs_only: 'false' });
  assert.equal(checkResults(state).selected.ecommerce, true);
  state.ecommerce.result = 'skipped';
  assert.throws(() => checkResults(state), /ecommerce must be success/);
});

test('commercial CI requires all three builds and the common browser run', () => {
  const flags = { ecommerce_commercial: 'true', docs_only: 'false' };
  const selected = checkResults(results(flags)).selected;
  for (const job of ['client', 'server', 'ecommerce', 'ecommerce-commercial']) {
    assert.equal(selected[job], true);
    const state = results(flags);
    state[job].result = 'skipped';
    assert.throws(() => checkResults(state), new RegExp(job + ' must be success'));
  }
  const unsolicited = results();
  unsolicited['ecommerce-commercial'].result = 'success';
  assert.throws(() => checkResults(unsolicited), /ecommerce-commercial must be skipped/);
});

test('failed, cancelled or incomplete selection never passes the required check', () => {
  for (const result of ['failure', 'cancelled', 'skipped']) {
    const state = results();
    state.changes.result = result;
    assert.throws(() => checkResults(state), /selection did not succeed/);
  }
  const state = results();
  delete state.native;
  assert.throws(() => checkResults(state), /incomplete/);
});

test('failed or cancelled selected checks cannot be hidden by always()', () => {
  for (const result of ['failure', 'cancelled', 'skipped']) {
    const state = results({ server: 'true', python: 'true', native: 'true' });
    state.native.result = result;
    assert.throws(() => checkResults(state), /native must be success/);
  }
});

test('missing or malformed boolean outputs cannot justify skipping all builds', () => {
  for (const value of [undefined, '', 'False', false, true, 'false\nclient=false']) {
    const state = results();
    state.changes.outputs.client = value;
    assert.throws(() => checkResults(state), /outputs are invalid/);
  }
});
