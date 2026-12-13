import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { FintocCheckoutSessions, FintocHttp, FintocTestConnections, readJson } from './fintoc-sessions.js';
import { fintocVersion, matchesAccount } from './session-contract.js';
import {
  parseRefund, refundBody, validRefund, type RefundCommand, type RefundEntry, type RefundResult,
} from './refund-contract.js';

type Action = 'submit' | 'observe' | 'recover';
type Claim = { generation: number; providerId?: string };
type Current = RefundEntry & { generation: number; busy: boolean; stale: boolean };
const endpoint = 'https://api.fintoc.com/v1/refunds';

async function claim(tx: EntityManager, command: RefundCommand, action: Action): Promise<Claim | RefundResult> {
  await tx.query("SET LOCAL lock_timeout='3s'");
  const { intent, paymentId, paymentType, operationId, amount } = command;
  const { connectionId, attemptId } = intent;
  const { reference } = refundBody(command).metadata;
  const keys = [connectionId, operationId];
  // Serialize the refundable principal, including uncertain and in-flight effects.
  const [scope] = await tx.query<{ id: string }[]>(`
    SELECT a.id FROM ecommerce_payment_attempts a JOIN ecommerce_orders o ON o.id=a.order_id
    WHERE a.id=$1 AND a.business_id=$2 AND a.store_id=$3 AND a.connection_id=$4 AND a.credential_generation=$5
      AND a.session_reference=$6 AND o.total_minor=$7 AND o.currency='CLP' AND a.environment='lab' AND a.mode='synthetic'
      AND ($8 OR (NOT a.conflict AND NOT EXISTS (
        SELECT 1 FROM ecommerce_fintoc_checks c WHERE c.attempt_id=a.id
          AND (c.review IS NOT NULL OR c.payment_id IS DISTINCT FROM $9 OR c.payment_type IS DISTINCT FROM $10)
      )) OR (a.conflict AND o.status IN ('cancellation_pending','cancelled') AND EXISTS (
        SELECT 1 FROM ecommerce_refunds r
        JOIN ecommerce_fintoc_dispatches d ON d.attempt_id=r.attempt_id
        JOIN ecommerce_fintoc_captures p ON p.attempt_id=d.attempt_id AND p.generation=d.applied_generation
        JOIN ecommerce_fintoc_checks c ON c.attempt_id=d.attempt_id AND c.review=d.incident
        WHERE r.id=$11 AND r.attempt_id=a.id AND r.reference=$12 AND r.status IN ('submitting','uncertain')
          AND d.status='review' AND d.incident='PAID_AFTER_CANCELLATION'
          AND p.amount_minor=o.total_minor AND p.currency=o.currency
          AND p.payment_id=$9 AND p.payment_type=$10 AND c.payment_id=$9 AND c.payment_type=$10
          AND r.payment_id=$9 AND r.method=$10
      )))
    FOR UPDATE OF a`, [attemptId, intent.businessId, intent.storeId, connectionId, intent.credentialGeneration,
    intent.sessionReference, intent.amountMinor, action === 'observe', paymentId, paymentType, operationId, reference]);
  if (!scope) return { state: 'blocked', reason: 'payment' };
  const [current] = await tx.query<Current[]>(`
    SELECT reference,state,provider_id,generation,lease_until>clock_timestamp() AS busy,
      created_at<=clock_timestamp()-interval '23 hours' AS stale
    FROM ecommerce_fintoc_refunds WHERE connection_id=$1 AND operation_id=$2 FOR UPDATE`, keys);
  const generation = (current?.generation ?? 0) + 1;
  if (current) {
    if (current.reference !== reference) return { state: 'blocked', reason: 'conflict' };
    if (current.provider_id && (current.state === 'succeeded' || current.state === 'failed'
        || current.state === 'canceled' || (action === 'submit' && current.state === 'pending')))
      return { state: current.state, refundId: current.provider_id };
    if (current.busy) return { state: 'blocked', reason: 'busy' };
    if (!current.provider_id && (action !== 'recover' || current.stale)) return { state: 'blocked', reason: 'recovery' };
    await tx.query(`UPDATE ecommerce_fintoc_refund_reads SET finished_at=clock_timestamp(),result='interrupted'
      WHERE connection_id=$1 AND operation_id=$2 AND finished_at IS NULL`, keys);
    await tx.query(`UPDATE ecommerce_fintoc_refunds SET generation=generation+1,lease_until=clock_timestamp()+interval '20 seconds'
      WHERE connection_id=$1 AND operation_id=$2`, keys);
  } else {
    if (action !== 'submit') return { state: 'blocked', reason: 'invalid' };
    const [total] = await tx.query<{ available: boolean; changed: boolean }[]>(`
      SELECT coalesce(sum(amount) FILTER (WHERE state NOT IN ('failed','canceled')),0)+$2::bigint <= $3::bigint AS available,
        bool_or(payment_id<>$4 OR method<>$5) AS changed FROM ecommerce_fintoc_refunds WHERE attempt_id=$1`,
    [attemptId, amount, intent.amountMinor, paymentId, paymentType]);
    if (total.changed) return { state: 'blocked', reason: 'payment' };
    if (!total.available) return { state: 'blocked', reason: 'limit' };
    const inserted = await tx.query<{ operation_id: string }[]>(`
      INSERT INTO ecommerce_fintoc_refunds(connection_id,operation_id,business_id,store_id,attempt_id,
        credential_generation,reference,payment_id,method,amount,state,lease_until)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'submitting',clock_timestamp()+interval '20 seconds')
      ON CONFLICT DO NOTHING RETURNING operation_id`, [...keys, intent.businessId, intent.storeId, attemptId,
      intent.credentialGeneration, reference, paymentId, paymentType, amount]);
    if (!inserted.length) return { state: 'blocked', reason: 'conflict' };
  }
  await tx.query(`INSERT INTO ecommerce_fintoc_refund_reads(connection_id,operation_id,generation,operation)
    VALUES($1,$2,$3,$4)`, [...keys, generation, current?.provider_id ? 'observe' : 'submit']);
  return { generation, providerId: current?.provider_id ?? undefined };
}

