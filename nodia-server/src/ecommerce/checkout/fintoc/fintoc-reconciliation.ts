import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ecommerceDigest } from '../../ecommerce-command.js';
import { AttemptPilot, openFintocSession, validConnection } from '../attempt-pilot.js';
import { FintocCheckoutSessions } from './fintoc-sessions.js';
import { decideRead, type ReadResult } from './reconciliation-policy.js';
import type { CheckoutIntent, FintocBinding, PaymentLink } from './session-contract.js';

type Candidate = CheckoutIntent & {
  sealed: Buffer; digest: string; remaining: number; generation: number; timeMs: number;
  paymentId: string | null; paymentType: PaymentLink['paymentType'] | null;
};
type History = {
  prior: string[]; events: string[]; notified: boolean; timeMs: number; review: string | null;
};

async function claim(tx: EntityManager, scope?: FintocBinding) {
  const [job] = await tx.query<Candidate[]>(`
    SELECT a.business_id AS "businessId",a.store_id AS "storeId",a.id AS "attemptId",
      a.connection_id AS "connectionId",a.credential_generation AS "credentialGeneration",
      a.session_reference AS "sessionReference",a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",
      a.reservation_expires_at AS "reservationExpiresAt",o.total_minor::text AS "amountMinor",o.currency,
      CASE WHEN a.policy->>'presentation'='hosted' THEN o.canonical_host END AS "returnHost",
      c.session_digest AS digest,c.sealed_session AS sealed,c.payment_id AS "paymentId",c.payment_type AS "paymentType",
      c.remaining,c.generation,floor(extract(epoch FROM c.deadline-clock_timestamp())*1000)::int AS "timeMs"
    FROM ecommerce_fintoc_checks c JOIN ecommerce_payment_attempts a ON a.id=c.attempt_id
    JOIN ecommerce_orders o ON o.id=a.order_id AND o.store_id=c.store_id AND o.business_id=c.business_id
    WHERE c.due_at<=statement_timestamp() AND (c.lease_until IS NULL OR c.lease_until<=statement_timestamp())
      AND c.review IS NULL AND c.environment='lab' AND a.mode='synthetic'
      AND ($1::uuid IS NULL OR (c.business_id=$1 AND c.store_id=$2 AND c.connection_id=$3
        AND c.credential_generation=$4 AND a.policy->>'presentation'='hosted'))
    ORDER BY c.due_at,c.attempt_id LIMIT 1 FOR UPDATE OF c SKIP LOCKED`,
  [scope?.businessId ?? null, scope?.storeId ?? null, scope?.connectionId ?? null, scope?.credentialGeneration ?? null]);
  if (!job) return null;
  const id = job.attemptId;
  await tx.query(`UPDATE ecommerce_fintoc_reads SET finished_at=clock_timestamp(),result='lease_expired'
    WHERE attempt_id=$1 AND generation=$2 AND finished_at IS NULL`, [id, job.generation]);
  if (job.remaining <= 0 || job.timeMs <= 0) {
    await tx.query(`UPDATE ecommerce_fintoc_checks SET review=$2,due_at=NULL,lease_until=NULL
      WHERE attempt_id=$1`, [id, job.timeMs <= 0 ? 'deadline' : 'exhausted']);
    return 'review';
  }
  await tx.query(`UPDATE ecommerce_fintoc_checks SET generation=generation+1,remaining=remaining-1,
    lease_until=clock_timestamp()+interval '15 seconds',notified=false WHERE attempt_id=$1`, [id]);
  await tx.query(`INSERT INTO ecommerce_fintoc_reads(attempt_id,generation) VALUES($1,$2)`, [id, job.generation + 1]);
  return { ...job, generation: job.generation + 1, remaining: job.remaining - 1 };
}

async function finish(tx: EntityManager, job: Candidate, read: ReadResult) {
  const id = job.attemptId;
  const [history] = await tx.query<History[]>(`
    SELECT notified,review,floor(extract(epoch FROM deadline-clock_timestamp())*1000)::int AS "timeMs",
      ARRAY(SELECT DISTINCT event_type FROM ecommerce_fintoc_signals WHERE attempt_id=$1) AS events,
      ARRAY(SELECT DISTINCT payment_status FROM ecommerce_fintoc_reads WHERE attempt_id=$1
        AND payment_status IN ('succeeded','rejected','failed','expired')) AS prior
    FROM ecommerce_fintoc_checks WHERE attempt_id=$1 AND generation=$2 AND lease_until>clock_timestamp()
    FOR UPDATE`, [id, job.generation]);
  if (!history) return 'superseded';
  const observed = read.kind === 'observed' ? read : null;
  const payment = observed && observed.payment !== 'unobserved' ? observed : null;
  const decision = decideRead(read, { ...history, generation: job.generation, remaining: job.remaining });
  const review = history.review ?? decision.review ?? null;
  await tx.query(`UPDATE ecommerce_fintoc_reads SET finished_at=clock_timestamp(),result=$3,
    session_status=$4,payment_status=$5 WHERE attempt_id=$1 AND generation=$2`,
  [id, job.generation, read.kind === 'observed' ? read.payment : read.reason, observed?.status, payment?.paymentStatus]);
  await tx.query(`UPDATE ecommerce_fintoc_checks SET lease_until=NULL,review=$2,
      due_at=clock_timestamp()+$3::int*interval '1 millisecond',
      retry_after=clock_timestamp()+$4::int*interval '1 millisecond',
      payment_id=coalesce(payment_id,$5),payment_type=coalesce(payment_type,$6)
    WHERE attempt_id=$1`, [id, review, review ? null : decision.delayMs, decision.cooldownMs,
    payment?.paymentId, payment?.paymentType]);
  return review ? 'review' : decision.delayMs === undefined ? 'observed' : 'scheduled';
}

// No automatic worker or commercial side effects. Each lease covers one bounded, read-only observation.
@Injectable()
export class FintocReconciliation {
  constructor(private readonly source: DataSource, private readonly pilot: AttemptPilot,
    private readonly sessions: FintocCheckoutSessions) {}

  async runOne(scope?: FintocBinding) {
    const job = await this.source.transaction(tx => claim(tx, scope));
    if (!job) return 'idle';
    if (job === 'review') return job;
    const read = await this.observe(job);
    return this.source.transaction(tx => finish(tx, job, read));
  }

  private async observe(job: Candidate): Promise<ReadResult> {
    const c = this.pilot.connection({ ...job, host: job.returnHost ?? undefined });
    if (!c || !validConnection(c) || c.connectionId !== job.connectionId
        || c.credentialGeneration !== job.credentialGeneration) return { kind: 'blocked', reason: 'connection' };
    let id: string;
    try {
      id = openFintocSession(c, job.attemptId, job.sealed);
    } catch {
      return { kind: 'blocked', reason: 'session' };
    }
    if (ecommerceDigest(id) !== job.digest) return { kind: 'blocked', reason: 'session' };
    const pin = job.paymentId && job.paymentType
      ? { paymentId: job.paymentId, paymentType: job.paymentType } : undefined;
    return this.sessions.observePayment(job, id, pin, AbortSignal.timeout(Math.min(10_000, job.timeMs)));
  }
}
