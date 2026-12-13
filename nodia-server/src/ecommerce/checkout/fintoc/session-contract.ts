import { isUUID } from 'class-validator';
import { ecommerceDigest } from '../../ecommerce-command.js';

export const fintocVersion = '2026-02-01';
export type FintocBinding = {
  businessId: string;
  storeId: string;
  connectionId: string;
  credentialGeneration: number;
};

export type FintocTestConnection = FintocBinding & { mode: 'test'; secret: string };
export type CheckoutIntent = FintocBinding & {
  attemptId: string;
  sessionReference: string;
  amountMinor: string;
  currency: 'CLP';
  createdAt: Date;
  launchDeadline: Date;
  reservationExpiresAt: Date;
};

export type PaymentLink = { paymentId: string; paymentType: 'card' | 'bank_transfer' };
type PaymentSnapshot = PaymentLink & {
  paymentStatus: 'created' | 'in_progress' | 'requires_action' | 'pending' | 'succeeded' | 'failed' | 'rejected' | 'expired';
  payment: 'pending' | 'succeeded' | 'failed' | 'rejected' | 'expired' | 'abandoned';
};
export type Observation = {
  kind: 'observed';
  sessionId: string;
  status: 'created' | 'in_progress' | 'finished' | 'expired';
} & ({ payment: 'unobserved' } | PaymentSnapshot);
export type Uncertain = { kind: 'uncertain'; reason: 'transport' | 'invalid_response' | 'session_changed' | 'unresolved' | 'http' | 'rate_limit';
  httpStatus?: number; retryAfterSeconds?: number };
export type Blocked = { kind: 'blocked'; reason: 'connection' | 'intent' | 'window' | 'session' };
export type Prepared = { kind: 'prepared'; sessionId: string; redirectUrl: string; expiresAt: string };

const methods = ['bank_transfer', 'card'] as const;
const uuid = (value: unknown) => typeof value === 'string' && value === value.toLowerCase() && isUUID(value);
const date = (value: Date) => value instanceof Date && Number.isFinite(value.getTime());

export function matchesAccount(connection: FintocTestConnection | null, intent: CheckoutIntent):
  connection is FintocTestConnection {
  return !!connection && connection.mode === 'test' && typeof connection.secret === 'string'
    && /^sk_test_[a-zA-Z0-9_-]+$/.test(connection.secret)
    && connection.businessId === intent.businessId && connection.storeId === intent.storeId
    && connection.connectionId === intent.connectionId && connection.credentialGeneration === intent.credentialGeneration;
}

export function validIntent(intent: CheckoutIntent) {
  return !!intent && [intent.businessId, intent.storeId, intent.connectionId, intent.attemptId, intent.sessionReference].every(uuid)
    && Number.isSafeInteger(intent.credentialGeneration) && intent.credentialGeneration > 0
    && intent.currency === 'CLP' && typeof intent.amountMinor === 'string'
    && /^[1-9]\d{0,15}$/.test(intent.amountMinor) && Number.isSafeInteger(Number(intent.amountMinor))
    && date(intent.createdAt) && date(intent.launchDeadline) && date(intent.reservationExpiresAt)
    && intent.createdAt < intent.launchDeadline && intent.launchDeadline < intent.reservationExpiresAt;
}

// Stable across worker restarts. No customer, private store IDs or order number on the wire.
export function sessionRequest(intent: CheckoutIntent) {
  const { businessId, storeId, connectionId, credentialGeneration, attemptId, sessionReference } = intent;
  const reference = ecommerceDigest({ businessId, storeId, connectionId, credentialGeneration,
    attemptId, sessionReference, provider: 'fintoc', mode: 'test' });
  // Local policy. Freeze the deadline from the original reservation, never from a retry.
  const expiry = Math.floor((intent.reservationExpiresAt.getTime() - 60_000) / 1000) * 1000;
  return {
    flow: 'payment', amount: Number(intent.amountMinor), currency: intent.currency,
    payment_method_types: methods, expires_at: new Date(expiry).toISOString(), metadata: { reference },
  };
}

export type SessionRequest = ReturnType<typeof sessionRequest>;

