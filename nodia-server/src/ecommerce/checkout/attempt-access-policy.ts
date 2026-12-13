import { randomBytes } from 'node:crypto';
import type { AttemptObservationDto } from '../dto/attempt-access.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { syntheticDestination as destination } from './attempt-pilot.js';

export interface AttemptFacts {
  attemptId: string;
  orderId: string;
  status: 'queued' | 'ready' | 'launched' | 'uncertain' | 'confirmed' | 'failed' | 'expired' | 'attention_required';
  orderStatus: 'pending_payment' | 'confirmed' | 'closed' | 'cancellation_pending' | 'cancelled' | 'attention_required';
  reservation: 'held' | 'released' | 'expired' | 'converted';
  reservationExpiresAt: Date;
  original: boolean;
  issued: boolean;
  conflict: boolean;
  activeAttempt: boolean;
  launchWindow: boolean;
  nextCheck: number | null;
}

export const observationPath = (attemptId: string) => '/api/v1/ecommerce/storefront/checkout/attempts/' + attemptId;

function status(facts: AttemptFacts, enabled: boolean, recoverable: boolean): AttemptObservationDto['status'] {
  if (facts.conflict || facts.orderStatus === 'attention_required') return 'attention_required';
  if (facts.status === 'confirmed' && (facts.orderStatus === 'confirmed' || facts.orderStatus === 'closed')
      && facts.reservation === 'converted')
    return 'confirmed';
  if (facts.orderStatus === 'cancelled' && (facts.reservation === 'released' || facts.reservation === 'expired')) {
    if (facts.status === 'failed') return 'payment_failed';
    if (facts.status === 'expired') return 'expired';
  }
  if (facts.orderStatus === 'cancellation_pending' && facts.status === 'uncertain' &&
      recoverable && facts.nextCheck !== null) return 'verifying_payment';
  if (facts.orderStatus !== 'pending_payment') return 'attention_required';
  const open = facts.activeAttempt && !facts.issued && facts.reservation === 'held' && facts.launchWindow;
  if (facts.status === 'queued' && open) return 'preparing_payment';
  if (facts.status === 'ready' && open && enabled && recoverable) return 'payment_ready';
  if ((facts.status === 'ready' || facts.status === 'launched' || facts.status === 'uncertain') &&
      recoverable && facts.nextCheck !== null) return 'verifying_payment';
  return 'attention_required';
}

export function projectAttempt(facts: AttemptFacts, enabled: boolean, recoverable: boolean): AttemptObservationDto {
  const state = status(facts, enabled, recoverable);
  return {
    attemptId: facts.attemptId, orderId: facts.orderId, status: state,
    reservationExpiresAt: facts.reservationExpiresAt.toISOString(),
    ...(state === 'payment_ready' && facts.original && { continueUrl: observationPath(facts.attemptId) + '/launch' }),
    ...(state === 'verifying_payment' && facts.nextCheck !== null && { nextCheckAfterSeconds: facts.nextCheck }),
  };
}

export interface Navigation {
  form: boolean;
  csrfToken?: string;
  mode?: string;
  destination?: string;
  site?: string;
  user?: string;
}

export function navigationCsrf(input: Navigation, header?: string) {
  if (!input.form || (input.mode !== undefined && input.mode !== 'navigate') ||
      (input.destination !== undefined && input.destination !== 'document') ||
      (input.site !== undefined && input.site !== 'same-origin') ||
      (input.user !== undefined && input.user !== '?1'))
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  if (header !== undefined && input.csrfToken !== undefined && header !== input.csrfToken)
    throw ecommerceError(403, 'CSRF_INVALID', 'guest_denied');
  return header ?? input.csrfToken;
}

export function syntheticForm(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw ecommerceError(409, 'LAUNCH_UNAVAILABLE', 'launch_unavailable');
  const nonce = randomBytes(18).toString('base64');
  return {
    csp: `default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action ${destination}; script-src 'nonce-${nonce}'`,
    html: '<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer">' +
      `<form method="post" action="${destination}"><input type="hidden" name="token_ws" value="${token}">` +
      '<noscript><input type="submit"></noscript></form>' +
      `<script nonce="${nonce}">document.forms[0].submit()</script>`,
  };
}
