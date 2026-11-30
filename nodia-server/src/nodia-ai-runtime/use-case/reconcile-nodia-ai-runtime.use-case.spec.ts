import { describe, expect, it, vi } from 'vitest';
import { ReconcileNodiaAiRuntimeUseCase } from './reconcile-nodia-ai-runtime.use-case.js';
import { runtimeFixture } from './runtime.fixture.js';
import { runtimeProofDescriptor } from './runtime-reconciliation-descriptor.js';
import type { NodiaAiRuntimeReconciliationPort } from '../types/reconciliation.types.js';
import type { CleanupNodiaAiRuntimeProofsUseCase } from './cleanup-nodia-ai-runtime-proofs.use-case.js';
import type { NodiaAiRuntimeService } from '../nodia-ai-runtime.service.js';

function setup() {
  const f = runtimeFixture();
  f.job.state = 'unknown';
  const request = {
    engine: 'agentic' as const,
    attemptId: f.attempt.id,
    operationRef: f.attempt.id,
    resourceKey: 'gemini-profile:' + 'a'.repeat(64),
    sessionGeneration: 'b'.repeat(32),
  };
  f.job.recovery_descriptor = runtimeProofDescriptor(request);
  f.attempt.runtime_resource_key = request.resourceKey;
  f.attempt.runtime_fence = '1';
  f.attempt.external_operation_ref = request.operationRef;
  const runtime = {
    ...f.runtime,
    findJob: vi.fn(async () => f.job),
    findSlot: vi.fn(async () => ({
      resource_key: request.resourceKey,
      state: 'unknown',
      job_id: f.job.id,
      conversation_id: f.job.conversation_id,
      fence: '1',
      external_operation_ref: request.operationRef,
    })),
  };
  const proof = {
    ...request,
    terminalProofId: '9196c349-9333-456c-99ea-3fd2a1c58325',
    processClosed: true as const,
    outcome: 'completed' as const,
    observedAt: f.now,
  };
  const native = {
    observeTerminal: vi.fn(async () => proof as typeof proof | null),
    reconcile: vi.fn<NodiaAiRuntimeReconciliationPort['reconcile']>(
      async () => proof,
    ),
    acknowledge: vi.fn<NodiaAiRuntimeReconciliationPort['acknowledge']>(
      async () => undefined,
    ),
  };
  const cleanup = {
    execute: vi.fn<CleanupNodiaAiRuntimeProofsUseCase['execute']>(async () => ({
      processed: 1,
      settled: 1,
    })),
  };
  const usecase = new ReconcileNodiaAiRuntimeUseCase(
    runtime as unknown as NodiaAiRuntimeService,
    f.authorization,
    native,
    cleanup as unknown as CleanupNodiaAiRuntimeProofsUseCase,
    f.policy,
  );
  function admin() {
    f.authorize.execute.mockResolvedValue({
      actorId: '1',
      sessionId: f.grant.session_public_id!,
      isSuperAdmin: true,
      modules: [],
    });
  }
  return { ...f, runtime, request, proof, native, cleanup, usecase, admin };
}
describe('ReconcileNodiaAiRuntimeUseCase', () => {
  it('does not release a Codex slot using another connection proof with matching native fields', async () => {
    const f = setup();
    f.admin();
    const request = {
      ...f.request,
      engine: 'agentic' as const,
      resourceKey: 'codex-profile:' + 'a'.repeat(64),
      adapterIdentity: {
        providerKey: 'openai' as const,
        contractVersion: 'nodia-ai-codex-chat/1' as const,
        connectionId: '4',
      },
    };
    f.job.recovery_descriptor = runtimeProofDescriptor(request);
    f.attempt.runtime_resource_key = request.resourceKey;
    f.runtime.findSlot.mockResolvedValue({
      resource_key: request.resourceKey,
      state: 'unknown',
      job_id: f.job.id,
      conversation_id: f.job.conversation_id,
      fence: '1',
      external_operation_ref: request.operationRef,
    });
    f.native.reconcile.mockResolvedValueOnce({
      ...f.proof,
      ...request,
      adapterIdentity: { ...request.adapterIdentity, connectionId: '5' },
    });
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('invalid_terminal_proof');
    expect(f.cleanup.execute).not.toHaveBeenCalled();
    expect(
      f.query.mock.calls.some(([sql]) =>
        sql.includes("runtime_slots SET state='free'"),
      ),
    ).toBe(false);
  });
  it('publishes the reconciled terminal revision only after the matching native proof and current operator authority', async () => {
    const f = setup();
    f.admin();
    const original = f.query.getMockImplementation()!;
    f.query.mockImplementation(async (sql, args) => {
      if (sql.startsWith('SELECT fence::text,state,external_operation_ref'))
        return [
          {
            fence: '1',
            state: 'unknown',
            job_id: f.job.id,
            conversation_id: f.job.conversation_id,
            external_operation_ref: f.request.operationRef,
          },
        ];
      return original(sql, args);
    });
    await f.usecase.execute(
      { userId: '1', sessionId: f.grant.session_public_id! },
      f.job.id,
    );
    expect(f.native.reconcile).toHaveBeenCalledOnce();
    expect(f.cleanup.execute).toHaveBeenCalledWith(f.job.id);
    expect(f.journal.events).toHaveLength(1);
    expect(f.journal.events[0].public_payload).toMatchObject({
      kind: 'run_changed',
      payload: {
        revision: 2,
        state: 'failed',
        error: { code: 'nodia_ai:response_unavailable', retry_action: 'none' },
      },
    });
  });
  it('requires current administrator authority before reading an uncertain operation', async () => {
    const f = setup();
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('super_admin_required');
    expect(f.native.reconcile).not.toHaveBeenCalled();
    expect(f.runtime.findJob).not.toHaveBeenCalled();
  });
  it('does not manufacture an identity for a historical unknown attempt', async () => {
    const f = setup();
    f.admin();
    f.job.recovery_descriptor = null;
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('identity_missing');
    expect(f.native.reconcile).not.toHaveBeenCalled();
  });
  it('does not reconcile active, completed or ordinary ready generation work', async () => {
    const f = setup();
    f.admin();
    f.job.state = 'leased';
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('not_pending');
    expect(f.native.reconcile).not.toHaveBeenCalled();
  });
  it.each([
    'attemptId',
    'resourceKey',
    'sessionGeneration',
    'operationRef',
    'terminalProofId',
  ])('rejects a mismatched terminal proof field %s', async (field) => {
    const f = setup();
    f.admin();
    f.native.reconcile.mockResolvedValueOnce({
      ...f.proof,
      [field]: 'mismatch',
    });
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('invalid_terminal_proof');
    expect(
      f.query.mock.calls.some(([sql]) =>
        sql.includes("runtime_slots SET state='free'"),
      ),
    ).toBe(false);
  });
  it('revalidates administrator authority after waiting for native proof', async () => {
    const f = setup();
    f.admin();
    f.native.reconcile.mockImplementationOnce(async () => {
      f.authorize.execute.mockRejectedValueOnce(Error('revoked'));
      return f.proof;
    });
    await expect(
      f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).rejects.toThrow('revoked');
    expect(f.cleanup.execute).not.toHaveBeenCalled();
    expect(
      f.query.mock.calls.some(([sql]) =>
        sql.includes("runtime_slots SET state='free'"),
      ),
    ).toBe(false);
  });
  it('an authenticated operator can retry only the frozen cleanup without requesting another generation proof', async () => {
    const f = setup();
    f.admin();
    f.job.kind = 'reconcile';
    f.job.stage_key = 'reconcile_ack';
    f.job.state = 'failed';
    expect(
      await f.usecase.execute(
        { userId: '1', sessionId: f.grant.session_public_id! },
        f.job.id,
      ),
    ).toEqual({ job_id: f.job.id, resolved: true, cleanup_pending: false });
    expect(f.native.reconcile).not.toHaveBeenCalled();
    expect(f.cleanup.execute).toHaveBeenCalledWith(f.job.id, true);
  });
});