export function canOpen(intent: CheckoutIntent, body: SessionRequest, now: number) {
  return now >= intent.createdAt.getTime() && now < intent.launchDeadline.getTime()
    && now - intent.createdAt.getTime() < 86_400_000 && Date.parse(body.expires_at) > now + 600_000;
}

export function sessionId(value: unknown): value is string {
  return typeof value === 'string' && /^cs_[A-Za-z0-9_-]{1,128}$/.test(value);
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export const invalid = (): Uncertain => ({ kind: 'uncertain', reason: 'invalid_response' });

export function parseSession(data: unknown, request: SessionRequest, expectedId?: string): Observation | Uncertain {
  if (!object(data)) return invalid();
  const offered = data.payment_method_types;
  if (data.object !== 'checkout_session' || data.mode !== 'test' || data.flow !== 'payment'
      || !sessionId(data.id) || (expectedId !== undefined && data.id !== expectedId)
      || data.amount !== request.amount || data.currency !== request.currency
      || !object(data.metadata) || data.metadata.reference !== request.metadata.reference
      || typeof data.expires_at !== 'string' || !data.expires_at.endsWith('Z')
      || Date.parse(data.expires_at) !== Date.parse(request.expires_at)
      || !Array.isArray(offered) || offered.length !== methods.length
      || !methods.every(method => offered.includes(method))) return invalid();
  const { status, payment_resource: resource } = data;
  if (status !== 'created' && status !== 'in_progress' && status !== 'finished' && status !== 'expired') return invalid();
  const base = { kind: 'observed', sessionId: data.id, status } as const;
  if (resource === null) return status === 'finished' ? invalid() : { ...base, payment: 'unobserved' };
  if (!object(resource) || status === 'created') return invalid();
  const snapshot = parsePayment(resource.payment_intent, request);
  if ('kind' in snapshot) return snapshot;
  if (snapshot.payment === 'succeeded' && status !== 'finished') return invalid();
  return { ...base, ...snapshot };
}

export function parsePayment(data: unknown, request: SessionRequest): PaymentSnapshot | Uncertain {
  if (!object(data) || data.object !== 'payment_intent' || data.mode !== 'test'
      || data.currency !== request.currency || data.amount !== request.amount
      || typeof data.id !== 'string' || !/^pi_[A-Za-z0-9_-]{1,128}$/.test(data.id)
      || (data.payment_type !== 'bank_transfer' && data.payment_type !== 'card')) return invalid();
  const { status, error_reason: reason } = data;
  const link: PaymentLink = { paymentId: data.id, paymentType: data.payment_type };
  if (reason === 'unresolved_final_status') return { kind: 'uncertain', reason: 'unresolved' };
  if (status === 'failed' || status === 'rejected' || status === 'expired') {
    if (reason != null && (typeof reason !== 'string' || !reason.trim())) return invalid();
    if (reason === 'user_left' || reason === 'widget_closed') {
      if (link.paymentType !== 'bank_transfer' || status === 'rejected') return invalid();
      return { ...link, paymentStatus: status, payment: 'abandoned' };
    }
    return { ...link, paymentStatus: status, payment: status };
  }
  if (reason != null) return invalid();
  if (status === 'succeeded') return { ...link, paymentStatus: status, payment: status };
  if (status === 'created' || status === 'in_progress' || status === 'requires_action' || status === 'pending')
    return { ...link, paymentStatus: status, payment: 'pending' };
  return invalid();
}

export function samePayment(left: PaymentSnapshot, right: PaymentSnapshot) {
  return left.paymentId === right.paymentId && left.paymentType === right.paymentType
    && left.paymentStatus === right.paymentStatus && left.payment === right.payment;
}

export function parseCreation(data: unknown, request: SessionRequest): Prepared | Uncertain {
  const session = parseSession(data, request);
  if (session.kind !== 'observed' || session.status !== 'created' || !object(data)
      || data.redirect_url !== 'https://pay.fintoc.com/' + session.sessionId) return invalid();
  return { kind: 'prepared', sessionId: session.sessionId, redirectUrl: data.redirect_url, expiresAt: request.expires_at };
}
