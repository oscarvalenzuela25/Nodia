import type { EntityManager } from 'typeorm';
import {
  NodiaAiLostLeaseError,
  type NodiaAiClaim,
  type NodiaAiRuntimeReservation,
} from '../nodia-ai-runtime/types/worker.types.js';
import { runtimeProofDescriptor } from '../nodia-ai-runtime/use-case/runtime-reconciliation-descriptor.js';

/**
 * Called inside the Worker's authority checkpoint. Each committed ordinal is
 * a one-use permission to send, even if delivery of that permission is lost.
 */
export async function reserveGeminiSdkDispatch(
  manager: EntityManager,
  claim: NodiaAiClaim,
  reservation: NodiaAiRuntimeReservation,
  ordinal: number,
): Promise<void> {
  const { adapterIdentity, resourceKey, sessionGeneration, operationRef, fence } =
    reservation;
  const { selection_snapshot: selection, context_manifest: manifest } = claim.run;
  if (
    !manager.queryRunner?.isTransactionActive ||
    selection.mode !== 'agentic' ||
    adapterIdentity?.contractVersion !== 'nodia-ai-gemini-sdk-chat/1' ||
    adapterIdentity.connectionId !== selection.connection_id ||
    !sessionGeneration ||
    sessionGeneration !== manifest.session_generation ||
    typeof manifest.configuration_generation !== 'string'
  )
    throw new NodiaAiLostLeaseError();
  if (!Number.isSafeInteger(ordinal) || ordinal < 1)
    throw Error('nodia_ai:invalid_dispatch_ordinal');

  const descriptor = runtimeProofDescriptor({
    engine: 'agentic',
    adapterIdentity,
    resourceKey,
    sessionGeneration,
    operationRef,
    attemptId: claim.attempt.id,
  });
  const rows: {
    phase: string;
    reserved_exchanges: number;
    started_exchanges: number;
    exchange_limit: number;
  }[] = await manager.query(
    `SELECT o.phase,o.reserved_exchanges,o.started_exchanges,
       LEAST(o.exchange_limit,(r.budget_snapshot->>'provider_dispatches')::integer) AS exchange_limit
     FROM ai_generation_operations o
     JOIN nodia_ai_job_attempts a ON a.id=o.chat_attempt_id AND a.job_id=o.chat_job_id
     JOIN nodia_ai_jobs j ON j.id=a.job_id AND j.conversation_id=o.chat_conversation_id
     JOIN nodia_ai_runs r ON r.id=j.run_id
     JOIN nodia_ai_runtime_slots s ON s.generation_operation_id=o.id AND s.resource_key=o.resource_key
     WHERE o.id=$1 AND j.id=$2 AND r.id=$3 AND o.owner_kind='chat'
       AND j.state='leased' AND j.lease_owner=$4 AND j.fence=$5
       AND j.lease_until>clock_timestamp() AND j.deadline_at>clock_timestamp()
       AND j.recovery_descriptor=$7::jsonb
       AND r.state='running' AND r.deadline_at>clock_timestamp() AND r.provider_dispatches_used>=o.reserved_exchanges
       AND o.owner_fence=j.fence AND o.worker_id=j.lease_owner AND o.runtime_fence=$6
       AND o.selection_snapshot=$8::jsonb AND o.selection_snapshot=r.selection_snapshot
       AND r.context_manifest->'adapter_identity'=jsonb_build_object(
         'provider_key',j.recovery_descriptor#>>'{runtime,provider_key}',
         'contract_version',j.recovery_descriptor#>>'{runtime,adapter_contract_version}',
         'connection_id',j.recovery_descriptor#>>'{runtime,connection_id}')
       AND o.configuration_generation=$9 AND r.context_manifest->>'configuration_generation'=o.configuration_generation
       AND o.session_generation=$10 AND r.context_manifest->>'session_generation'=o.session_generation
       AND o.resource_key=$11 AND r.context_manifest->>'resource_key'=o.resource_key
       AND o.auth_session_public_id=$12 AND o.connection_id=$13 AND o.actor_id=r.actor_id
       AND a.phase='dispatch_armed' AND a.ended_at IS NULL AND a.worker_id=o.worker_id
       AND a.fence=o.owner_fence AND a.selection_snapshot=o.selection_snapshot
       AND a.external_operation_ref=o.id::text AND a.runtime_resource_key=o.resource_key AND a.runtime_fence=o.runtime_fence
       AND s.state='held' AND s.job_id=j.id AND s.conversation_id=j.conversation_id
       AND s.holder_worker_id=o.worker_id AND s.fence=o.runtime_fence
       AND s.external_operation_ref=a.external_operation_ref AND s.lease_until>clock_timestamp()
     FOR UPDATE OF o,s,a,j,r`,
    [
      claim.attempt.id,
      claim.job.id,
      claim.run.id,
      claim.attempt.worker_id,
      claim.job.fence,
      fence,
      JSON.stringify(descriptor),
      JSON.stringify(selection),
      manifest.configuration_generation,
      sessionGeneration,
      resourceKey,
      claim.identity.sessionId,
      selection.connection_id,
    ],
  );
  const operation = rows[0];
  if (rows.length !== 1 || !operation) throw new NodiaAiLostLeaseError();
  if (ordinal > operation.exchange_limit) throw Error('nodia_ai:execution_limit');
  const reserved = ordinal === 1 ? 1 : ordinal - 1;
  const phase = ordinal === 1 ? 'dispatch_armed' : 'transport_open';
  if (
    operation.phase !== phase ||
    operation.started_exchanges !== ordinal - 1 ||
    operation.reserved_exchanges !== reserved
  )
    throw Error('nodia_ai:invalid_dispatch_ordinal');

  // The initial arm already charged the run. A continuation consumes a new slot.
  if (ordinal > 1) {
    const consumed: { id: string }[] = await manager.query(
      `WITH consumed AS (
         UPDATE nodia_ai_runs SET provider_dispatches_used=provider_dispatches_used+1
         WHERE id=$1 AND provider_dispatches_used<(budget_snapshot->>'provider_dispatches')::integer
         RETURNING id
       ) SELECT id FROM consumed`,
      [claim.run.id],
    );
    if (consumed.length !== 1) throw Error('nodia_ai:execution_limit');
  }
  const permitted: { id: string }[] = await manager.query(
    `WITH permitted AS (
       UPDATE ai_generation_operations SET phase='transport_open',reserved_exchanges=$2,
         started_exchanges=$2,updated_at=clock_timestamp()
       WHERE id=$1 AND phase=$3 AND reserved_exchanges=$4 AND started_exchanges=$5
       RETURNING id
     ) SELECT id FROM permitted`,
    [claim.attempt.id, ordinal, phase, reserved, ordinal - 1],
  );
  if (permitted.length !== 1) throw new NodiaAiLostLeaseError();
}
