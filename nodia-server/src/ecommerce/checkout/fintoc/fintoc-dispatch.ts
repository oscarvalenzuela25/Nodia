import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AttemptPilot, sealToken, validConnection } from '../attempt-pilot.js';
import { ecommerceDigest } from '../../ecommerce-command.js';
import { lockInventoryScope } from '../../inventory/inventory-position.js';
import { FintocInbox } from './fintoc-inbox.js';
import { FintocCheckoutSessions, FintocTestConnections } from './fintoc-sessions.js';
import { type CheckoutIntent, type Prepared, canOpen, fintocHostedOrigin, fintocVersion, hostedLaunchBufferSeconds,
  matchesAccount, sessionRequest, validIntent } from './session-contract.js';

const intentColumns = `a.business_id AS "businessId",a.store_id AS "storeId",a.id AS "attemptId",
  a.connection_id AS "connectionId",a.credential_generation AS "credentialGeneration",
  a.session_reference AS "sessionReference",a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",
  a.reservation_expires_at AS "reservationExpiresAt",o.total_minor::text AS "amountMinor",o.currency,
  CASE WHEN a.policy->>'presentation'='hosted' THEN o.canonical_host END AS "returnHost"`;

type Recoverable = CheckoutIntent & { requestDigest: string; orderId: string; cartId: string };

@Injectable()
export class FintocDispatch {
  constructor(private readonly source: DataSource, private readonly inbox: FintocInbox,
    private readonly sessions: FintocCheckoutSessions, private readonly connections: FintocTestConnections,
    private readonly pilot: AttemptPilot) {}

  // Called under the attempt and outbox locks. The transaction must commit before sending.
  async prepare(tx: EntityManager, attemptId: string) {
    const [intent] = await tx.query<CheckoutIntent[]>(`
      SELECT ${intentColumns}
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
        if (intent.returnHost) {
          await this.prepareLaunch(tx, intent, intent.returnHost, result);
          await this.scheduleExpiry(tx, intent.attemptId, result.expiresAt);
        }
        await tx.query("UPDATE ecommerce_fintoc_dispatches SET status='watching' WHERE attempt_id=$1", [intent.attemptId]);
        return;
      }
      // No trustworthy reference. Never retry an uncertain creation on a worker restart.
      await markCreationUnknown(tx, intent.attemptId);
    });
  }

  // An operator supplies a candidate found through Fintoc. Only the original frozen request can bind it.
  async recoverHosted(attemptId: string, session: string) {
    const [intent] = await this.source.query<Recoverable[]>(`
      SELECT ${intentColumns},d.request_digest AS "requestDigest",a.order_id AS "orderId",a.cart_id AS "cartId"
      FROM ecommerce_fintoc_dispatches d JOIN ecommerce_payment_attempts a ON a.id=d.attempt_id
      JOIN ecommerce_orders o ON o.id=a.order_id
      WHERE a.id=$1 AND a.policy->>'presentation'='hosted' AND a.status='attention_required'
        AND d.status='review' AND d.incident='CREATION_UNKNOWN' AND d.api_version=$2`, [attemptId, fintocVersion]);
    const host = intent?.returnHost;
    if (!host || !validIntent(intent) || ecommerceDigest(sessionRequest(intent)) !== intent.requestDigest) return false;
    const result = await this.sessions.recoverHostedSession(intent, session);
    if (result.kind !== 'prepared') return false;
    return this.source.transaction(async tx => {
      await tx.query("SET LOCAL lock_timeout='3s'");
      const [dispatch] = await tx.query(`
        SELECT attempt_id FROM ecommerce_fintoc_dispatches
        WHERE attempt_id=$1 AND status='review' AND incident='CREATION_UNKNOWN' FOR UPDATE`, [attemptId]);
      if (!dispatch || !await lockInventoryScope(tx, intent)) return false;
      await tx.query('SELECT id FROM ecommerce_carts WHERE id=$1 FOR UPDATE', [intent.cartId]);
      await tx.query('SELECT id FROM ecommerce_orders WHERE id=$1 FOR UPDATE', [intent.orderId]);
      await tx.query('SELECT id FROM ecommerce_payment_attempts WHERE id=$1 FOR UPDATE', [attemptId]);
      const ready = await this.prepareLaunch(tx, intent, host, result);
      if (!ready) return false;
      if (!await this.inbox.track(intent, result.sessionId, tx)) throw new Error('ecommerce:session_already_bound');
      await this.scheduleExpiry(tx, intent.attemptId, result.expiresAt);
      await tx.query("UPDATE ecommerce_fintoc_dispatches SET status='watching',incident=NULL WHERE attempt_id=$1", [attemptId]);
      return true;
    });
  }

  private async prepareLaunch(tx: EntityManager, intent: CheckoutIntent, host: string, result: Prepared) {
    const connection = this.pilot.connection({ ...intent, host });
    if (!validConnection(connection) || connection.destination !== fintocHostedOrigin
        || connection.connectionId !== intent.connectionId || connection.credentialGeneration !== intent.credentialGeneration) return false;
    const [ready] = await tx.query<{ id: string }[]>(`
      WITH prepared AS (
        UPDATE ecommerce_payment_attempts a SET status='ready',version=a.version+1,
          sealed_token=$2,destination=$3,next_observation_at=$4
        FROM ecommerce_orders o,ecommerce_carts c,ecommerce_inventory_reservations r
        WHERE a.id=$1 AND a.status IN ('uncertain','attention_required') AND NOT a.conflict AND a.launch_issued_at IS NULL
          AND a.order_id=o.id AND o.status='pending_payment' AND o.id=r.order_id
          AND a.cart_id=c.id AND c.active_attempt_id=a.id AND c.status='checkout_locked'
          AND r.id=a.reservation_id AND r.state='held' AND r.expires_at=a.reservation_expires_at
          AND $4::timestamptz>clock_timestamp()+make_interval(secs=>$5) AND $4<r.expires_at
        RETURNING a.id
      ) SELECT id FROM prepared`,
    [intent.attemptId, sealToken(connection, intent.attemptId, result.sessionId), connection.destination,
      result.expiresAt, hostedLaunchBufferSeconds]);
    return !!ready;
  }

  private async scheduleExpiry(tx: EntityManager, attemptId: string, expiresAt: string) {
    // An unlaunched checkout needs a read at expiration. Launch can bring that read forward.
    await tx.query('UPDATE ecommerce_fintoc_checks SET due_at=$2 WHERE attempt_id=$1', [attemptId, expiresAt]);
  }
}

export async function markCreationUnknown(tx: EntityManager, id: string) {
  await tx.query(`UPDATE ecommerce_fintoc_dispatches SET status='review',incident='CREATION_UNKNOWN'
    WHERE attempt_id=$1 AND status='creating'`, [id]);
  await tx.query(`UPDATE ecommerce_payment_attempts SET status='attention_required',version=version+1,
    next_observation_at=NULL WHERE id=$1 AND status='uncertain'`, [id]);
}
