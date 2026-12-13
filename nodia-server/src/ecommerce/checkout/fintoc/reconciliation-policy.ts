import type { Blocked, Observation, Uncertain } from './session-contract.js';

export type ReadResult = Observation | Uncertain | Blocked;
type History = { generation: number; events: string[]; prior: string[]; notified: boolean; remaining: number; timeMs: number };
type Decision = { review?: string; delayMs?: number; cooldownMs?: number };

function conflicts(read: Observation, history: History) {
  const events = history.events;
  if (events.some(type => type.startsWith('checkout_session.') && type !== 'checkout_session.' + read.status))
    return true;
  const prior = history.prior;
  if (read.payment === 'unobserved') return prior.length > 0;
  const terminal = events.filter(type => type.startsWith('payment_intent.') && type !== 'payment_intent.pending');
  return prior.some(status => status !== read.paymentStatus)
    || new Set(terminal).size > 1
    || (read.payment !== 'pending' && terminal.some(type => type !== 'payment_intent.' + read.paymentStatus));
}

// A terminal observation stops this lab's polling. It does not settle the order.
export function decideRead(read: ReadResult, history: History, jitter = Math.random()): Decision {
  if (history.timeMs <= 0) return { review: 'deadline' };
  let cooldownMs = 0;
  if (read.kind === 'blocked') return { review: read.reason };
  if (read.kind === 'observed') {
    if (conflicts(read, history)) return { review: 'contradiction' };
    if (!history.notified && read.payment !== 'pending'
        && (read.payment !== 'unobserved' || read.status === 'expired')) return {};
  } else {
    if (read.reason === 'invalid_response' || read.reason === 'session_changed'
        || (read.reason === 'http' && (read.httpStatus ?? 0) < 500)) return { review: read.reason };
    cooldownMs = (read.retryAfterSeconds ?? 0) * 1000;
  }
  if (history.remaining <= 0) return { review: 'exhausted' };
  const backoff = Math.ceil(1000 * 2 ** Math.min(8, Math.max(0, history.generation - 1)) * (1 + jitter));
  const delayMs = Math.max(cooldownMs, history.notified ? 0 : backoff);
  if (delayMs >= history.timeMs) return { review: 'deadline' };
  return { delayMs, cooldownMs };
}
