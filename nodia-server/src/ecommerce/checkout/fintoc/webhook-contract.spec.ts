import { createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyWebhook, webhookBodyLimit } from './webhook-contract.js';

const secret = randomBytes(32).toString('hex');
const now = Date.UTC(2026, 11, 12);
const event = {
  id: 'evt_fixture', object: 'event', mode: 'test', type: 'payment_intent.succeeded',
  created_at: '2026-12-09T12:00:00.000Z',
  data: { id: 'pi_fixture', mode: 'test', object: 'payment_intent', status: 'succeeded',
    customer_name: 'Ensayo Ñ', widget_token: 'private' },
};
const raw = Buffer.from(JSON.stringify(event, null, 2));

function sign(body: Buffer, time = now / 1000) {
  const data = Buffer.concat([Buffer.from(String(time) + '.'), body]);
  return 't=' + time + ',v1=' + createHmac('sha256', secret).update(data).digest('hex');
}

function receive(body: Buffer) {
  return verifyWebhook(body, sign(body), secret, now);
}

describe('Fintoc webhook signals', () => {
  it('authenticates a fresh delivery of an old event and projects only the linked identity', () => {
    expect(receive(raw)).toEqual({ eventId: event.id, eventType: event.type, resourceId: event.data.id });
    const checkout = { ...event, type: 'checkout_session.finished',
      data: { id: 'cs_local', object: 'checkout_session', mode: 'test', status: 'finished', session_token: 'private' } };
    expect(receive(Buffer.from(JSON.stringify(checkout)))).toEqual({
      eventId: event.id, eventType: checkout.type, resourceId: checkout.data.id,
    });
  });

  it('requires the exact bytes, endpoint secret and signed timestamp', () => {
    const header = sign(raw);
    expect(verifyWebhook(Buffer.from(JSON.stringify(event)), header, secret, now)).toBeNull();
    expect(verifyWebhook(raw, header, randomBytes(32).toString('hex'), now)).toBeNull();
    expect(verifyWebhook(raw, header.replace(String(now / 1000), String(now / 1000 - 1)), secret, now)).toBeNull();
    expect(verifyWebhook(raw, header, '', now)).toBeNull();
    expect(verifyWebhook(raw, header, secret, NaN)).toBeNull();
  });

  it('bounds clock skew in both directions', () => {
    for (const offset of [-300, 300])
      expect(verifyWebhook(raw, sign(raw, now / 1000 + offset), secret, now)?.eventId).toBe(event.id);
    for (const offset of [-301, 301])
      expect(verifyWebhook(raw, sign(raw, now / 1000 + offset), secret, now)).toBeNull();
  });

  it('rejects ambiguous, missing and malformed headers without throwing', () => {
    const header = sign(raw);
    const [timestamp, digest] = header.split(',');
    for (const value of ['', timestamp, digest, header + ',' + digest, timestamp + ',' + header,
      header.replace('v1=', 'v2='), header.slice(0, -1), header.slice(0, -1) + 'g', header + '00'])
      expect(verifyWebhook(raw, value, secret, now)).toBeNull();
  });

  it('bounds bytes before decoding and rejects malformed signed input', () => {
    const full = Buffer.concat([raw, Buffer.alloc(webhookBodyLimit - raw.length, 32)]);
    expect(receive(full)?.eventId).toBe(event.id);
    const corrupt = Buffer.from(raw);
    corrupt[corrupt.indexOf('Ñ')] = 0xff;
    for (const data of [Buffer.concat([full, Buffer.from(' ')]), Buffer.alloc(0), Buffer.from('{'), corrupt])
      expect(receive(data)).toBeNull();
  });

  it('rejects unsupported events and inconsistent resource identities even when signed', () => {
    for (const change of [{ mode: 'live' }, { object: 'error' }, { id: 'evt_x/y' }, { created_at: null },
      { created_at: '2026-02-31T12:00:00.000Z' }, { type: 'payment_intent.created' }, { data: null },
      { data: [] }, { type: 'checkout_session.finished' }])
      expect(receive(Buffer.from(JSON.stringify({ ...event, ...change })))).toBeNull();
    for (const change of [{ id: 'cs_other' }, { mode: 'live' }, { object: 'checkout_session' }, { status: 'failed' }])
      expect(receive(Buffer.from(JSON.stringify({ ...event, data: { ...event.data, ...change } })))).toBeNull();
  });
});
