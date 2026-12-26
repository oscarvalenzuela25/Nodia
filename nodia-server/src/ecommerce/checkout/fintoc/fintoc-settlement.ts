import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { closeCheckoutHold } from '../../inventory/inventory.js';
import type { InventoryScope } from '../../inventory/inventory-policy.js';
import { lockInventoryScope } from '../../inventory/inventory-position.js';
import { markCreationUnknown } from './fintoc-dispatch.js';
import { settleInventory } from './settle-inventory.js';
import type { FintocBinding } from './session-contract.js';
import { type PaymentEvidence, settlementAction } from './settlement-policy.js';

type Target = InventoryScope & {
  attemptId: string; orderId: string; cartId: string; effectId: string;
  status: 'creating' | 'watching' | 'paid' | 'expired' | 'declined';
};
type Evidence = PaymentEvidence & { generation: number; paymentId: string | null; paymentType: string | null };

// Only the consumer's own dispatches are eligible. Observing an unrelated checkout in the lab has no effect.
async function claim(tx: EntityManager, scope?: FintocBinding) {
  const [job] = await tx.query<Target[]>(`
    SELECT d.business_id AS "businessId",d.store_id AS "storeId",d.order_id AS "orderId",
      d.attempt_id AS "attemptId",d.effect_id AS "effectId",a.cart_id AS "cartId",d.status
    FROM ecommerce_fintoc_dispatches d JOIN ecommerce_payment_attempts a ON a.id=d.attempt_id
    LEFT JOIN ecommerce_fintoc_checks c ON c.attempt_id=d.attempt_id
    WHERE d.environment='lab' AND d.status<>'review' AND (
      (d.status='creating' AND d.deadline<=statement_timestamp()) OR
      (d.status<>'creating' AND (c.review IS NOT NULL OR
        (c.generation>d.applied_generation AND c.lease_until IS NULL AND NOT c.notified))))
      AND ($1::uuid IS NULL OR (d.business_id=$1 AND d.store_id=$2 AND d.connection_id=$3
        AND d.credential_generation=$4 AND a.policy->>'presentation'='hosted'))
    ORDER BY d.started_at,d.attempt_id LIMIT 1 FOR UPDATE OF d SKIP LOCKED`,
  [scope?.businessId ?? null, scope?.storeId ?? null, scope?.connectionId ?? null, scope?.credentialGeneration ?? null]);
  return job;
}

async function review(tx: EntityManager, job: Target, incident: string) {
  await tx.query(`UPDATE ecommerce_fintoc_dispatches SET status='review',incident=$2 WHERE attempt_id=$1`,
    [job.attemptId, incident]);
  await tx.query(`UPDATE ecommerce_fintoc_checks SET due_at=NULL,review=coalesce(review,$2)
    WHERE attempt_id=$1`, [job.attemptId, incident]);
  // Do not create a second live attempt if the cart was already released or replaced.
  await tx.query(`UPDATE ecommerce_payment_attempts a SET conflict=true,version=a.version+1,next_observation_at=NULL,
    status=CASE WHEN c.active_attempt_id=a.id THEN 'attention_required' ELSE a.status END
    FROM ecommerce_carts c WHERE a.id=$1 AND c.id=a.cart_id`, [job.attemptId]);
  // A financial incident cannot reopen a completed delivery or discard an accepted cancellation.
  await tx.query(`UPDATE ecommerce_orders SET version=version+1,
    status=CASE WHEN status IN ('closed','cancelled','cancellation_pending') THEN status ELSE 'attention_required' END
    WHERE id=$1`, [job.orderId]);
  return 'review';
}

async function recordPayment(tx: EntityManager, job: Target, read: Evidence) {
  await tx.query(`INSERT INTO ecommerce_fintoc_captures
      (attempt_id,effect_id,connection_id,payment_id,payment_type,amount_minor,currency,generation)
    SELECT d.attempt_id,d.effect_id,d.connection_id,$2,$3,o.total_minor,o.currency,$4
    FROM ecommerce_fintoc_dispatches d JOIN ecommerce_orders o ON o.id=d.order_id
    WHERE d.attempt_id=$1 ON CONFLICT(attempt_id) DO NOTHING`,
  [job.attemptId, read.paymentId, read.paymentType, read.generation]);
}

