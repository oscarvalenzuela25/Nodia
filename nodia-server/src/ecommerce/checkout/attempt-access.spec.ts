import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { accessHash, observationCookie, observationHash } from './attempt-access.js';
import {
  navigationCsrf, projectAttempt, syntheticForm, type AttemptFacts,
} from './attempt-access-policy.js';

const secret = () => randomBytes(32).toString('hex');

describe('order observation', () => {
  it('does not choose between duplicate cookies or accept the cart cookie', () => {
    const token = secret();
    const pair = observationCookie + '=' + token;
    expect(observationHash('__Host-nodia-cart=' + secret() + '; ' + pair)).toBe(accessHash(token));
    for (const invalid of [undefined, '__Host-nodia-cart=' + token, pair + '; ' + pair, pair + '0', 'x' + pair])
      expect(observationHash(invalid)).toBeNull();
  });

  const ready: AttemptFacts = {
    attemptId: randomUUID(), orderId: randomUUID(), status: 'ready', orderStatus: 'pending_payment',
    reservation: 'held', reservationExpiresAt: new Date(), original: true,
    issued: false, conflict: false, activeAttempt: true, launchWindow: true, nextCheck: 10,
  };

  it('only projects a launch path to the original guest with all first-delivery conditions', () => {
    expect(projectAttempt(ready, true, true).continueUrl)
      .toBe('/api/v1/ecommerce/storefront/checkout/attempts/' + ready.attemptId + '/launch');
    const observer = { ...ready, original: false, sealed: secret(), destination: 'private' };
    expect(projectAttempt(observer, true, true)).toEqual({
      attemptId: ready.attemptId, orderId: ready.orderId, status: 'payment_ready',
      reservationExpiresAt: ready.reservationExpiresAt.toISOString(),
    });
    for (const change of [
      { activeAttempt: false }, { launchWindow: false }, { issued: true }, { conflict: true },
      { reservation: 'released' }, { orderStatus: 'cancelled' },
    ] as const) {
      expect(projectAttempt({ ...ready, ...change }, true, true)).not.toHaveProperty('continueUrl');
    }
    expect(projectAttempt(ready, false, true)).not.toHaveProperty('continueUrl');
    expect(projectAttempt(ready, true, false).status).toBe('attention_required');
  });

  it('does not infer remote expiry or payment failure from releasing stock', () => {
    const launched = { ...ready, status: 'launched', issued: true, reservation: 'expired' } as const;
    expect(projectAttempt(launched, false, true)).toMatchObject({ status: 'verifying_payment', nextCheckAfterSeconds: 10 });
    expect(projectAttempt({ ...launched, status: 'uncertain' }, true, false).status).toBe('attention_required');
    expect(projectAttempt({ ...launched, nextCheck: null }, true, true).status).toBe('attention_required');
    const closed = { ...launched, orderStatus: 'cancelled' } as const;
    expect(projectAttempt({ ...closed, status: 'expired' }, false, false).status).toBe('expired');
    expect(projectAttempt({ ...closed, status: 'failed' }, false, false).status).toBe('payment_failed');
  });

  it('allows observation but no new launch while cancelling a payment', () => {
    const cancelling = { ...ready, orderStatus: 'cancellation_pending' } as const;
    expect(projectAttempt(cancelling, true, true)).not.toHaveProperty('continueUrl');
    const deferred = { ...cancelling, status: 'uncertain' } as const;
    expect(projectAttempt(deferred, true, true)).toMatchObject({
      status: 'verifying_payment', nextCheckAfterSeconds: 10,
    });
    expect(projectAttempt({ ...deferred, conflict: true }, true, true).status).toBe('attention_required');
  });

  it('requires converted stock and a confirmed order even when payment succeeded', () => {
    const paid = { ...ready, status: 'confirmed', orderStatus: 'confirmed', reservation: 'converted' } as const;
    expect(projectAttempt(paid, false, false).status).toBe('confirmed');
    expect(projectAttempt({ ...paid, orderStatus: 'closed' }, false, false).status).toBe('confirmed');
    for (const change of [{ orderStatus: 'pending_payment' }, { reservation: 'held' }, { conflict: true }] as const)
      expect(projectAttempt({ ...paid, ...change }, true, true).status).toBe('attention_required');
  });
});

describe('synthetic payment launch', () => {
  it('rejects contradictory CSRF sources, prefetches, frames and non-navigation requests', () => {
    const form = { form: true, csrfToken: secret() };
    expect(navigationCsrf(form)).toBe(form.csrfToken);
    expect(() => navigationCsrf(form, secret())).toThrow();
    for (const change of [
      { form: false }, { mode: 'cors' }, { site: 'cross-site' }, { user: '?0' }, { destination: 'iframe' },
    ]) expect(() => navigationCsrf({ ...form, ...change })).toThrow();
  });

  it('limits the POST to the synthetic integration with a fresh script nonce', () => {
    const token = secret();
    const { csp, html } = syntheticForm(token);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('form-action https://payments.invalid/launch;');
    const nonce = /<script nonce="([^"]+)">/.exec(html)?.[1];
    expect(nonce).toBeTruthy();
    expect(csp).toContain(`script-src 'nonce-${nonce}'`);
    expect(syntheticForm(token).csp).not.toBe(csp);
    expect(html).toContain('method="post" action="https://payments.invalid/launch"');
    expect(html).toContain('name="token_ws" value="' + token + '"');
    expect(() => syntheticForm('"><script>')).toThrow();
  });
});
