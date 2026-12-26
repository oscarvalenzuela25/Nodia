import { randomBytes } from 'node:crypto';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { closeCheckoutHold } from '../inventory/inventory.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';
import { lockInventoryScope } from '../inventory/inventory-position.js';
import { AttemptPilot, paymentPolicy, sealToken, validConnection } from './attempt-pilot.js';
import { hostedLaunchBufferSeconds } from './fintoc/session-contract.js';
import { FintocDispatch } from './fintoc/fintoc-dispatch.js';
import { FintocReconciliation } from './fintoc/fintoc-reconciliation.js';
import { FintocSettlement } from './fintoc/fintoc-settlement.js';
import { FintocSandboxPilot } from './fintoc/sandbox-pilot.js';
import { CartPilot } from './cart-pilot.js';

type Target = InventoryScope & { attemptId: string; cartId: string; orderId: string };
type Lease = Target & { generation: number };
type State = {
  status: string; reservationId: string; overdue: boolean; timedOut: boolean; exhausted: boolean;
  fintoc: boolean; conflict: boolean; matchingExpiry: boolean; connectionId: string; generation: number; held: boolean; sealed: boolean;
};
type Job = { id: string; status: string; generation: number; sent: boolean; current: boolean };
const target = `a.business_id AS "businessId",a.store_id AS "storeId",a.id AS "attemptId",
  a.cart_id AS "cartId",a.order_id AS "orderId"`;

// The lease transaction ends before taking any business locks. A reclaim fences the previous worker.
// Dispatched jobs with a lost response are never issued a second generation.
async function claim(tx: EntityManager) {
  return tx.query<Lease[]>(`
    WITH candidates AS (
      SELECT id FROM ecommerce_payment_outbox
      WHERE dispatched_at IS NULL AND ((status='ready' AND available_at<=statement_timestamp())
        OR (status='leased' AND lease_until<=statement_timestamp()))
      ORDER BY available_at,id LIMIT 20 FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE ecommerce_payment_outbox j SET status='leased',generation=generation+1,
        lease_until=clock_timestamp()+interval '10 seconds'
      FROM candidates c WHERE c.id=j.id RETURNING j.id,j.generation,j.attempt_id
    ), previous AS (
      UPDATE ecommerce_payment_job_attempts t SET finished_at=clock_timestamp(),result='lease_expired'
      FROM claimed c WHERE t.outbox_id=c.id AND t.generation=c.generation-1 AND t.finished_at IS NULL
    ), recorded AS (
      INSERT INTO ecommerce_payment_job_attempts(outbox_id,generation) SELECT id,generation FROM claimed
    ) SELECT ${target},c.generation FROM claimed c JOIN ecommerce_payment_attempts a ON a.id=c.attempt_id`);
}

async function finish(tx: EntityManager, job: Job, status: 'completed' | 'cancelled' | 'uncertain' | 'ready') {
  await tx.query(`
    WITH closed AS (
      UPDATE ecommerce_payment_outbox SET status=$3,lease_until=NULL,
        dispatched_at=CASE WHEN $3='completed' THEN clock_timestamp() ELSE dispatched_at END,
        available_at=CASE WHEN $3='ready' THEN clock_timestamp()+interval '2 seconds' ELSE available_at END,
        finished_at=CASE WHEN $3='ready' THEN NULL ELSE clock_timestamp() END
      WHERE id=$1 AND generation=$2 RETURNING id
    ) UPDATE ecommerce_payment_job_attempts SET result=$3,finished_at=clock_timestamp()
      WHERE outbox_id IN (SELECT id FROM closed) AND generation=$2 AND finished_at IS NULL`,
  [job.id, job.generation, status]);
}

