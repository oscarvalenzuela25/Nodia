import { createHmac, timingSafeEqual } from 'node:crypto';
import { isISO8601 } from 'class-validator';
import { sessionId } from './session-contract.js';

export const webhookBodyLimit = 64 * 1024;
const toleranceSeconds = 300;
const eventTypes = [
  'checkout_session.finished', 'checkout_session.expired',
  'payment_intent.succeeded', 'payment_intent.rejected', 'payment_intent.failed',
  'payment_intent.expired', 'payment_intent.pending',
] as const;

export type FintocSignal = {
  eventId: string;
  eventType: typeof eventTypes[number];
  resourceId: string;
};

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A valid event identifies a resource to re-read. The body never establishes a payment outcome.
function project(event: unknown): FintocSignal | null {
  if (!object(event) || event.object !== 'event' || event.mode !== 'test'
      || typeof event.id !== 'string' || !/^evt_[A-Za-z0-9_-]{1,128}$/.test(event.id)
      || typeof event.created_at !== 'string' || !event.created_at.endsWith('Z')
      || !isISO8601(event.created_at, { strict: true, strictSeparator: true })) return null;
  const eventType = eventTypes.find(type => type === event.type);
  const data = event.data;
  if (!eventType || !object(data) || data.mode !== 'test' || typeof data.id !== 'string') return null;
  const [resource, status] = eventType.split('.');
  if (data.object !== resource || data.status !== status) return null;
  if (resource === 'checkout_session' ? !sessionId(data.id) : !/^pi_[A-Za-z0-9_-]{1,128}$/.test(data.id)) return null;
  return { eventId: event.id, eventType, resourceId: data.id };
}

// The endpoint supplies its own secret. Verify the original bytes before parsing any fields.
export function verifyWebhook(body: Buffer, signature: string, secret: string, nowMs: number): FintocSignal | null {
  if (!Buffer.isBuffer(body) || !body.length || body.length > webhookBodyLimit
      || typeof signature !== 'string' || signature.length > 128
      || typeof secret !== 'string' || !secret.trim() || !Number.isSafeInteger(nowMs)) return null;
  const parts = signature.split(',').map(part => part.trim());
  if (parts.length !== 2) return null;
  const timestamp = parts.find(part => /^t=[1-9]\d{0,11}$/.test(part))?.slice(2);
  const digest = parts.find(part => /^v1=[a-fA-F0-9]{64}$/.test(part))?.slice(3);
  // A redelivery may have an old created_at. Freshness belongs to the signed delivery timestamp.
  if (!timestamp || !digest || Math.abs(Math.floor(nowMs / 1000) - Number(timestamp)) > toleranceSeconds) return null;
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(digest, 'hex'))) return null;
  try {
    return project(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)));
  } catch {
    return null;
  }
}
