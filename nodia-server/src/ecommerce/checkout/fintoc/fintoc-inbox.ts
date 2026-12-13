import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ecommerceDigest } from '../../ecommerce-command.js';
import { AttemptPilot, sealFintocSession, validConnection } from '../attempt-pilot.js';
import { type CheckoutIntent, type FintocBinding, sessionId, validIntent } from './session-contract.js';
import { type FintocSignal, verifyWebhook } from './webhook-contract.js';

type Endpoint = FintocBinding & { mode: 'test'; webhookSecret: string };

// Nothing is subscribed by default. The isolated HTTP lab supplies one secret per endpoint generation.
@Injectable()
export class FintocEndpoints {
  find(_reference: string): Endpoint | null {
    return null;
  }
}

type Receipt = 'accepted' | 'retry' | 'invalid' | 'conflict';

async function record(tx: EntityManager, scope: Endpoint, signal: FintocSignal): Promise<Receipt> {
  await tx.query("SET LOCAL lock_timeout = '750ms'");
  await tx.query("SET LOCAL statement_timeout = '1500ms'");
  const digest = ecommerceDigest(signal.resourceId);
  const session = signal.eventType.startsWith('checkout_session.');
  const [check] = await tx.query<{ attempt_id: string }[]>(`
    SELECT attempt_id FROM ecommerce_fintoc_checks
    WHERE business_id=$1 AND store_id=$2 AND connection_id=$3 AND credential_generation=$4 AND environment='lab'
      AND ${session ? 'session_digest' : 'payment_id'}=$5 FOR UPDATE`,
  [scope.businessId, scope.storeId, scope.connectionId, scope.credentialGeneration, session ? digest : signal.resourceId]);
  // A payment event can precede the first trusted session read. Never assign it by amount or customer.
  if (!check) return 'retry';
  const inserted = await tx.query<{ event_id: string }[]>(`
    INSERT INTO ecommerce_fintoc_signals(attempt_id,connection_id,event_id,event_type,resource_digest)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING event_id`,
  [check.attempt_id, scope.connectionId, signal.eventId, signal.eventType, digest]);
  if (!inserted.length) {
    const [same] = await tx.query<{ matches: boolean }[]>(`
      SELECT attempt_id=$1 AND event_type=$4 AND resource_digest=$5 AS matches
      FROM ecommerce_fintoc_signals WHERE connection_id=$2 AND environment='lab' AND event_id=$3`,
    [check.attempt_id, scope.connectionId, signal.eventId, signal.eventType, digest]);
    if (same?.matches) return 'accepted';
    await tx.query(`UPDATE ecommerce_fintoc_checks SET review='event_collision',due_at=NULL,lease_until=NULL
      WHERE attempt_id=$1`, [check.attempt_id]);
    await tx.query(`UPDATE ecommerce_fintoc_reads SET finished_at=clock_timestamp(),result='event_collision'
      WHERE attempt_id=$1 AND finished_at IS NULL`, [check.attempt_id]);
    return 'conflict';
  }
  // Wake only on a new event. A notification must not bypass a provider cooldown or replenish the budget.
  await tx.query(`UPDATE ecommerce_fintoc_checks SET notified=true,
    due_at=LEAST(deadline,GREATEST(clock_timestamp(),retry_after))
    WHERE attempt_id=$1 AND review IS NULL`, [check.attempt_id]);
  return 'accepted';
}

@Injectable()
export class FintocInbox {
  constructor(private readonly source: DataSource, private readonly endpoints: FintocEndpoints,
    private readonly pilot: AttemptPilot) {}

  // The internal caller supplies the creation receipt, never a callback field.
  async track(intent: CheckoutIntent, id: string, tx: EntityManager = this.source.manager) {
    if (!validIntent(intent) || !sessionId(id)) return false;
    const connection = this.pilot.connection(intent);
    if (!connection || !validConnection(connection) || connection.connectionId !== intent.connectionId
        || connection.credentialGeneration !== intent.credentialGeneration) return false;
    const inserted = await tx.query<{ attempt_id: string }[]>(`
      INSERT INTO ecommerce_fintoc_checks(business_id,store_id,attempt_id,connection_id,credential_generation,
        deadline,remaining,session_digest,sealed_session)
      SELECT business_id,store_id,id,connection_id,credential_generation,observe_until,observation_remaining,$7,$8
      FROM ecommerce_payment_attempts WHERE business_id=$1 AND store_id=$2 AND id=$3 AND connection_id=$4
        AND credential_generation=$5 AND session_reference=$6 AND environment='lab' AND mode='synthetic'
      ON CONFLICT DO NOTHING RETURNING attempt_id`,
    [intent.businessId, intent.storeId, intent.attemptId, intent.connectionId, intent.credentialGeneration,
      intent.sessionReference, ecommerceDigest(id), sealFintocSession(connection, intent.attemptId, id)]);
    return inserted.length === 1;
  }

  async receive(reference: string, body: Buffer, signature: string): Promise<Receipt> {
    const scope = this.endpoints.find(reference);
    if (!scope || scope.mode !== 'test') return 'invalid';
    const event = verifyWebhook(body, signature, scope.webhookSecret, Date.now());
    if (!event) return 'invalid';
    try {
      return await this.source.transaction(tx => record(tx, scope, event));
    } catch {
      // The sender must retry after a lock timeout, rollback or lost commit acknowledgement.
      return 'retry';
    }
  }
}