async function apply(tx: EntityManager, job: Target) {
  const { attemptId: id, orderId, cartId, effectId } = job;
  await lockInventoryScope(tx, job);
  const [cart] = await tx.query<{ active: boolean }[]>(`
    SELECT active_attempt_id=$2 AND status='checkout_locked' AS active
    FROM ecommerce_carts WHERE id=$1 FOR UPDATE`, [cartId, id]);
  const [order] = await tx.query<{ status: string }[]>(
    'SELECT status FROM ecommerce_orders WHERE id=$1 FOR UPDATE', [orderId]);
  const [attempt] = await tx.query<{ reservationId: string; conflict: boolean }[]>(`
    SELECT reservation_id AS "reservationId",conflict FROM ecommerce_payment_attempts WHERE id=$1 FOR UPDATE`, [id]);
  if (job.status === 'creating') {
    await markCreationUnknown(tx, id);
    return 'review';
  }
  const [read] = await tx.query<Evidence[]>(`
    SELECT c.generation,c.review,c.remaining,c.due_at IS NOT NULL AS scheduled,
      c.payment_id AS "paymentId",c.payment_type AS "paymentType",r.result,
      r.session_status AS session,r.payment_status AS payment
    FROM ecommerce_fintoc_checks c LEFT JOIN ecommerce_fintoc_reads r
      ON r.attempt_id=c.attempt_id AND r.generation=c.generation AND r.finished_at IS NOT NULL
    WHERE c.attempt_id=$1 AND (c.review IS NOT NULL OR (c.lease_until IS NULL AND NOT c.notified))
    FOR UPDATE OF c`, [id]);
  if (!read) return 'deferred';
  const action = settlementAction(read);
  await tx.query('UPDATE ecommerce_fintoc_dispatches SET applied_generation=$2 WHERE attempt_id=$1', [id, read.generation]);
  const captured = read.session === 'finished' && read.payment === 'succeeded' && read.result === 'succeeded'
    && !!read.paymentId && !!read.paymentType;
  if (captured) await recordPayment(tx, job, read);
  const cancelling = order.status === 'cancellation_pending';
  if (captured && (order.status === 'cancelled' || (cancelling && job.status !== 'paid'))) {
    await tx.query("INSERT INTO ecommerce_fintoc_effects(effect_id,kind) VALUES($1,'refund_review') ON CONFLICT DO NOTHING",
      [effectId]);
    // No shipment may follow this capture. Never convert a hold or restock an earlier debit.
    await closeCheckoutHold(tx, job, attempt.reservationId, 'order_cancelled');
    return review(tx, job, 'PAID_AFTER_CANCELLATION');
  }
  if (action === 'review') return review(tx, job, read.review ?? 'INCONSISTENT_RESULT');
  if (job.status !== 'watching') {
    if (action === 'wait' && read.scheduled) return 'waiting';
    if (job.status === (action === 'capture' ? 'paid' : action)) return 'duplicate';
    return review(tx, job, 'CONTRADICTORY_RESULT');
  }
  if (!cart.active || (order.status !== 'pending_payment' && !cancelling) || attempt.conflict)
    return review(tx, job, 'ORDER_CONFLICT');
  if (action === 'wait') {
    await tx.query(`UPDATE ecommerce_fintoc_checks SET due_at=coalesce(due_at,
      least(deadline,clock_timestamp()+interval '30 seconds')) WHERE attempt_id=$1`, [id]);
    await tx.query(`UPDATE ecommerce_payment_attempts a SET next_observation_at=c.due_at,
      observation_remaining=c.remaining,version=version+1 FROM ecommerce_fintoc_checks c
      WHERE a.id=$1 AND c.attempt_id=a.id`, [id]);
    return 'waiting';
  }
  const { reservationId } = attempt;
  const paid = action === 'capture';
  if (paid) {
    if (!captured) return review(tx, job, 'UNLINKED_PAYMENT');
    const result = await settleInventory(tx, job, { reservationId, orderId, attemptId: id, effectId });
    if (result.kind === 'review') return review(tx, job, result.reason);
    await tx.query(`INSERT INTO ecommerce_fintoc_effects(effect_id,kind)
      VALUES($1,'order_notice'),($1,'fiscal_review')`, [effectId]);
  } else {
    const hold = await closeCheckoutHold(tx, job, reservationId,
      action === 'declined' ? 'payment_declined' : 'payment_expired');
    if (hold.state === 'converted') return review(tx, job, 'STOCK_CONFLICT');
  }
  await tx.query('UPDATE ecommerce_fintoc_dispatches SET status=$2 WHERE attempt_id=$1', [id, paid ? 'paid' : action]);
  await tx.query(`UPDATE ecommerce_payment_attempts SET status=$2,observation_remaining=$3,
    next_observation_at=NULL,version=version+1 WHERE id=$1`,
  [id, paid ? 'confirmed' : action === 'declined' ? 'failed' : 'expired', read.remaining]);
  await tx.query('UPDATE ecommerce_orders SET status=$2,version=version+1 WHERE id=$1',
    [orderId, paid ? 'confirmed' : 'cancelled']);
  await tx.query(`UPDATE ecommerce_carts SET active_attempt_id=NULL,last_attempt_id=$2,version=version+1,
    status=CASE WHEN $3 THEN 'converted' WHEN expires_at>clock_timestamp() THEN 'open' ELSE 'expired' END
    WHERE id=$1 AND active_attempt_id=$2`, [cartId, id, paid]);
  return paid ? 'confirmed' : action;
}

@Injectable()
export class FintocSettlement {
  constructor(private readonly source: DataSource) {}

  // A failed commit leaves the durable observation unapplied for the next consumer.
  async runOne(scope?: FintocBinding) {
    return this.source.transaction('READ COMMITTED', async tx => {
      await tx.query("SET LOCAL lock_timeout='3s'");
      const job = await claim(tx, scope);
      return job ? apply(tx, job) : 'idle';
    });
  }
}
