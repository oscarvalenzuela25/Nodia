import assert from 'node:assert/strict';
import { randomUUID, webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { startCheckoutLab } from './fintoc.fixture.mjs';
import profile from './profile.fixture.json' with { type: 'json' };

test('local checkout model preserves one creation after a lost response and isolates merchants', async t => {
  const lab = await startCheckoutLab();
  t.after(() => lab.close());
  const a = lab.account();
  const b = lab.account();
  const key = randomUUID();
  const request = (account, method, suffix, body, idempotency = key) =>
    lab.transport('https://api.fintoc.com/v2/checkout_sessions' + suffix, {
      method, redirect: 'error', body: JSON.stringify(body),
      headers: { Authorization: account.secret, 'Fintoc-Version': '2026-02-01',
        'Content-Type': 'application/json', 'Idempotency-Key': idempotency },
    });
  assert.equal(profile.acceptsNewOrders, false);
  const payload = { flow: 'payment', currency: 'CLP', amount: Number(profile.quotes[0].totals.total),
    expires_at: new Date(Date.now() + 660_000).toISOString(), payment_method_types: ['bank_transfer', 'card'] };
  a.loseNextResponse();
  await assert.rejects(request(a, 'POST', '', payload), TypeError);
  assert.equal(lab.counters.created, 1);
  const recovered = await (await request(a, 'POST', '', payload)).json();
  assert.equal(recovered.status, 'created');
  assert.equal(recovered.payment_resource, null);
  assert.equal((await request(a, 'POST', '', { ...payload, amount: payload.amount + 1 })).status, 400);
  const other = await (await request(b, 'POST', '', payload)).json();
  assert.notEqual(other.id, recovered.id);
  for (const [account, session] of [[a, recovered], [b, other]]) {
    const path = '/' + session.id;
    assert.equal((await request(account === a ? b : a, 'GET', path)).status, 404);
    assert.equal((await request(account, 'POST', path + '/expire', undefined, randomUUID())).status, 201);
    assert.equal((await (await request(account, 'GET', path)).json()).status, 'expired');
  }
  assert.deepEqual(lab.counters, { requests: 10, created: 2, replayed: 1, expired: 2 });
});

async function paymentLab(t) {
  const lab = await startCheckoutLab();
  t.after(() => lab.close());
  const owner = lab.account();
  const foreign = lab.account();
  const request = (account, path, payload, key = randomUUID()) =>
    lab.transport('https://api.fintoc.com/' + (path.startsWith('refunds') ? 'v1/' : 'v2/') + path, {
      method: payload ? 'POST' : 'GET', redirect: 'error', body: JSON.stringify(payload),
      headers: { Authorization: account.secret, 'Fintoc-Version': '2026-02-01',
        'Content-Type': 'application/json', ...(payload && { 'Idempotency-Key': key }) },
    });
  return {
    owner, foreign, request, counters: lab.counters,
    async create(method) {
      const result = await request(owner, 'checkout_sessions', {
        flow: 'payment', currency: 'CLP', amount: Number(profile.quotes[1].totals.total),
        expires_at: new Date(Date.now() + 660_000).toISOString(), payment_method_types: [method],
      });
      assert.equal(result.status, 201);
      return (await result.json()).id;
    },
    session: async id => (await request(owner, 'checkout_sessions/' + id)).json(),
    payment: async id => (await request(owner, 'payment_intents/' + id)).json(),
  };
}

test('a closed checkout can still require a bank action, and only its merchant can read the intent', async t => {
  const { owner, foreign, request, create, session, payment } = await paymentLab(t);
  const checkout = await create('bank_transfer');
  assert.throws(() => owner.startPayment(checkout, 'card'), /invalid_start/);
  const id = owner.startPayment(checkout, 'bank_transfer');
  assert.equal((await request(foreign, 'payment_intents/' + id)).status, 404);
  assert.throws(() => foreign.advancePayment(id, 'failed'), /invalid_transition/);
  assert.throws(() => owner.startPayment(checkout, 'bank_transfer'), /invalid_start/);
  assert.throws(() => owner.advancePayment(id, 'succeeded', 'widget_closed'), /invalid_error_reason/);
  owner.advancePayment(id, 'requires_action');
  assert.equal((await session(checkout)).status, 'finished');
  owner.advancePayment(id, 'pending');
  assert.equal((await payment(id)).status, 'pending');
  owner.advancePayment(id, 'succeeded');
  assert.deepEqual((await session(checkout)).payment_resource.payment_intent, await payment(id));
  assert.throws(() => owner.advancePayment(id, 'failed'), /invalid_transition/);
  assert.throws(() => owner.elapse(checkout), /inactive_session/);
  assert.equal((await payment(id)).status, 'succeeded');
});

test('abandonment leaves evidence unchanged until simulated expiry or provider response', async t => {
  const { owner, request, create, session, payment, counters } = await paymentLab(t);
  const unused = await create('card');
  const before = await session(unused);
  owner.abandon(unused);
  assert.deepEqual(await session(unused), before);
  owner.elapse(unused);
  assert.equal((await session(unused)).status, 'expired');
  assert.throws(() => owner.startPayment(unused, 'card'), /inactive_session/);
  const waiting = await create('card');
  const card = owner.startPayment(waiting, 'card');
  owner.abandon(waiting);
  assert.equal((await payment(card)).status, 'in_progress');
  owner.elapse(waiting);
  assert.equal((await payment(card)).status, 'expired');
  assert.throws(() => owner.elapse(waiting), /inactive_session/);
  assert.equal(counters.expired, 2);
  const closed = await create('bank_transfer');
  const transfer = owner.startPayment(closed, 'bank_transfer');
  owner.advancePayment(transfer, 'failed', 'widget_closed');
  owner.expireFailedSession(closed);
  assert.throws(() => owner.expireFailedSession(closed), /inactive_session/);
  owner.failNextRead();
  assert.equal((await request(owner, 'checkout_sessions/' + closed)).status, 503);
  assert.equal((await session(closed)).status, 'expired');
  assert.equal((await payment(transfer)).error_reason, 'widget_closed');
});

test('webhook retries sign the original event bytes for one endpoint even after a later payment', async t => {
  const { owner, foreign, create, payment } = await paymentLab(t);
  const checkout = await create('bank_transfer');
  const id = owner.startPayment(checkout, 'bank_transfer');
  assert.throws(() => owner.webhook(id), /invalid_event/);
  assert.throws(() => foreign.webhook(id), /unknown_resource/);
  owner.advancePayment(id, 'pending');
  const timestamp = Math.floor(Date.now() / 1000);
  const first = owner.webhook(checkout, { timestamp });
  const snapshot = JSON.parse(first.body);
  assert.equal(snapshot.type, 'checkout_session.finished');
  assert.equal(snapshot.data.payment_resource.payment_intent.status, 'pending');
  owner.advancePayment(id, 'succeeded');
  const retry = owner.webhook(checkout, { eventId: first.eventId, timestamp: timestamp + 1 });
  assert.deepEqual(retry.body, first.body);
  assert.notEqual(retry.signature, first.signature);
  const verify = async secret => {
    const key = await webcrypto.subtle.importKey('raw', Buffer.from(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const [, digest] = retry.signature.match(/^t=\d+,v1=([a-f0-9]{64})$/);
    return webcrypto.subtle.verify('HMAC', key, Buffer.from(digest, 'hex'),
      Buffer.concat([Buffer.from((timestamp + 1) + '.'), first.body]));
  };
  assert.equal(await verify(owner.webhookSecret), true);
  assert.equal(await verify(owner.secret), false);
  assert.equal(await verify(foreign.webhookSecret), false);
  const success = owner.webhook(id);
  const conflict = owner.webhook(id, { eventId: success.eventId, type: 'payment_intent.failed' });
  assert.equal(JSON.parse(conflict.body).data.status, 'failed');
  assert.equal(JSON.parse(success.body).type, 'payment_intent.succeeded');
  assert.deepEqual(JSON.parse(success.body).data, await payment(id));
});

function refundBody(id, amount) {
  const reference = randomUUID().replaceAll('-', '').repeat(2);
  return { resource_id: id, resource_type: 'payment_intent', amount, metadata: { reference } };
}

test('lost partial refund, replay and exact remaining amount produce one debit per successful effect', async t => {
  const { create, request, owner, foreign, payment } = await paymentLab(t);
  const id = owner.startPayment(await create('card'), 'card');
  const finance = { balance: 0, fee: 120, refundFee: 30 };
  assert.throws(() => owner.finance(id, finance), /invalid_finance/);
  owner.advancePayment(id, 'succeeded');
  owner.finance(id, finance);
  const gross = (await payment(id)).amount;
  const first = refundBody(id, 500);
  const key = randomUUID();
  const post = () => request(owner, 'refunds', first, key);
  owner.loseNextResponse();
  await assert.rejects(post(), TypeError);
  const receipt = await (await post()).json();
  assert.equal(receipt.status, 'pending');
  assert.equal((await request(owner, 'refunds', { ...first, amount: 501 }, key)).status, 400);
  assert.equal((await request(foreign, 'refunds', first)).status, 400);
  assert.equal((await request(foreign, 'refunds/' + receipt.id)).status, 404);
  const rest = gross - first.amount;
  const racing = await Promise.all([request(owner, 'refunds', refundBody(id, rest)),
    request(owner, 'refunds', refundBody(id, rest))]);
  assert.deepEqual(racing.map(res => res.status).sort(), [201, 400]);
  const last = await racing.find(res => res.status === 201).json();
  assert.equal(owner.statement(id).pending, gross);
  assert.equal(owner.statement(id).refundable, 0);
  assert.equal(owner.advanceRefund(last.id, 'succeeded'), 'pending');
  assert.equal(owner.advanceRefund(receipt.id, 'in_progress'), 'in_progress');
  assert.equal(owner.advanceRefund(receipt.id, 'succeeded'), 'succeeded');
  assert.deepEqual(await (await post()).json(), receipt);
  assert.equal((await (await request(owner, 'refunds/' + receipt.id)).json()).status, 'succeeded');
  assert.throws(() => owner.advanceRefund(receipt.id, 'succeeded'), /invalid_refund_transition/);
  assert.equal(owner.advanceRefund(last.id, 'succeeded'), 'pending');
  const bank = owner.startPayment(await create('bank_transfer'), 'bank_transfer');
  owner.advancePayment(bank, 'succeeded');
  owner.finance(bank, { fee: 0, balance: 0, refundFee: 0 });
  owner.addSales('bank_transfer', 180);
  assert.equal(owner.advanceRefund(last.id, 'succeeded'), 'pending');
  owner.addSales('card', 180);
  assert.equal(owner.advanceRefund(last.id, 'succeeded'), 'succeeded');
  const statement = owner.statement(id);
  assert.equal(statement.balance, 0);
  assert.equal(statement.fee, 120);
  assert.equal(statement.refundFees, 60);
  assert.equal(statement.refunded, gross);
  assert.equal(statement.pending, 0);
  assert.equal(statement.refundable, 0);
  assert.equal(statement.refunds.length, 2);
  assert.equal(statement.refunds[0].reference, first.metadata.reference);
  assert.equal((await request(owner, 'refunds', refundBody(id, 1))).status, 400);
});

test('failed and canceled transfers restore refundable capacity and retain the original processing fee', async t => {
  const { create, owner, request, payment } = await paymentLab(t);
  const id = owner.startPayment(await create('bank_transfer'), 'bank_transfer');
  owner.advancePayment(id, 'succeeded');
  const gross = (await payment(id)).amount;
  owner.finance(id, { fee: 110, refundFee: 40, balance: 0 });
  const post = async () => (await request(owner, 'refunds', refundBody(id, gross))).json();
  const failed = await post();
  assert.equal(owner.advanceRefund(failed.id, 'failed'), 'failed');
  const result = await (await request(owner, 'refunds/' + failed.id)).json();
  assert.equal(result.failure_code, 'insufficient_funds');
  assert.throws(() => owner.advanceRefund(failed.id, 'succeeded'), /invalid_refund_transition/);
  const canceled = await post();
  assert.notEqual(failed.id, canceled.id);
  owner.advanceRefund(canceled.id, 'canceled');
  const statement = owner.statement(id);
  assert.equal(statement.refundable, gross);
  assert.equal(statement.refunded, 0);
  assert.equal(statement.pending, 0);
  assert.equal(statement.refundFees, 0);
  assert.equal(statement.balance, gross - 110);
});
