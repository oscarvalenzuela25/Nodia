import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ecommerceDigest } from '../../ecommerce-command.js';
import { FintocInbox } from './fintoc-inbox.js';
import { FintocCheckoutSessions, FintocTestConnections } from './fintoc-sessions.js';
import { type CheckoutIntent, canOpen, fintocVersion, matchesAccount, sessionRequest, validIntent } from './session-contract.js';

@Injectable()
export class FintocDispatch {
  constructor(private readonly source: DataSource, private readonly inbox: FintocInbox,
    private readonly sessions: FintocCheckoutSessions, private readonly connections: FintocTestConnections) {}

  // Called under the attempt and outbox locks. The transaction must commit before sending.
  async prepare(tx: EntityManager, attemptId: string) {
    const [intent] = await tx.query<CheckoutIntent[]>(`
      SELECT a.business_id AS "businessId",a.store_id AS "storeId",a.id AS "attemptId",
        a.connection_id AS "connectionId",a.credential_generation AS "credentialGeneration",
        a.session_reference AS "sessionReference",a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",
        a.reservation_expires_at AS "reservationExpiresAt",o.total_minor::text AS "amountMinor",o.currency
      FROM ecommerce_payment_attempts a JOIN ecommerce_orders o ON o.id=a.order_id
      WHERE a.id=$1 AND a.status='queued' AND a.mode='synthetic' AND a.environment='lab'
        AND a.policy->>'provider'='fintoc' AND o.status='pending_payment'`, [attemptId]);
    if (!intent || !validIntent(intent) || !matchesAccount(this.connections.find(intent), intent)) return;
    const request = sessionRequest(intent);
    if (!canOpen(intent, request, Date.now())) return;
    await tx.query(`
      INSERT INTO ecommerce_fintoc_dispatches(business_id,store_id,attempt_id,order_id,connection_id,
        credential_generation,request_digest,creation_key,api_version,status,deadline)
      SELECT business_id,store_id,id,order_id,connection_id,credential_generation,$2,$3,$4,'creating',launch_deadline
      FROM ecommerce_payment_attempts WHERE id=$1`,
    [attemptId, ecommerceDigest(request), ecommerceDigest({ reference: request.metadata.reference,
      operation: { kind: 'create' } }), fintocVersion]);
    await tx.query(`UPDATE ecommerce_payment_attempts SET status='uncertain',version=version+1,
      next_observation_at=clock_timestamp()+interval '5 seconds' WHERE id=$1`, [attemptId]);
    return intent;
  }

  async send(intent: CheckoutIntent) {
    const result = await this.sessions.createHostedSession(intent, AbortSignal.timeout(10_000));
    await this.source.transaction(async tx => {
      const [current] = await tx.query<{ attempt_id: string }[]>(`
        SELECT attempt_id FROM ecommerce_fintoc_dispatches WHERE attempt_id=$1 AND status='creating' FOR UPDATE`,
      [intent.attemptId]);
      if (!current) return;
      const linked = result.kind === 'prepared' && await this.inbox.track(intent, result.sessionId, tx);
      if (linked) {
        await tx.query("UPDATE ecommerce_fintoc_dispatches SET status='watching' WHERE attempt_id=$1", [intent.attemptId]);
        return;
      }
      // No trustworthy reference. Never retry an uncertain creation on a worker restart.
      await markCreationUnknown(tx, intent.attemptId);
    });
  }
}

export async function markCreationUnknown(tx: EntityManager, id: string) {
  await tx.query(`UPDATE ecommerce_fintoc_dispatches SET status='review',incident='CREATION_UNKNOWN'
    WHERE attempt_id=$1 AND status='creating'`, [id]);
  await tx.query(`UPDATE ecommerce_payment_attempts SET status='attention_required',version=version+1,
    next_observation_at=NULL WHERE id=$1 AND status='uncertain'`, [id]);
}