it('reconciles an API local closure while retaining remote unknown and serializing schema3 ACK', async () => {
  const f = setup();
  f.admin();
  const request = {
    engine: 'api_key' as const,
    attemptId: f.attempt.id,
    operationRef: f.attempt.id,
    resourceKey: 'api-connection:' + 'a'.repeat(64),
    sessionGeneration: 'b'.repeat(32),
    adapterIdentity: {
      providerKey: 'gemini' as const,
      contractVersion: 'nodia-ai-api-chat/1' as const,
      connectionId: '2',
    },
  };
  f.job.recovery_descriptor = runtimeProofDescriptor(request);
  f.attempt.runtime_resource_key = request.resourceKey;
  f.runtime.findSlot.mockResolvedValue({
    resource_key: request.resourceKey,
    state: 'unknown',
    job_id: f.job.id,
    conversation_id: f.job.conversation_id,
    fence: '1',
    external_operation_ref: request.operationRef,
  });
  f.native.reconcile.mockResolvedValue({
    ...request,
    terminalProofId: f.proof.terminalProofId,
    localTransportClosed: true,
    remoteOutcome: 'unknown',
    outcome: 'abandoned_unknown',
    observedAt: f.now,
  });
  const original = f.query.getMockImplementation()!;
  f.query.mockImplementation(async (sql, args) =>
    sql.startsWith('SELECT fence::text,state,external_operation_ref')
      ? [
          {
            fence: '1',
            state: 'unknown',
            job_id: f.job.id,
            conversation_id: f.job.conversation_id,
            external_operation_ref: request.operationRef,
          },
        ]
      : original(sql, args),
  );
  await f.usecase.execute(
    { userId: '1', sessionId: f.grant.session_public_id! },
    f.job.id,
  );
  expect(f.cleanup.execute).toHaveBeenCalledExactlyOnceWith(f.job.id);
  const write = f.query.mock.calls.find(([sql]) =>
    sql.includes("kind='reconcile'"),
  );
  const descriptor = JSON.parse(String(write?.[1]?.[1]));
  expect(descriptor.schema_version).toBe(3);
  expect(descriptor.terminal_proof).toMatchObject({
    outcome: 'abandoned_unknown',
    local_transport_closed: true,
    remote_outcome: 'unknown',
  });
  expect(f.run.error_code).toBe('nodia_ai:outcome_unknown');
  expect(JSON.stringify(descriptor)).not.toContain('process_closed');
});

