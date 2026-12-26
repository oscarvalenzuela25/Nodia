import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AttemptPilot, openFintocSession, validConnection } from '../checkout/attempt-pilot.js';
import { refundBody, type RefundCommand } from '../checkout/fintoc/refund-contract.js';
import { FintocRefunds } from '../checkout/fintoc/refunds.js';
import type { CheckoutIntent, PaymentLink } from '../checkout/fintoc/session-contract.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { lockOrderScope } from '../orders/order-lock.js';
import { recordAftercare } from './order-effects.js';
import { refundAction, refundOutcome, type ActiveStatus, type Observation } from './refund-worker-policy.js';

type Candidate = CheckoutIntent & PaymentLink & Observation & {
  id: string; orderId: string; reference: string; digest: string; sealed: Buffer;
  status: ActiveStatus; recovery: boolean; generation: number;
};

// The adapter commits its own journal before the order transaction. Restore
// from the matching read even if the process died between these two commits.
const receipt = `
  LEFT JOIN ecommerce_fintoc_refunds f ON f.connection_id=r.connection_id AND f.operation_id=r.id
    AND f.business_id=r.business_id AND f.store_id=r.store_id AND f.attempt_id=r.attempt_id
    AND f.environment=r.environment AND f.credential_generation=r.credential_generation
    AND f.payment_id=r.payment_id AND f.method=r.method AND f.reference=r.reference
    AND f.amount=r.amount AND f.currency=r.currency
    AND (r.provider_refund_id IS NULL OR r.provider_refund_id=f.provider_id)
  LEFT JOIN ecommerce_fintoc_refund_reads e ON e.connection_id=f.connection_id AND e.operation_id=f.operation_id
    AND e.generation=f.generation AND e.finished_at IS NOT NULL AND e.result=f.state
    AND e.observed_provider_id=f.provider_id`;
const observation = `r.status,r.amount::text,f.state AS remote,coalesce(r.provider_refund_id,f.provider_id) AS "providerId",
  e.observed_amount::text AS "observedAmount"`;

async function claim(tx: EntityManager, orderId?: string) {
  const [job] = await tx.query<Candidate[]>(`
    SELECT r.id,r.business_id AS "businessId",r.store_id AS "storeId",r.order_id AS "orderId",
      r.attempt_id AS "attemptId",r.connection_id AS "connectionId",r.credential_generation AS "credentialGeneration",
      a.session_reference AS "sessionReference",a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",
      a.reservation_expires_at AS "reservationExpiresAt",o.total_minor::text AS "amountMinor",o.currency,
      CASE WHEN a.policy->>'presentation'='hosted' THEN o.canonical_host END AS "returnHost",
      c.session_digest AS digest,c.sealed_session AS sealed,r.payment_id AS "paymentId",r.method AS "paymentType",
      r.reference,j.recovery,j.generation+1 AS generation,${observation}
    FROM ecommerce_refund_jobs j JOIN ecommerce_refunds r ON r.id=j.refund_id
    JOIN ecommerce_payment_attempts a ON a.id=r.attempt_id
    JOIN ecommerce_orders o ON o.id=r.order_id
    JOIN ecommerce_fintoc_checks c ON c.attempt_id=a.id
    JOIN ecommerce_fintoc_captures p ON p.attempt_id=a.id AND p.payment_id=r.payment_id AND p.payment_type=r.method
      AND p.amount_minor=o.total_minor AND p.currency=o.currency
    ${receipt}
    WHERE j.next_observation_at<=statement_timestamp()
      AND (j.lease_until IS NULL OR j.lease_until<=statement_timestamp())
      AND r.status IN ('requested','submitting','pending','uncertain') AND r.environment='lab' AND a.mode='synthetic'
      AND ($1::uuid IS NULL OR r.order_id=$1)
    ORDER BY j.next_observation_at,j.refund_id LIMIT 1 FOR UPDATE OF r,j SKIP LOCKED`, [orderId ?? null]);
  if (!job) return null;
  await tx.query(`UPDATE ecommerce_refund_jobs SET generation=$2,lease_until=clock_timestamp()+interval '45 seconds',
    recovery=false WHERE refund_id=$1`, [job.id, job.generation]);
  if (job.status === 'requested')
    await tx.query("UPDATE ecommerce_refunds SET status='submitting',updated_at=clock_timestamp() WHERE id=$1", [job.id]);
  return job;
}

