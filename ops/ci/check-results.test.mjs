import assert from 'node:assert/strict';
import test from 'node:test';
import { checkResults } from './check-results.mjs';

function results(flags = {}) {
  const client = flags.client === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped';
  const server = flags.server === 'true' || flags.contracts === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped';
  return {
    changes: { result: 'success', outputs: {
      client: 'false', server: 'false', ecommerce: 'false', python: 'false', native: 'false', contracts: 'false',
      ecommerce_commercial: 'false', nodia_db: 'false', docs: 'true', ci: 'false', docs_only: 'true', ...flags,
    } },
    client: { result: client },
    'client-unit': { result: client },
    server: { result: server },
    'server-unit': { result: server },
    ecommerce: { result: flags.ecommerce === 'true' || flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    'ecommerce-commercial': { result: flags.ecommerce_commercial === 'true' ? 'success' : 'skipped' },
    nodia_db: { result: flags.nodia_db === 'true' ? 'success' : 'skipped' },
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
  for (const job of ['client', 'client-unit', 'server', 'server-unit', 'ecommerce', 'ecommerce-commercial']) {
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

test('DB validation is required both independently and alongside Client for shared preferences', () => {
  for (const client of ['true', 'false']) {
    const state = results({ client, nodia_db: 'true', docs_only: 'false' });
    assert.deepEqual(checkResults(state).selected, {
      client: client === 'true', 'client-unit': client === 'true', server: false, 'server-unit': false,
      ecommerce: false, 'ecommerce-commercial': false,
      nodia_db: true, python: false, native: false,
    });
    for (const result of ['failure', 'cancelled', 'skipped']) {
      state.nodia_db.result = result;
      assert.throws(() => checkResults(state), /nodia_db must be success/);
    }
  }
  const state = results();
  delete state.changes.outputs.nodia_db;
  assert.throws(() => checkResults(state), /outputs are invalid/);
  delete state.nodia_db;
  assert.throws(() => checkResults(state), /incomplete/);
});

test('a successful build still requires its selected unit jobs to pass', () => {
  const cases = [
    ['client-unit', { client: 'true' }],
    ['server-unit', { server: 'true' }],
    ['server-unit', { contracts: 'true' }],
  ];
  for (const [job, flags] of cases) {
    for (const result of ['failure', 'cancelled', 'skipped']) {
      const state = results({ ...flags, docs_only: 'false' });
      state[job].result = result;
      assert.throws(() => checkResults(state), new RegExp(job + ' must be success'));
    }
  }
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