// Never let the same external refund settle two local operations, even across different attempts.
async function bindRefund(tx: EntityManager, command: RefundCommand, generation: number, id: string) {
  const keys = [command.intent.connectionId, command.operationId, generation, id];
  await tx.query("SET LOCAL lock_timeout='3s'");
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [keys[0] + ':' + id]);
  const rows = await tx.query<{ operation_id: string }[]>(`
    WITH bound AS (UPDATE ecommerce_fintoc_refunds SET provider_id=$4
      WHERE connection_id=$1 AND operation_id=$2 AND generation=$3 AND lease_until>clock_timestamp()
        AND provider_id IS NULL AND NOT EXISTS (
          SELECT FROM ecommerce_fintoc_refunds WHERE connection_id=$1 AND environment='lab' AND provider_id=$4)
      RETURNING operation_id)
    SELECT operation_id FROM bound`, keys);
  return rows.length === 1;
}

@Injectable()
export class FintocRefunds {
  constructor(private readonly source: DataSource, private readonly connections: FintocTestConnections,
    private readonly sessions: FintocCheckoutSessions, private readonly http: FintocHttp) {}

  async refund(command: RefundCommand, action: Action = 'submit'): Promise<RefundResult> {
    if (!validRefund(command)) return { state: 'blocked', reason: 'invalid' };
    const { intent, sessionId, paymentId, paymentType, operationId } = command;
    if (action !== 'observe') {
      const observed = await this.sessions.observePayment(intent, sessionId, { paymentId, paymentType }, AbortSignal.timeout(10000));
      if (observed.kind !== 'observed' || observed.payment !== 'succeeded')
        return { state: 'blocked', reason: 'payment' };
    }
    const connection = this.connections.find(intent);
    if (!matchesAccount(connection, intent)) return { state: 'blocked', reason: 'connection' };
    const lease = await this.source.transaction('READ COMMITTED', tx => claim(tx, command, action));
    if ('state' in lease) return lease;
    const body = refundBody(command);
    let result: RefundResult;
    if (lease.providerId) {
      result = await this.request(connection.secret, body, lease.providerId);
    } else {
      const response = await this.request(connection.secret, body);
      const id = 'refundId' in response ? response.refundId
        : 'observedProviderId' in response ? response.observedProviderId : null;
      // Persist the identity before GET. A crash here only needs a read on recovery.
      if (!id || !(await this.source.transaction('READ COMMITTED', tx => bindRefund(tx, command, lease.generation, id)))) {
        result = { state: 'uncertain' };
      } else {
        // An idempotent creation can replay an old receipt. Only a current GET establishes the state.
        result = response.state === 'uncertain' ? response : await this.request(connection.secret, body, id);
      }
    }
    return this.source.transaction(async tx => {
      const args = [intent.connectionId, operationId, lease.generation, result.state];
      const updated = await tx.query<{ operation_id: string }[]>(`
        WITH done AS (UPDATE ecommerce_fintoc_refunds SET state=$4,lease_until=NULL
          WHERE connection_id=$1 AND operation_id=$2 AND generation=$3 AND lease_until>clock_timestamp()
          RETURNING operation_id) SELECT operation_id FROM done`, args);
      if (!updated.length) return { state: 'uncertain' } as const;
      const evidence = 'refundId' in result ? [command.amount, result.refundId]
        : 'observedAmount' in result ? [result.observedAmount, result.observedProviderId] : [null, null];
      await tx.query(`UPDATE ecommerce_fintoc_refund_reads SET finished_at=clock_timestamp(),result=$4,
          observed_amount=$5,observed_provider_id=$6 WHERE connection_id=$1 AND operation_id=$2 AND generation=$3`,
      [...args, ...evidence]);
      return result;
    });
  }

  private async request(secret: string, body: ReturnType<typeof refundBody>, id?: string): Promise<RefundResult> {
    try {
      const response = await this.http.send(id ? endpoint + '/' + id : endpoint, {
        method: id ? 'GET' : 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
        headers: { Authorization: secret, 'Fintoc-Version': fintocVersion, Accept: 'application/json',
          ...(!id && { 'Content-Type': 'application/json', 'Idempotency-Key': body.metadata.reference }) },
        ...(!id && { body: JSON.stringify(body) }),
      });
      if (response.status !== (id ? 200 : 201)) {
        await response.body?.cancel();
        return { state: 'uncertain' };
      }
      return parseRefund(await readJson(response), body, id);
    } catch {
      return { state: 'uncertain' };
    }
  }
}
