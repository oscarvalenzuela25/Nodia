import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { FintocCheckoutSessions, FintocTestConnections } from './fintoc-sessions.js';
import { type CheckoutIntent, parseCreation, parseSession, sessionRequest } from './session-contract.js';

function setup() {
  const binding = { businessId: randomUUID(), storeId: randomUUID(), connectionId: randomUUID(), credentialGeneration: 1 };
  const now = Date.now();
  const intent: CheckoutIntent = { ...binding, attemptId: randomUUID(), sessionReference: randomUUID(),
    currency: 'CLP', amountMinor: '8150', createdAt: new Date(now), launchDeadline: new Date(now + 30_000),
    reservationExpiresAt: new Date(now + 720_000) };
  const request = sessionRequest(intent);
  const id = 'cs_local';
  const data = { ...request, id, mode: 'test', status: 'created', object: 'checkout_session',
    payment_resource: null, redirect_url: 'https://pay.fintoc.com/' + id, session_token: randomUUID() };
  const send = vi.fn<(url: string, options: RequestInit) => Promise<Response>>();
  const account = { ...binding, mode: 'test' as const, secret: 'sk_test_local_' + randomUUID() };
  const adapter = new FintocCheckoutSessions({ find: () => account }, { send });
  return { request, intent, data, account, send, adapter };
}

