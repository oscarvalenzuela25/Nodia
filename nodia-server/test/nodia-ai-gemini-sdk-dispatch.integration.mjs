// Real SQL checkpoints and recovery. The provider is represented only by closed synthetic receipts.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createNodiaAiIntegrationFixture, loadAi } from './nodia-ai.integration.fixture.mjs';

const fixture = await createNodiaAiIntegrationFixture('ai119', process.env.NODIA_QA_GTC01_DATABASE_URL);
const { db, identities } = fixture;
const catalogVersion = 'gemini-sdk-dispatch-fixture';
const sdkIdentity = { providerKey: 'gemini', contractVersion: 'nodia-ai-gemini-sdk-chat/1', connectionId: '1' };

try {
  const [Runtime, Auth, Authorize, Validate, Claim, Checkpoint, Reserve, Release, Recover, Reconcile, Cleanup, permit, readProof] =
    await Promise.all([
      ['nodia-ai-runtime/nodia-ai-runtime.service', 'NodiaAiRuntimeService'],
      ['nodia-ai/nodia-ai-authorization.service', 'NodiaAiAuthorizationService'],
      ['nodia-ai/use-case/authorize-nodia-ai.use-case', 'AuthorizeNodiaAiUseCase'],
      ['nodia-ai-runtime/use-case/validate-nodia-ai-runtime-policy.use-case', 'ValidateNodiaAiRuntimePolicyUseCase'],
      ['nodia-ai-runtime/use-case/claim-nodia-ai-job.use-case', 'ClaimNodiaAiJobUseCase'],
      ['nodia-ai-runtime/use-case/checkpoint-nodia-ai-job.use-case', 'CheckpointNodiaAiJobUseCase'],
      ['nodia-ai-runtime/use-case/reserve-nodia-ai-runtime-slot.use-case', 'ReserveNodiaAiRuntimeSlotUseCase'],
      ['nodia-ai-runtime/use-case/release-nodia-ai-runtime-slot.use-case', 'ReleaseNodiaAiRuntimeSlotUseCase'],
      ['nodia-ai-runtime/use-case/recover-nodia-ai-jobs.use-case', 'RecoverNodiaAiJobsUseCase'],
      ['nodia-ai-runtime/use-case/reconcile-nodia-ai-runtime.use-case', 'ReconcileNodiaAiRuntimeUseCase'],
      ['nodia-ai-runtime/use-case/cleanup-nodia-ai-runtime-proofs.use-case', 'CleanupNodiaAiRuntimeProofsUseCase'],
      ['ai-generation/reserve-gemini-sdk-dispatch', 'reserveGeminiSdkDispatch'],
      ['nodia-ai-runtime/use-case/runtime-reconciliation-descriptor', 'readRuntimeProofRequest'],
    ].map(([file, name]) => loadAi(file, name)));
  const policy = new Validate().execute(JSON.parse(await readFile(
    new URL('../dist/nodia-ai-runtime/config/runtime-policy.json', import.meta.url), 'utf8',
  )));
  const runtime = new Runtime(db);
  const authorize = new Authorize(new Auth(db));
  const claims = new Claim(runtime, authorize, policy);
  const checkpoint = new Checkpoint(runtime, authorize, policy);
  const reserve = new Reserve(checkpoint, policy);
  const release = new Release(checkpoint);
  const max = policy.budget.provider_dispatches_per_run;
  assert.ok(max >= 2);
  const acknowledgements = [];
  const closures = new Map();
  let withheldAcknowledgement;
  const native = {
    reconcile: async (request) => {
      const proof = closures.get(request.attemptId);
      assert.equal(proof?.adapterIdentity.contractVersion, sdkIdentity.contractVersion);
      return proof;
    },
    acknowledge: async (proof) => {
      assert.deepEqual(proof, closures.get(proof.attemptId));
      if (proof.attemptId === withheldAcknowledgement)
        throw Error('fixture_acknowledgement_lost');
      acknowledgements.push(proof.attemptId);
    },
  };
  const cleanup = new Cleanup(runtime, native, policy);

  await db.query(`INSERT INTO ai_providers(id,catalog_id,name,use_api_key,fields)
    SELECT 1,id,'Synthetic SDK identity',false,'{}' FROM ai_provider_catalog WHERE key='gemini'`);

  async function prepare() {
    const conversationId = randomUUID(), messageId = randomUUID(), runId = randomUUID(), jobId = randomUUID();
    const account = identities.get('1');
    const selection = {
      connection_id: sdkIdentity.connectionId, mode: 'agentic', model_id: 'cts-explicit-sdk-fixture', effort_id: 'medium',
    };
    const resourceKey = 'gemini-profile:' + createHash('sha256').update(conversationId).digest('hex');
    const manifest = {
      resource_key: resourceKey, configuration_generation: 'c'.repeat(64), session_generation: 'b'.repeat(32),
      adapter_identity: { provider_key: sdkIdentity.providerKey, contract_version: sdkIdentity.contractVersion, connection_id: sdkIdentity.connectionId },
    };
    const budget = {
      schema_version: 1, tool_calls: policy.budget.tool_calls_per_run, mcp_rpc_messages: policy.budget.mcp_rpc_messages_per_run,
      provider_dispatches: max, compactions: policy.budget.compactions_per_run, delegations: policy.budget.delegations_per_run,
    };
    const routing = { schema_version: 1, revision: 1, enabled: false, target: null };
    await db.transaction(async (manager) => {
      await manager.query(`INSERT INTO nodia_ai_conversations(
          id,owner_id,client_request_id,creation_request_hash,expires_at,next_message_seq)
        VALUES($1,1,$2,$3,now()+interval '1 day',1)`, [conversationId, randomUUID(), 'a'.repeat(64)]);
      await manager.query(`INSERT INTO nodia_ai_messages(
          id,conversation_id,seq,role,author_id,client_message_id,status,source_scope_manifest,sealed_at,input_hash)
        VALUES($1,$2,1,'user',1,$3,'sealed','{}',now(),$4)`, [messageId, conversationId, randomUUID(), 'd'.repeat(64)]);
      await manager.query(`INSERT INTO nodia_ai_runs(
          id,conversation_id,actor_id,user_message_id,selection_snapshot,catalog_version,policy_version,policy_hash,
          routing_snapshot,budget_snapshot,input_through_seq,state,phase,deadline_at,retention_epoch,context_manifest)
        VALUES($1,$2,1,$3,$4::jsonb,$5,$6,$7,$8::jsonb,$9::jsonb,1,'queued','inference',now()+interval '10 minutes',1,$10::jsonb)`,
        [runId, conversationId, messageId, JSON.stringify(selection), catalogVersion, policy.policyVersion, policy.policyHash,
         JSON.stringify(routing), JSON.stringify(budget), JSON.stringify(manifest)]);
      await manager.query(`INSERT INTO nodia_ai_execution_grants(
          id,actor_id,session_public_id,run_id,allowed_modules,allowed_operations,allowed_scope,policy_version,expires_at)
        VALUES($1,1,$2,$3,'[]','["chat:respond"]','{}',$4,now()+interval '10 minutes')`,
        [randomUUID(), account.sessionId, runId, policy.policyVersion]);
      await manager.query(`INSERT INTO nodia_ai_jobs(
          id,kind,dedup_key,conversation_id,run_id,state,available_at,deadline_at,stage_key)
        VALUES($1,'turn',$2,$3,$4,'ready',now(),now()+interval '10 minutes','inference')`, [jobId, 'turn:' + runId, conversationId, runId]);
      await manager.query('UPDATE nodia_ai_conversations SET active_job_id=$2 WHERE id=$1', [conversationId, jobId]);
    });
    const claim = await claims.execute(randomUUID(), [catalogVersion]);
    assert.equal(claim?.job.id, jobId);
    const reservation = {
      ...await reserve.execute(claim, resourceKey, claim.attempt.id),
      adapterIdentity: sdkIdentity,
      sessionGeneration: manifest.session_generation,
    };
    await checkpoint.armDispatch(claim, selection, reservation);
    const [row] = await db.query('SELECT recovery_descriptor FROM nodia_ai_jobs WHERE id=$1', [jobId]);
    assert.equal(row.recovery_descriptor.schema_version, 4);
    const reference = readProof(row.recovery_descriptor);
    const counts = async () => (await db.query(
      `SELECT r.provider_dispatches_used AS used,o.started_exchanges AS permitted,o.reserved_exchanges AS reserved,
         o.phase,o.remote_outcome,(o.acknowledged_at IS NOT NULL) AS acknowledged
       FROM ai_generation_operations o JOIN nodia_ai_jobs j ON j.id=o.chat_job_id
       JOIN nodia_ai_runs r ON r.id=j.run_id WHERE o.id=$1`, [claim.attempt.id],
    ))[0];
    return {
      runId, jobId, claim, reservation, reference, counts,
      permit: (ordinal, binding = reservation) =>
        checkpoint.execute(claim, (manager) => permit(manager, claim, binding, ordinal)),
    };
  }

  const first = await prepare();
  assert.equal((await first.counts()).used, 1);
  await assert.rejects(first.permit(2), /invalid_dispatch_ordinal/);
  await assert.rejects(first.permit(1, { ...first.reservation, fence: '999' }), /lease_lost/);
  assert.equal((await first.counts()).permitted, 0);
  const concurrent = await Promise.allSettled([first.permit(1), first.permit(1)]);
  assert.equal(concurrent.filter((result) => result.status === 'fulfilled').length, 1);
  assert.match(concurrent.find((result) => result.status === 'rejected').reason.message, /invalid_dispatch_ordinal/);
  assert.equal((await first.counts()).used, 1);
  for (let ordinal = 2; ordinal <= max; ordinal++)
    await first.permit(ordinal);
  await assert.rejects(first.permit(max + 1), /execution_limit/);
  assert.deepEqual(await first.counts(), {
    used: max, permitted: max, reserved: max, phase: 'transport_open', remote_outcome: null, acknowledged: false,
  });
  const completed = {
    ...first.reference, processClosed: true, terminalProofId: randomUUID(), outcome: 'completed', observedAt: new Date(),
  };
  closures.set(completed.attemptId, completed);
  await checkpoint.finish(first.claim, {
    status: 'completed', terminalProof: completed,
    persist: (manager) => release.execute(first.claim, first.reservation, completed, manager),
  });
  assert.equal((await cleanup.execute()).settled, 1);
  assert.equal((await first.counts()).acknowledged, true);

  const second = await prepare();
  await second.permit(1);
  await db.query('UPDATE nodia_ai_execution_grants SET revoked_at=clock_timestamp() WHERE run_id=$1', [second.runId]);
  await assert.rejects(second.permit(2), /lease_lost/);
  assert.equal((await second.counts()).permitted, 1);
  await db.query("UPDATE nodia_ai_jobs SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1", [second.jobId]);
  assert.equal(await new Recover(runtime, policy).execute(), 1);
  const abandoned = {
    ...second.reference, processClosed: true, terminalProofId: randomUUID(), outcome: 'abandoned_unknown', observedAt: new Date(),
  };
  closures.set(abandoned.attemptId, abandoned);
  withheldAcknowledgement = abandoned.attemptId;
  const { userId, sessionId } = identities.get('3');
  const reconciler = new Reconcile(runtime, authorize, native, cleanup, policy);
  const resolved = await reconciler.execute({ userId, sessionId }, second.jobId);
  assert.equal(resolved.resolved, true);
  assert.equal(resolved.cleanup_pending, true);
  assert.deepEqual(await second.counts(), {
    used: 1, permitted: 1, reserved: 1, phase: 'closed', remote_outcome: 'unknown', acknowledged: false,
  });
  await assert.rejects(second.permit(2), /lease_lost/);
  withheldAcknowledgement = undefined;
  const retried = await reconciler.execute({ userId, sessionId }, second.jobId);
  assert.equal(retried.cleanup_pending, false);
  assert.deepEqual(acknowledgements, [completed.attemptId, abandoned.attemptId]);
  assert.equal(await second.counts(), undefined);
  const [retained] = await db.query('SELECT state,provider_dispatches_used FROM nodia_ai_runs WHERE id=$1', [second.runId]);
  assert.deepEqual(retained, { state: 'failed', provider_dispatches_used: 1 });
  console.log(JSON.stringify({ scope: 'gemini_sdk_worker_sql', completed_permits: max, unknown_permits: 1, acknowledgements: 2 }));
} finally {
  await fixture.close();
}