describe('Agentic terminal receipt maintenance', () => {
  function pending() {
    const f = setup();
    const original = f.query.getMockImplementation()!;
    f.query.mockImplementation(async (sql, args) => {
      if (sql.startsWith('SELECT j.id AS job_id,s.resource_key'))
        return [{ job_id: f.job.id, resource_key: f.request.resourceKey }];
      if (sql.startsWith('SELECT fence::text,state,external_operation_ref'))
        return [{
          fence: '1',
          state: 'unknown',
          external_operation_ref: f.request.operationRef,
          job_id: f.job.id,
          conversation_id: f.job.conversation_id,
        }];
      return original(sql, args);
    });
    return f;
  }

  it('commits a matching native receipt without a human token or a second dispatch, leaving a durable ACK', async () => {
    const f = pending();
    await f.usecase.observePending();
    expect(f.authorize.execute).not.toHaveBeenCalled();
    expect(f.native.reconcile).not.toHaveBeenCalled();
    expect(f.native.observeTerminal).toHaveBeenCalledOnce();
    expect(f.cleanup.execute).not.toHaveBeenCalled();
    expect(f.run.state).toBe('failed');
    expect(f.run.error_code).toBe('nodia_ai:response_unavailable');
    expect(f.query.mock.calls.some(([sql]) => sql.includes("stage_key='reconcile_ack'"))).toBe(true);
    expect(f.query.mock.calls.some(([sql]) => sql.includes('provider_dispatches_used'))).toBe(false);
  });

  it('leaves an unknown attempt alone if there is no existing terminal receipt', async () => {
    const f = pending();
    f.native.observeTerminal.mockResolvedValueOnce(null);
    await f.usecase.observePending();
    expect(f.native.reconcile).not.toHaveBeenCalled();
    expect(f.query.mock.calls.some(([sql]) => sql.includes("runtime_slots SET state='free'"))).toBe(false);
  });

  it('keeps restore quarantine out of native observation even when a stale candidate is returned', async () => {
    const f = pending();
    f.job.recovery_descriptor = { ...f.job.recovery_descriptor, restore_quarantined: true };
    await f.usecase.observePending();
    expect(f.native.observeTerminal).not.toHaveBeenCalled();
  });

  it('refuses to commit a receipt if the attempt lost its SQL fence while it was being read', async () => {
    const f = pending();
    const jobBeforeRead = { ...f.job };
    f.runtime.findJob.mockResolvedValueOnce(jobBeforeRead);
    f.native.observeTerminal.mockImplementationOnce(async () => {
      f.job.fence = '99';
      return f.proof;
    });
    await expect(f.usecase.observePending()).rejects.toThrow('receipt_observation_unavailable');
    expect(f.query.mock.calls.some(([sql]) => sql.includes("runtime_slots SET state='free'"))).toBe(false);
  });
});
