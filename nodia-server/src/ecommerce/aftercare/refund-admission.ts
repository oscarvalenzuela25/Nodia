import { HttpException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { FintocTestConnections } from '../checkout/fintoc/fintoc-sessions.js';
import { refundBody } from '../checkout/fintoc/refund-contract.js';
import { type CheckoutIntent, type PaymentLink, matchesAccount, validIntent } from '../checkout/fintoc/session-contract.js';
import type { EcommerceConfirmRefundDto, EcommerceQuoteRefundDto, EcommerceReconcileRefundDto,
  RefundAdmissionDto, RefundQuoteDto } from '../dto/refund.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { lockOrderScope } from '../orders/order-lock.js';
import { recordAftercare } from './order-effects.js';
import { type Allocation, type Original, allocateRefund } from './refund-allocation.js';

type Payment = CheckoutIntent & PaymentLink & Original;
type Selection = Pick<EcommerceQuoteRefundDto, 'reason' | 'returnId' | 'lines' | 'includeShipping'>;

function changed(): never {
  throw ecommerceError(409, 'REFUND_QUOTE_CHANGED', 'refund_quote_changed');
}

// The order and attempt are locked first. No provider call, even on confirmation.
async function calculate(scope: EcommerceStoreTransaction, connections: FintocTestConnections,
  orderId: string, version: string, input: Selection) {
  const { manager, actorId, businessId, store } = scope;
  const ids = [businessId, store.id, orderId];
  const payments = await manager.query<Payment[]>(`
    SELECT a.business_id AS "businessId",a.store_id AS "storeId",a.id AS "attemptId",
      a.connection_id AS "connectionId",a.credential_generation AS "credentialGeneration",
      a.session_reference AS "sessionReference",a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",
      a.reservation_expires_at AS "reservationExpiresAt",o.total_minor::text AS "amountMinor",o.currency,
      p.payment_id AS "paymentId",p.payment_type AS "paymentType",
      o.snapshot#>>'{summary,totals,shippingMinor}' AS "shippingMinor",
      o.snapshot#>>'{summary,delivery,taxMinor}' AS "shippingTaxMinor",
      (SELECT jsonb_agg((l.snapshot->'price')||jsonb_build_object('orderLineId',l.id) ORDER BY l.id)
        FROM ecommerce_order_lines l WHERE l.order_id=o.id) AS lines
    FROM ecommerce_orders o JOIN ecommerce_payment_attempts a ON a.order_id=o.id
    JOIN ecommerce_fintoc_captures p ON (p.attempt_id,p.connection_id,p.environment,p.amount_minor,p.currency)
      =(a.id,a.connection_id,a.environment,o.total_minor,o.currency)
    JOIN ecommerce_fintoc_dispatches d ON d.attempt_id=a.id
    JOIN ecommerce_fintoc_checks c ON c.attempt_id=a.id AND c.payment_id=p.payment_id AND c.payment_type=p.payment_type
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 AND a.mode='synthetic'
      AND a.environment='lab' AND a.policy->>'provider'='fintoc'
      AND ((o.status IN ('closed','cancellation_pending') AND a.status='confirmed' AND NOT a.conflict
          AND d.status='paid' AND c.review IS NULL)
        OR (o.status IN ('cancellation_pending','cancelled') AND a.conflict AND d.status='review'
          AND d.incident='PAID_AFTER_CANCELLATION' AND c.review=d.incident AND d.applied_generation=p.generation))
      AND NOT EXISTS (SELECT FROM ecommerce_refunds r WHERE r.attempt_id=a.id AND r.status='uncertain'
        AND r.observed_amount IS NOT NULL AND r.observed_amount<>r.amount)
      AND NOT EXISTS (SELECT FROM ecommerce_fintoc_refunds f WHERE f.attempt_id=a.id
        AND f.state NOT IN ('failed','canceled')
        AND NOT EXISTS (SELECT FROM ecommerce_refunds r WHERE r.id=f.operation_id AND r.attempt_id=f.attempt_id))
    FOR UPDATE OF d,c`, ids);
  const [payment] = payments;
  if (payments.length !== 1 || !validIntent(payment) || !matchesAccount(connections.find(payment), payment))
    throw ecommerceError(409, 'REFUND_UNAVAILABLE', 'refund_unavailable');
  const returnId = input.returnId?.toLowerCase() ?? null;
  let eligible: Map<string, number> | undefined;
  if (returnId) {
    const lines = await manager.query<{ id: string; quantity: number }[]>(`
      SELECT order_line_id AS id,quantity-rejected AS quantity FROM ecommerce_return_lines
      WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND return_id=$4 FOR UPDATE`, [...ids, returnId]);
    if (!lines.length) throw ecommerceError(404, 'RETURN_NOT_FOUND', 'return_not_found');
    eligible = new Map(lines.map(l => [l.id, l.quantity]));
  }
  const taken = await manager.query<Allocation[]>(`
    SELECT r.amount::text,q.breakdown,q.return_id AS "returnId"
    FROM ecommerce_refunds r JOIN ecommerce_refund_quotes q ON q.id=r.quote_id
    WHERE r.business_id=$1 AND r.store_id=$2 AND r.order_id=$3 AND r.status<>'failed' ORDER BY r.id FOR UPDATE OF r`, ids);
  const allocation = allocateRefund(payment, taken, { ...input, returnId: returnId ?? undefined }, eligible);
  const fingerprint = ecommerceDigest({ orderId, version, actorId, payment, returnId, reason: input.reason,
    includeShipping: input.includeShipping, taken, allocation });
  return { ...allocation, fingerprint, returnId, payment };
}

export async function quoteRefund(scope: EcommerceStoreTransaction, connections: FintocTestConnections,
  orderId: string, body: EcommerceQuoteRefundDto): Promise<RefundQuoteDto> {
  const { manager, businessId, actorId, store } = scope;
  const { version } = await lockOrderScope(manager, { businessId, storeId: store.id }, orderId);
  assertEcommerceVersion(version, body.expectedVersion);
  const { amount, breakdown, fingerprint, returnId } = await calculate(scope, connections, orderId, version, body);
  const refundQuoteId = randomUUID();
  const [quote] = await manager.query<{ expires: Date }[]>(`
    INSERT INTO ecommerce_refund_quotes(id,business_id,store_id,order_id,actor_id,order_version,return_id,
      reason,include_shipping,amount,currency,breakdown,fingerprint,expires_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'CLP',$11,$12,clock_timestamp()+interval '5 minutes')
    RETURNING expires_at AS expires`, [refundQuoteId, businessId, store.id, orderId, actorId, version, returnId,
    body.reason, body.includeShipping, amount, JSON.stringify(breakdown), fingerprint]);
  return { refundQuoteId, orderVersion: version, amount, breakdown, currency: 'CLP', expiresAt: quote.expires.toISOString() };
}

export async function confirmRefund(scope: EcommerceStoreTransaction, connections: FintocTestConnections,
  orderId: string, body: EcommerceConfirmRefundDto): Promise<RefundAdmissionDto> {
  const { manager, businessId, actorId, store } = scope;
  const target = { businessId, storeId: store.id };
  const { version } = await lockOrderScope(manager, target, orderId);
  const [quote] = await manager.query<(Allocation & { reason: string; includeShipping: boolean; fingerprint: string })[]>(`
    SELECT amount::text,breakdown,reason,include_shipping AS "includeShipping",return_id AS "returnId",fingerprint
    FROM ecommerce_refund_quotes WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND id=$4
      AND actor_id=$5 AND order_version=$6 AND expires_at>clock_timestamp() FOR UPDATE`,
  [businessId, store.id, orderId, body.refundQuoteId, actorId, version]);
  if (!quote || body.expectedVersion !== version) changed();
  const current = await calculate(scope, connections, orderId, version, {
    reason: quote.reason, returnId: quote.returnId ?? undefined, includeShipping: quote.includeShipping,
    lines: quote.breakdown.lines.map(({ orderLineId, quantity }) => ({ orderLineId, quantity })),
  }).catch((error: unknown) => {
    if (error instanceof HttpException) changed();
    throw error;
  });
  if (current.fingerprint !== quote.fingerprint || current.amount !== quote.amount ||
      ecommerceDigest(current.breakdown) !== ecommerceDigest(quote.breakdown)) changed();
  const { payment, amount } = current;
  const refundId = randomUUID();
  const { reference } = refundBody({ intent: payment, operationId: refundId, amount: Number(amount),
    paymentId: payment.paymentId, paymentType: payment.paymentType }).metadata;
  const rows = await manager.query<{ id: string }[]>(`
    INSERT INTO ecommerce_refunds(id,business_id,store_id,order_id,attempt_id,connection_id,credential_generation,
      quote_id,payment_id,method,amount,currency,reference)
    SELECT $1,$2,$3,$4,$5,$6,$7,id,$9,$10,amount,currency,$11 FROM ecommerce_refund_quotes
    WHERE id=$8 AND expires_at>clock_timestamp() RETURNING id`, [refundId, businessId, store.id, orderId,
    payment.attemptId, payment.connectionId, payment.credentialGeneration, body.refundQuoteId,
    payment.paymentId, payment.paymentType, reference]);
  if (!rows.length) changed();
  await manager.query('INSERT INTO ecommerce_refund_jobs(refund_id,business_id,store_id) VALUES($1,$2,$3)',
    [refundId, businessId, store.id]);
  const order = await recordAftercare(manager, target, orderId, 'refund_requested', { refundId }, scope);
  return { refundId, amount, currency: 'CLP', status: 'requested', version: '1', orderVersion: order.version };
}

export async function scheduleObservation(scope: EcommerceStoreTransaction, refundId: string, body: EcommerceReconcileRefundDto) {
  const { manager, businessId, store, actorId } = scope;
  const [refund] = await manager.query<{ orderId: string }[]>(`
    SELECT order_id AS "orderId" FROM ecommerce_refunds WHERE business_id=$1 AND store_id=$2 AND id=$3`,
  [businessId, store.id, refundId]);
  if (!refund) throw ecommerceError(404, 'REFUND_NOT_FOUND', 'refund_not_found');
  const { orderId } = refund;
  const order = await lockOrderScope(manager, { businessId, storeId: store.id }, orderId);
  const [job] = await manager.query<{ version: string }[]>(`
    SELECT r.version::text FROM ecommerce_refunds r JOIN ecommerce_refund_jobs j ON j.refund_id=r.id
    WHERE r.id=$1 AND r.status IN ('pending','uncertain') AND NOT j.recovery
      AND (j.lease_until IS NULL OR j.lease_until<=clock_timestamp()) FOR UPDATE OF r,j`, [refundId]);
  if (!job) throw ecommerceError(409, 'REFUND_UNAVAILABLE', 'refund_unavailable');
  assertEcommerceVersion(job.version, body.expectedVersion);
  const observationId = randomUUID();
  const version = String(BigInt(job.version) + 1n);
  await manager.query('UPDATE ecommerce_refunds SET version=$2,updated_at=clock_timestamp() WHERE id=$1', [refundId, version]);
  await manager.query(`UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp(),recovery=true
    WHERE refund_id=$1`, [refundId]);
  await manager.query(`INSERT INTO ecommerce_refund_observations(id,refund_id,version,actor_id,reason)
    VALUES($1,$2,$3,$4,$5)`, [observationId, refundId, version, actorId, body.reason]);
  return { orderId, version: order.version, result: { refundId, observationId, version } };
}