describe('Fintoc v2 test checkout', () => {
  it('makes no request with missing, live, foreign or rotated credentials', async () => {
    const { send, adapter, intent, account } = setup();
    const disabled = new FintocCheckoutSessions(new FintocTestConnections(), { send });
    expect(await disabled.createHostedSession(intent)).toEqual({ kind: 'blocked', reason: 'connection' });
    for (const changes of [{ businessId: randomUUID() }, { storeId: randomUUID() }, { connectionId: randomUUID() },
      { credentialGeneration: 2 }, { attemptId: 'AAAAAAAA-0000-4000-8000-111111111111' },
      { sessionReference: 'BBBBBBBB-0000-4000-8000-111111111111' }, { amountMinor: '1.5' }, { amountMinor: '0' }, { amountMinor: '9007199254740992' }])
      expect((await adapter.createHostedSession({ ...intent, ...changes })).kind).toBe('blocked');
    account.secret = 'sk_live_' + randomUUID();
    expect((await adapter.createHostedSession(intent)).kind).toBe('blocked');
    expect(send).not.toHaveBeenCalled();
  });

  it('fixes absolute expiry and the key across attempts to recover a lost response', async () => {
    const { data, intent, adapter, send, account } = setup();
    send.mockRejectedValueOnce(new Error(account.secret)).mockResolvedValueOnce(Response.json(data, { status: 201 }))
      .mockResolvedValueOnce(Response.json(data));
    expect(await adapter.createHostedSession(intent)).toEqual({ kind: 'uncertain', reason: 'transport' });
    expect(send).toHaveBeenCalledTimes(1);
    const result = await adapter.createHostedSession(structuredClone(intent));
    expect(result).toEqual({ kind: 'prepared', sessionId: data.id, redirectUrl: data.redirect_url, expiresAt: data.expires_at });
    const [[url, first], [, second]] = send.mock.calls;
    expect(url).toBe('https://api.fintoc.com/v2/checkout_sessions');
    expect(first.redirect).toBe('error');
    expect(first.headers).toEqual(second.headers);
    expect(first.body).toBe(second.body);
    expect(new Headers(first.headers).get('idempotency-key')).toMatch(/^[0-9a-f]{64}$/);
    for (const value of [intent.storeId, intent.businessId, intent.attemptId, account.secret])
      expect(first.body).not.toContain(value);
    expect(Date.parse(data.expires_at)).toBeLessThanOrEqual(intent.reservationExpiresAt.getTime() - 60_000);
  });

  it('blocks a short payment window, expired launch and malformed reference before sending', async () => {
    const { intent, send, adapter } = setup();
    for (const changes of [{ launchDeadline: new Date(Date.now() - 1) },
      { reservationExpiresAt: new Date(Date.now() + 660_000) }])
      expect((await adapter.createHostedSession({ ...intent, ...changes })).kind).toBe('blocked');
    expect((await adapter.expireSession(intent, 'cs_../expire')).kind).toBe('blocked');
    expect(send).not.toHaveBeenCalled();
  });

  it('ignores unknown fields but rejects substituted scope, amount, session, method, deadline and redirect', () => {
    const { data, request } = setup();
    expect(parseCreation({ ...data, extension: true }, request).kind).toBe('prepared');
    for (const change of [{ amount: '8150' }, { amount: 8151 }, { mode: 'live' }, { metadata: {} },
      { currency: 'MXN' }, { flow: 'subscription' }, { payment_method_types: ['cash'] }, { expires_at: null },
      { redirect_url: data.redirect_url + '?next=untrusted' }, { redirect_url: 'https://other.invalid/' + data.id },
      { redirect_url: 'https://pay.fintoc.com/cs_different' }, { payment_resource: {} }])
      expect(parseCreation({ ...data, ...change }, request).kind).toBe('uncertain');
    expect(parseSession(data, request, 'cs_other').kind).toBe('uncertain');
  });

  it('pins both hosted return URLs to the original attempt in the private lab', () => {
    const { intent, data } = setup();
    const request = sessionRequest({ ...intent, returnHost: 'market-piloto.example.test' });
    const statusUrl = 'https://market-piloto.example.test/checkout/estado/' + intent.attemptId;
    expect(request).toMatchObject({ success_url: statusUrl, cancel_url: statusUrl, payment_method_types: ['bank_transfer'] });
    const hosted = { ...data, ...request, redirect_url: 'https://test.pay.fintoc.com/' + data.id };
    expect(parseCreation(hosted, request).kind).toBe('prepared');
    for (const change of [{ success_url: statusUrl + '?paid=true' }, { cancel_url: null },
      { payment_method_types: ['card'] }, { mode: 'live' }, { redirect_url: data.redirect_url }])
      expect(parseCreation({ ...hosted, ...change }, request).kind).toBe('uncertain');
  });

  it('recovers a hosted session through one read after the initial creation deadline', async () => {
    const { adapter, data, intent, send } = setup();
    const hosted = { ...intent, createdAt: new Date(Date.now() - 60_000), launchDeadline: new Date(Date.now() - 30_000),
      returnHost: 'market-piloto.example.test' };
    const response = { ...data, ...sessionRequest(hosted), redirect_url: 'https://test.pay.fintoc.com/' + data.id };
    send.mockResolvedValueOnce(Response.json(response));
    expect(await adapter.recoverHostedSession(hosted, data.id)).toMatchObject({ kind: 'prepared', sessionId: data.id });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].method).toBe('GET');
  });

  it('does not infer a charge from a finished checkout or expire a session in progress', async () => {
    const { data, request, adapter, intent, send } = setup();
    const payment = { object: 'payment_intent', mode: 'test', currency: 'CLP', payment_type: 'bank_transfer',
      id: 'pi_local', amount: data.amount, status: 'requires_action' };
    const finished = { ...data, status: 'finished', payment_resource: { payment_intent: payment } };
    expect(parseSession(finished, request, data.id)).toMatchObject({ payment: 'pending' });
    expect(parseSession({ ...finished, payment_resource: null }, request, data.id).kind).toBe('uncertain');
    payment.status = 'succeeded';
    expect(parseSession(finished, request, data.id)).toMatchObject({ payment: 'succeeded', paymentId: 'pi_local' });
    payment.amount++;
    expect(parseSession(finished, request, data.id).kind).toBe('uncertain');
    send.mockResolvedValueOnce(Response.json({ ...data, status: 'in_progress' }));
    expect(await adapter.expireSession(intent, data.id)).toEqual({ kind: 'blocked', reason: 'session' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].method).toBe('GET');
  });

  it('preserves throttling hints without replay or disclosure of private response data', async () => {
    const { adapter, intent, send, account } = setup();
    send.mockResolvedValueOnce(new Response(account.secret, { status: 429, headers: { 'Retry-After': '0' } }))
      .mockResolvedValueOnce(new Response('{', { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(Response.json({ raw: 'x'.repeat(70_000) }, { status: 201 }));
    expect(await adapter.createHostedSession(intent)).toEqual({ kind: 'uncertain', reason: 'rate_limit',
      httpStatus: 429, retryAfterSeconds: 0 });
    for (let i = 0; i < 2; i++)
      expect(await adapter.createHostedSession(intent)).toEqual({ kind: 'uncertain', reason: 'invalid_response' });
    expect(send).toHaveBeenCalledTimes(3);
  });
});

function paymentSetup() {
  const context = setup();
  const { data } = context;
  const payment = { object: 'payment_intent', mode: 'test', currency: 'CLP', payment_type: 'bank_transfer',
    id: 'pi_local', amount: data.amount, status: 'succeeded', widget_token: randomUUID() };
  const session = { ...data, status: 'finished', payment_resource: { payment_intent: payment } };
  return { ...context, session, payment };
}

describe('Fintoc v2 payment observations', () => {
  it('only follows the link of the validated session and never sends a write', async () => {
    const { adapter, intent, send, session, payment } = paymentSetup();
    send.mockResolvedValueOnce(Response.json(session)).mockResolvedValueOnce(Response.json(payment))
      .mockResolvedValueOnce(Response.json(session));
    expect(await adapter.observePayment(intent, session.id)).toEqual({
      kind: 'observed', sessionId: session.id, status: 'finished', paymentId: payment.id,
      paymentType: 'bank_transfer', paymentStatus: 'succeeded', payment: 'succeeded',
    });
    const url = 'https://api.fintoc.com/v2/checkout_sessions/cs_local';
    expect(send.mock.calls.map(([target]) => target)).toEqual([url, 'https://api.fintoc.com/v2/payment_intents/pi_local', url]);
    for (const [, init] of send.mock.calls) {
      expect(init.method).toBe('GET');
      expect(init.body).toBeUndefined();
      expect(new Headers(init.headers).has('Idempotency-Key')).toBe(false);
    }
  });

  it('stops before the payment GET for stale pins, missing links or a different order', async () => {
    const { adapter, intent, send, session, data, payment } = paymentSetup();
    const pin = { paymentId: payment.id, paymentType: 'bank_transfer' as const };
    for (const [value, expected] of [[session, { ...pin, paymentId: 'pi_other' }],
      [session, { ...pin, paymentType: 'card' }], [data, pin], [{ ...session, metadata: {} }, pin]] as const) {
      send.mockResolvedValueOnce(Response.json(value));
      expect((await adapter.observePayment(intent, session.id, expected)).kind).toBe('uncertain');
    }
    expect(send).toHaveBeenCalledTimes(4);
  });

  it('discards a mismatched, malformed or contradictory direct response', async () => {
    const { adapter, intent, send, session, payment } = paymentSetup();
    for (const change of [{ id: 'pi_other' }, { mode: 'live' }, { object: 'event' }, { currency: 'USD' },
      { payment_type: 'card' }, { amount: payment.amount + 1 }, { amount: String(payment.amount) },
      { status: 'pending' }, { status: 'processing' }, { error_reason: 'user_left' }]) {
      send.mockResolvedValueOnce(Response.json(session)).mockResolvedValueOnce(Response.json({ ...payment, ...change }));
      expect(await adapter.observePayment(intent, session.id)).toMatchObject({ kind: 'uncertain' });
    }
  });

  it('rejects a changed link or status at the final read, even after a successful payment GET', async () => {
    const { adapter, intent, send, session, payment } = paymentSetup();
    for (const change of [{ id: 'pi_next' }, { status: 'failed' }]) {
      send.mockResolvedValueOnce(Response.json(session)).mockResolvedValueOnce(Response.json(payment))
        .mockResolvedValueOnce(Response.json({ ...session, payment_resource: { payment_intent: { ...payment, ...change } } }));
      expect(await adapter.observePayment(intent, session.id)).toEqual({ kind: 'uncertain', reason: 'session_changed' });
    }
  });

  it('treats unresolved transfers, throttling and lost reads as uncertain without replay', async () => {
    const { adapter, intent, send, session, payment, account } = paymentSetup();
    payment.status = 'failed';
    send.mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json({ ...payment, error_reason: 'unresolved_final_status' }))
      .mockResolvedValueOnce(Response.json(session)).mockResolvedValueOnce(new Response(account.secret, { status: 429 }))
      .mockResolvedValueOnce(Response.json(session)).mockRejectedValueOnce(new Error(account.secret));
    expect(await adapter.observePayment(intent, session.id)).toEqual({ kind: 'uncertain', reason: 'unresolved' });
    expect(await adapter.observePayment(intent, session.id)).toEqual({ kind: 'uncertain', reason: 'rate_limit', httpStatus: 429 });
    expect(await adapter.observePayment(intent, session.id)).toEqual({ kind: 'uncertain', reason: 'transport' });
    expect(send).toHaveBeenCalledTimes(6);
  });
});