async function lockTarget(tx: EntityManager, item: Target) {
  await tx.query("SET LOCAL lock_timeout='3s'");
  const active = await lockInventoryScope(tx, item);
  const [cart] = await tx.query<{ active: string }[]>(`SELECT active_attempt_id AS active FROM ecommerce_carts
    WHERE business_id=$1 AND store_id=$2 AND id=$3 FOR UPDATE`, [item.businessId, item.storeId, item.cartId]);
  if (cart?.active !== item.attemptId) return;
  const [order] = await tx.query<{ status: string }[]>('SELECT status FROM ecommerce_orders WHERE id=$1 FOR UPDATE',
    [item.orderId]);
  if (!['pending_payment', 'attention_required', 'cancellation_pending'].includes(order.status)) return;
  await tx.query('SELECT id FROM ecommerce_payment_attempts WHERE id=$1 FOR UPDATE', [item.attemptId]);
  const [job] = await tx.query<Job[]>(`SELECT id,status,generation,dispatched_at IS NOT NULL AS sent,
    lease_until>clock_timestamp() AS current FROM ecommerce_payment_outbox WHERE attempt_id=$1 FOR UPDATE`,
  [item.attemptId]);
  const [a] = await tx.query<State[]>(`
    WITH t AS MATERIALIZED (SELECT clock_timestamp() AS now)
    SELECT a.status,coalesce(a.policy->>'provider'='fintoc',false) AS fintoc,a.reservation_id AS "reservationId",a.connection_id AS "connectionId",
      a.credential_generation AS generation,a.sealed_token IS NOT NULL AS sealed,
      CASE WHEN a.policy->>'presentation'='hosted' AND a.status='ready'
        THEN a.next_observation_at IS NULL OR a.next_observation_at<=t.now+make_interval(secs=>$3)
        ELSE a.launch_deadline<=t.now OR a.reservation_expires_at<t.now+make_interval(secs=>$2) END AS overdue,
      a.reservation_expires_at<=t.now OR r.expires_at<=t.now AS "timedOut",
      a.observe_until<=t.now OR a.observation_remaining=0 AS exhausted,
      r.state='held' AS held,r.expires_at=a.reservation_expires_at AS "matchingExpiry",
      a.conflict OR EXISTS(SELECT FROM ecommerce_payment_attempts other WHERE other.cart_id=a.cart_id
        AND other.id<>a.id AND (other.conflict OR other.status IN ('uncertain','attention_required','confirmed'))) AS conflict
    FROM ecommerce_payment_attempts a JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id CROSS JOIN t
    WHERE a.id=$1 AND r.state<>'converted'`, [item.attemptId, paymentPolicy.minimumHoldSeconds, hostedLaunchBufferSeconds]);
  if (!a || !job) return;
  return { a, job, active: active && order.status === 'pending_payment' };
}

