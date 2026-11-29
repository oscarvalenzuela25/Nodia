import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JwtService } from '@nestjs/jwt';

const serverDirectory = fileURLToPath(new URL('../', import.meta.url));
const cliUrl = new URL('../scripts/reconcile-nodia-ai-runtime.mjs', import.meta.url);
const jobId = '11111111-1111-4111-8111-111111111111';
const attemptId = '22222222-2222-4222-8222-222222222222';
const sessionId = '33333333-3333-4333-8333-333333333333';
const operatorId = '9007199254740993';
const memberId = '42';
const resourceKey = `codex-profile:${'a'.repeat(64)}`;
const sessionGeneration = 'b'.repeat(32);
const connectionId = '73';

// This subprocess keeps the CLI, JWT checks, authorization policy, router and
// descriptor validation real. Only the database and native boundaries are fake.
async function runIsolatedCli(fixture) {
  const { default: net } = await import('node:net');
  const { default: processes } = await import('node:child_process');
  const { syncBuiltinESMExports } = await import('node:module');
  const activity = {
    opens: 0,
    closes: 0,
    authority: [],
    codexLookups: [],
    forbidden: [],
  };
  const forbid = (kind) => {
    activity.forbidden.push(kind);
    throw Error('synthetic_boundary_forbidden');
  };
  net.Socket.prototype.connect = () => forbid('socket');
  globalThis.fetch = () => forbid('fetch');
  processes.spawn = () => forbid('native process');
  processes.execFile = () => forbid('native process');
  processes.spawnSync = () => forbid('native process');
  syncBuiltinESMExports();

  const { DataSource } = await import('typeorm');
  await import('reflect-metadata');
  const load = (file) => import(new URL(`../dist/${file}.js`, fixture.cli));
  const [
    { CodexChatRuntime },
    { ReconcileGeminiNodiaAiRuntimeUseCase },
    { ApiNodiaAiRuntimeService },
  ] = await Promise.all([
    load('common/ai/codex/codex-chat-runtime'),
    load('nodia-ai-adapter/use-case/reconcile-gemini-nodia-ai-runtime.use-case'),
    load('nodia-ai-adapter/api-nodia-ai-runtime.service'),
  ]);
  CodexChatRuntime.prototype.reconcile = async (request) => {
    activity.codexLookups.push(request);
    // Stop at the native receipt read. The fixture has no terminal proof.
    throw Error('codex_runtime_unavailable');
  };
  CodexChatRuntime.prototype.execute = () => forbid('Codex inference');
  CodexChatRuntime.prototype.acknowledge = () => forbid('native ACK');
  ReconcileGeminiNodiaAiRuntimeUseCase.prototype.reconcile = () => forbid('Gemini reconciliation');
  ApiNodiaAiRuntimeService.prototype.reconcile = () => forbid('API reconciliation');

  const job = {
    id: fixture.jobId,
    kind: 'turn',
    state: 'unknown',
    conversation_id: null,
    recovery_descriptor: {
      schema_version: 2,
      runtime: {
        engine: 'agentic',
        provider_key: 'openai',
        adapter_contract_version: 'nodia-ai-codex-chat/1',
        connection_id: fixture.connectionId,
        attempt_id: fixture.attemptId,
        operation_ref: fixture.attemptId,
        resource_key: fixture.resourceKey,
        session_generation: fixture.sessionGeneration,
      },
    },
  };
  const rows = new Map([
    ['NodiaAiJob', job],
    ['NodiaAiJobAttempt', {
      id: fixture.attemptId,
      job_id: fixture.jobId,
      runtime_resource_key: fixture.resourceKey,
      runtime_fence: '1',
      external_operation_ref: fixture.attemptId,
    }],
    ['NodiaAiRuntimeSlot', {
      resource_key: fixture.resourceKey,
      state: 'unknown',
      job_id: fixture.jobId,
      conversation_id: job.conversation_id,
      fence: '1',
      external_operation_ref: fixture.attemptId,
    }],
  ]);
  const manager = {
    async query(sql, parameters) {
      if (/^(?:SET LOCAL |LOCK TABLE |SELECT pg_advisory_xact_lock\()/.test(sql)) return [];
      if (!sql.includes('FROM users u JOIN auth_sessions s') || parameters?.length !== 2)
        return forbid('unexpected SQL');
      activity.authority.push(parameters);
      const [actorId, sessionId] = parameters;
      if (sessionId !== fixture.sessionId || ![fixture.operatorId, fixture.memberId].includes(actorId)) return [];
      return [{
        actorId,
        sessionId,
        isSuperAdmin: actorId === fixture.operatorId,
        modules: [{ id: '1', key: 'nodia_ai', route: '/nodia-ai', assigned: true }],
        actionKeys: [],
      }];
    },
    getRepository(entity) {
      const row = rows.get(entity.name);
      if (!row) return forbid('unexpected repository');
      return {
        async findOne({ where }) {
          return Object.entries(where).every(([key, value]) => row[key] === value) ? row : null;
        },
      };
    },
  };
  DataSource.prototype.initialize = async function () {
    activity.opens += 1;
    this.isInitialized = true;
    return this;
  };
  DataSource.prototype.transaction = async function (work) {
    if (!this.isInitialized) return forbid('database not initialized');
    return work(manager);
  };
  DataSource.prototype.destroy = async function () {
    activity.closes += 1;
    this.isInitialized = false;
  };

  process.argv = [process.execPath, fileURLToPath(fixture.cli), fixture.jobId];
  try {
    await import(fixture.cli);
  } finally {
    console.log(JSON.stringify(activity));
  }
}

function parseBoundaryOutput(value, label) {
  try {
    return JSON.parse(value.trim());
  } catch {
    assert.fail(`${label} must be one JSON object`);
  }
}

function invokeCli(actorId, tokenUse = 'access') {
  const secret = randomBytes(32).toString('hex');
  const token = new JwtService().sign(
    { sub: actorId, sid: sessionId, token_use: tokenUse },
    { secret, issuer: 'nodia', audience: tokenUse === 'access' ? 'nodia:api' : 'nodia:refresh', expiresIn: 60 },
  );
  const fixture = { cli: cliUrl.href, jobId, attemptId, sessionId, connectionId, resourceKey, sessionGeneration, operatorId, memberId };
  const childSource = `
    import { fileURLToPath } from 'node:url';
    await (${runIsolatedCli.toString()})(${JSON.stringify(fixture)});
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', childSource], {
    cwd: serverDirectory,
    encoding: 'utf8',
    timeout: 15000,
    maxBuffer: 16384,
    env: {
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'test',
      DOTENV_CONFIG_PATH: process.platform === 'win32' ? 'NUL' : '/dev/null',
      AUTH_JWT_SECRET: secret,
      GOOGLE_CLIENT_ID: 'synthetic-reconciliation.apps.googleusercontent.com',
      NODIA_AI_OPERATOR_ACCESS_TOKEN: token,
      POSTGRES_HOST: '127.0.0.1',
      POSTGRES_PORT: '1',
    },
  });
  assert.ok(!result.error, 'The CLI subprocess must complete within its deadline');
  assert.equal(result.status, 1);
  for (const value of [result.stdout, result.stderr]) {
    assert.ok(!value.includes(token) && !value.includes(secret), 'Credentials must stay out of CLI output');
  }
  const activity = parseBoundaryOutput(result.stdout, 'Boundary activity');
  assert.deepEqual(activity.forbidden, []);
  return { activity, response: parseBoundaryOutput(result.stderr, 'CLI response') };
}

test('routes the exact pending Codex operation to its native receipt lookup', () => {
  const { activity, response } = invokeCli(operatorId);
  assert.deepEqual(response, { error: 'codex_runtime_unavailable' });
  assert.deepEqual(activity.authority, [[operatorId, sessionId]]);
  assert.equal(activity.opens, 1);
  assert.equal(activity.closes, 1);
  assert.deepEqual(activity.codexLookups, [{
    engine: 'agentic',
    attemptId,
    operationRef: attemptId,
    resourceKey,
    sessionGeneration,
    adapterIdentity: {
      providerKey: 'openai',
      contractVersion: 'nodia-ai-codex-chat/1',
      connectionId,
    },
  }]);
});

test('denies a signed non-operator before attempting a receipt lookup', () => {
  const { activity, response } = invokeCli(memberId);
  assert.deepEqual(response, { error: 'nodia_ai:super_admin_required' });
  assert.deepEqual(activity.authority, [[memberId, sessionId]]);
  assert.equal(activity.opens, 1);
  assert.equal(activity.closes, 1);
  assert.deepEqual(activity.codexLookups, []);
});

test('rejects a refresh token before opening the database', () => {
  const { activity, response } = invokeCli(operatorId, 'refresh');
  assert.deepEqual(response, { error: 'auth:session_expired' });
  assert.deepEqual(activity.authority, []);
  assert.equal(activity.opens, 0);
  assert.equal(activity.closes, 0);
  assert.deepEqual(activity.codexLookups, []);
});