async function finish(tx: EntityManager, job: Candidate, blocked: string | null) {
  await tx.query("SET LOCAL lock_timeout='3s'");
  const scope = { businessId: job.businessId, storeId: job.storeId };
  await lockOrderScope(tx, scope, job.orderId);
  const [read] = await tx.query<(Observation & { status: ActiveStatus })[]>(`
    SELECT ${observation} FROM ecommerce_refunds r JOIN ecommerce_refund_jobs j ON j.refund_id=r.id
    ${receipt}
    WHERE r.id=$1 AND j.generation=$2 AND j.lease_until>clock_timestamp()
      AND r.status IN ('submitting','pending','uncertain') FOR UPDATE OF r,j`, [job.id, job.generation]);
  if (!read) return 'deferred' as const;
  const { status, incident } = refundOutcome(read, blocked);
  // Bounded GET polling. A missing receipt gets one journal check, then
  // requires explicit reconciliation. Discrepancies go straight to review.
  const retry = job.generation < 12 && !blocked && (status === 'pending' ||
    (status === 'uncertain' && incident !== 'AMOUNT_MISMATCH' && (read.providerId || job.status !== 'uncertain')));
  const delay = retry ? Math.min(3600, 30 * 2 ** (job.generation - 1)) : null;
  await tx.query(`UPDATE ecommerce_refund_jobs SET lease_until=NULL,
    next_observation_at=clock_timestamp()+$2::int*interval '1 second' WHERE refund_id=$1`, [job.id, delay]);
  await tx.query(`UPDATE ecommerce_refunds SET status=$2,incident=$3,provider_refund_id=coalesce(provider_refund_id,$4),
    observed_amount=coalesce($5,observed_amount),updated_at=clock_timestamp(),
    version=version+CASE WHEN status<>$2 THEN 1 ELSE 0 END WHERE id=$1`,
  [job.id, status, incident, read.providerId, read.observedAmount]);
  if (read.status !== status) {
    if (status === 'confirmed') {
      await tx.query(`INSERT INTO ecommerce_refund_ledger(refund_id,business_id,store_id,order_id,amount,currency)
        SELECT id,business_id,store_id,order_id,amount,currency FROM ecommerce_refunds WHERE id=$1`, [job.id]);
      await tx.query('INSERT INTO ecommerce_refund_fiscal_jobs(refund_id) VALUES($1)', [job.id]);
    }
    await recordAftercare(tx, scope, job.orderId, `refund_${status}`, { refundId: job.id });
  }
  return status;
}

@Injectable()
export class RefundWorker {
  constructor(private readonly source: DataSource, private readonly pilot: AttemptPilot,
    private readonly refunds: FintocRefunds) {}

  async runOne(orderId?: string) {
    const job = await this.source.transaction(tx => claim(tx, orderId));
    if (!job) return null;
    const blocked = await this.execute(job);
    return this.source.transaction('READ COMMITTED', tx => finish(tx, job, blocked));
  }

  private async execute(job: Candidate) {
    const action = refundAction(job);
    if (!action) return null;
    const { businessId, storeId, attemptId, connectionId, credentialGeneration, sessionReference,
      createdAt, launchDeadline, reservationExpiresAt, amountMinor, currency, returnHost, paymentId, paymentType } = job;
    const c = this.pilot.connection({ businessId, storeId, host: returnHost ?? undefined });
    if (!validConnection(c) || c.provider !== 'fintoc' || c.connectionId !== connectionId ||
        c.credentialGeneration !== credentialGeneration) return 'INVALID_CONNECTION';
    let sessionId: string;
    try {
      sessionId = openFintocSession(c, attemptId, job.sealed);
    } catch {
      return 'INVALID_SESSION';
    }
    if (ecommerceDigest(sessionId) !== job.digest) return 'INVALID_SESSION';
    const command: RefundCommand = {
      intent: { businessId, storeId, attemptId, connectionId, credentialGeneration, sessionReference,
        createdAt, launchDeadline, reservationExpiresAt, amountMinor, currency, returnHost },
      sessionId, operationId: job.id, paymentId, paymentType, amount: Number(job.amount),
    };
    if (refundBody(command).metadata.reference !== job.reference) return 'INVALID_REFERENCE';
    const result = await this.refunds.refund(command, action);
    return result.state === 'blocked' ? 'BLOCKED_' + result.reason.toUpperCase() : null;
  }
}
