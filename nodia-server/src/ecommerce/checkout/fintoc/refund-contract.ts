import { isUUID } from 'class-validator';
import { ecommerceDigest } from '../../ecommerce-command.js';
import { type CheckoutIntent, type PaymentLink, sessionId, validIntent } from './session-contract.js';

export type RefundCommand = PaymentLink & {
  intent: CheckoutIntent;
  sessionId: string;
  operationId: string;
  amount: number;
};
export type RefundState = 'pending' | 'succeeded' | 'failed' | 'canceled';
export type RefundResult = { state: RefundState; refundId: string } | { state: 'uncertain' }
  | { state: 'uncertain'; observedAmount: number; observedProviderId: string }
  | { state: 'blocked'; reason: 'invalid' | 'connection' | 'payment' | 'conflict' | 'limit' | 'busy' | 'recovery' };

export function validRefund(command: RefundCommand) {
  return !!command && validIntent(command.intent) && sessionId(command.sessionId)
    && typeof command.paymentId === 'string' && /^pi_[A-Za-z0-9_-]{1,128}$/.test(command.paymentId)
    && (command.paymentType === 'card' || command.paymentType === 'bank_transfer')
    && typeof command.operationId === 'string' && isUUID(command.operationId, '4')
    && command.operationId === command.operationId.toLowerCase()
    && Number.isSafeInteger(command.amount) && command.amount > 0;
}

export function refundBody(command: Omit<RefundCommand, 'sessionId'>) {
  const { attemptId, connectionId, credentialGeneration } = command.intent;
  const reference = ecommerceDigest({ attemptId, connectionId, credentialGeneration,
    operation: 'fintoc_refund', operationId: command.operationId, paymentId: command.paymentId,
    method: command.paymentType, amount: command.amount, mode: 'test' });
  return { resource_type: 'payment_intent', resource_id: command.paymentId, amount: command.amount, metadata: { reference } };
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function parseRefund(data: unknown, request: ReturnType<typeof refundBody>, expected?: string): RefundResult {
  const unknown = { state: 'uncertain' } as const;
  if (!object(data) || data.object !== 'refund' || data.mode !== 'test' || data.currency !== 'CLP'
      || data.resource_type !== request.resource_type
      || data.resource_id !== request.resource_id || typeof data.id !== 'string' || !/^ref_[A-Za-z0-9_-]{1,128}$/.test(data.id)
      || (expected !== undefined && data.id !== expected)
      || !object(data.metadata) || data.metadata.reference !== request.metadata.reference) return unknown;
  if (typeof data.amount !== 'number' || !Number.isSafeInteger(data.amount) || data.amount < 0) return unknown;
  if (data.amount !== request.amount)
    return { state: 'uncertain', observedAmount: data.amount, observedProviderId: data.id };
  if (data.status === 'failed') {
    if (data.failure_code !== 'insufficient_funds' && data.failure_code !== 'fraud_risk') return unknown;
    return { state: 'failed', refundId: data.id };
  }
  if (data.failure_code !== null) return unknown;
  if (data.status === 'succeeded' || data.status === 'canceled') return { state: data.status, refundId: data.id };
  if (data.status === 'created' || data.status === 'pending' || data.status === 'in_progress')
    return { state: 'pending', refundId: data.id };
  return unknown;
}

// One isolated payment per lab account and method. Sales and fees are supplied by the fixture, never inferred.
export type RefundEntry = { amount: string; state: RefundState | 'submitting' | 'uncertain'; provider_id: string | null;
  reference: string };
export type RefundInputs = { openingBalance: number; addedSales: number; fee: number; refundFee: number };

export function refundProjection(gross: number, entries: RefundEntry[], inputs?: RefundInputs) {
  if (!Number.isSafeInteger(gross) || gross <= 0) return null;
  let refunded = 0;
  let pending = 0;
  let successes = 0;
  for (const entry of entries) {
    const amount = Number(entry.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    if (entry.state === 'succeeded') {
      refunded += amount;
      successes++;
    } else if (entry.state !== 'failed' && entry.state !== 'canceled') pending += amount;
    if (refunded + pending > gross) return null;
  }
  const totals = { gross, currency: 'CLP', refunded, pending, refundable: gross - refunded - pending };
  if (!inputs) return { ...totals, balance: null, fee: null, refundFees: null };
  const { openingBalance, addedSales, fee, refundFee } = inputs;
  if (fee > gross || ![openingBalance, addedSales, fee, refundFee].every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  const refundFees = successes * refundFee;
  const sales = openingBalance + addedSales + gross;
  const balance = sales - fee - refunded - refundFees;
  if (!Number.isSafeInteger(sales) || !Number.isSafeInteger(refundFees) || balance < 0) return null;
  return { ...totals, balance, fee, refundFees };
}