@Injectable()
export class AttemptWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttemptWorker.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  constructor(private readonly db: DataSource, private readonly pilot: AttemptPilot, private readonly cart: CartPilot,
    private readonly fintoc: FintocDispatch, private readonly sandbox: FintocSandboxPilot,
    private readonly reconciliation: FintocReconciliation, private readonly settlement: FintocSettlement) {}

  onModuleInit() {
    if (!this.pilot.automatic) return;
    this.timer = setInterval(() => {
      this.running ??= this.runBatch().catch(() => {
        this.logger.warn({ event: 'ecommerce_attempt_batch_deferred' });
      }).finally(() => { this.running = undefined; });
    }, 1000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  async runBatch() {
    await this.expireBatch();
    const leases = await this.db.transaction(claim);
    for (const item of leases) await this.process(item, item.generation);
    const scope = this.sandbox.config;
    if (scope) {
      await this.reconciliation.runOne(scope);
      await this.settlement.runOne(scope);
    }
  }

  async expireBatch() {
    const items = await this.db.query<Target[]>(`
      WITH due AS (
        (SELECT id FROM ecommerce_payment_attempts
          WHERE status IN ('queued','ready') AND CASE WHEN policy->>'presentation'='hosted' AND status='ready'
            THEN next_observation_at IS NULL OR next_observation_at<=statement_timestamp()+make_interval(secs=>$1)
            ELSE launch_deadline<=statement_timestamp() END
          ORDER BY launch_deadline,id LIMIT 50)
        UNION
        (SELECT checkout_attempt_id FROM ecommerce_inventory_reservations
          WHERE state='held' AND purpose='initial' AND expires_at<=statement_timestamp()
          ORDER BY expires_at,id LIMIT 50)
        UNION
        (SELECT id FROM ecommerce_payment_attempts WHERE status IN ('launched','uncertain')
          AND observe_until<=statement_timestamp() ORDER BY observe_until,id LIMIT 50)
        UNION
        (SELECT id FROM ecommerce_payment_attempts WHERE status IN ('launched','uncertain')
          AND observation_remaining=0 ORDER BY id LIMIT 50)
        UNION
        (SELECT attempt_id FROM ecommerce_payment_outbox WHERE status='leased'
          AND lease_until<=statement_timestamp() AND dispatched_at IS NOT NULL ORDER BY lease_until,id LIMIT 50)
      )
      SELECT ${target} FROM due JOIN ecommerce_payment_attempts a ON a.id=due.id
      ORDER BY a.launch_deadline,a.id LIMIT 50`, [hostedLaunchBufferSeconds]);
    for (const item of items) await this.process(item);
  }

  private async process(item: Target, generation?: number) {
    const dispatch = await this.db.transaction('READ COMMITTED', async tx => {
      const locked = await lockTarget(tx, item);
      if (!locked) return;
      const { a, job, active } = locked;
      if (generation !== undefined && (job.status !== 'leased' || !job.current || job.generation !== generation)) return;
      const lost = job.sent && job.status === 'leased' && !job.current;
      const unsent = a.status === 'queued' && !job.sent && !a.sealed && ['ready', 'leased'].includes(job.status);
      const cancel = unsent && (a.overdue || a.timedOut) && !a.conflict;
      if (cancel || (a.timedOut && a.held)) {
        const hold = await closeCheckoutHold(tx, item, a.reservationId, 'checkout_timeout');
        if (hold.state === 'converted') return;
      }
      if (cancel) {
        await finish(tx, job, 'cancelled');
        await tx.query("UPDATE ecommerce_payment_attempts SET status='expired',version=version+1 WHERE id=$1", [item.attemptId]);
        await tx.query("UPDATE ecommerce_orders SET status='cancelled',version=version+1 WHERE id=$1", [item.orderId]);
        await tx.query(`UPDATE ecommerce_carts SET active_attempt_id=NULL,last_attempt_id=$2,version=version+1,
          status=CASE WHEN expires_at>clock_timestamp() THEN 'open' ELSE 'expired' END WHERE id=$1 AND active_attempt_id=$2`,
        [item.cartId, item.attemptId]);
        return;
      }
      if (lost || a.exhausted || a.conflict || (a.overdue && ['queued', 'ready'].includes(a.status))) {
        if (lost) await finish(tx, job, 'uncertain');
        else if (unsent) await finish(tx, job, 'cancelled');
        const status = a.exhausted || a.conflict ? 'attention_required' : 'uncertain';
        await tx.query('UPDATE ecommerce_payment_attempts SET status=$2,version=version+1 WHERE id=$1 AND status<>$2',
          [item.attemptId, status]);
        return;
      }
      if (generation === undefined || !unsent) return;
      const connection = this.pilot.connection(item);
      if (!active || !this.cart.enabled || !this.cart.termsRevisionId || !a.held || !a.matchingExpiry || !validConnection(connection)
          || connection.connectionId !== a.connectionId || connection.credentialGeneration !== a.generation)
        return finish(tx, job, 'ready');

      if (a.fintoc !== (connection.provider === 'fintoc')) return finish(tx, job, 'ready');
      if (a.fintoc) {
        const intent = await this.fintoc.prepare(tx, item.attemptId);
        if (!intent) return finish(tx, job, 'ready');
        await finish(tx, job, 'completed');
        return intent;
      }

      // Synthetic only. There is no remote side effect between generation and commit.
      const sealed = sealToken(connection, item.attemptId, randomBytes(32).toString('hex'));
      await tx.query(`UPDATE ecommerce_payment_attempts SET status='ready',version=version+1,sealed_token=$2,
        destination=$3,next_observation_at=clock_timestamp()+interval '5 seconds' WHERE id=$1`,
      [item.attemptId, sealed, connection.destination]);
      await finish(tx, job, 'completed');
    });
    if (dispatch) await this.fintoc.send(dispatch);
  }
}
