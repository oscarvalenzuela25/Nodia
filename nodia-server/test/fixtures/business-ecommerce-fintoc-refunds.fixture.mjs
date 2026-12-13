import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { FintocRefunds } from '../../dist/ecommerce/checkout/fintoc/refunds.js';
import { refundProjection } from '../../dist/ecommerce/checkout/fintoc/refund-contract.js';

// The two fee schedules are synthetic. Each method has a separate, single-payment reconciliation window.
export async function checkRefunds({ source, app, card, bank, lab }) {
  const service = app.get(FintocRefunds);
  const request = (store, amount) => ({
    ...store.success, amount, paymentType: store === card ? 'card' : 'bank_transfer', operationId: randomUUID(),
  });
  const submit = (cmd, action) => service.refund(cmd, action);
  const total = store => Number(store.success.intent.amountMinor);
  const statement = store => store.account.statement(store.success.paymentId);
  const compare = async store => {
    const { intent, paymentId } = store.success;
    const rows = await source.query(`
      SELECT amount::text,state,provider_id,reference FROM ecommerce_fintoc_refunds
      WHERE business_id=$1 AND store_id=$2 AND attempt_id=$3 AND payment_id=$4 AND connection_id=$5
      ORDER BY created_at,operation_id`, [intent.businessId, intent.storeId, intent.attemptId, paymentId, intent.connectionId]);
    const remote = statement(store);
    const local = refundProjection(total(store), rows, remote);
    for (const key of ['gross', 'currency', 'refunded', 'pending', 'refundable', 'balance', 'fee', 'refundFees'])
      assert.equal(local[key], remote[key], key);
    assert.equal(rows.length, remote.refunds.length);
    for (const row of rows) {
      const match = remote.refunds.find(item => item.reference === row.reference);
      assert.equal(row.provider_id, match.id);
      assert.equal(Number(row.amount), match.amount);
      assert.equal(row.state, match.status === 'in_progress' ? 'pending' : match.status);
    }
    return local;
  };
  card.account.finance(card.success.paymentId, { fee: 30, balance: 100, refundFee: 10 });
  bank.account.finance(bank.success.paymentId, { fee: 25, balance: 0, refundFee: 5 });
  const partial = request(card, 100);
  assert.equal((await submit({ ...partial, paymentId: bank.success.paymentId })).reason, 'payment');
  assert.equal((await submit({ ...partial, paymentType: 'bank_transfer' })).reason, 'payment');
  const replayed = lab.counters.replayed;
  card.account.loseNextResponse();
  assert.deepEqual(await submit(partial), { state: 'uncertain' });
  assert.equal((await submit(partial)).reason, 'recovery');
  assert.equal((await submit({ ...partial, amount: 101 })).reason, 'conflict');
  assert.equal((await submit(request(card, total(card)))).reason, 'limit');
  const first = statement(card).refunds[0];
  card.account.advanceRefund(first.id, 'succeeded');
  const recovered = await submit(partial, 'recover');
  assert.deepEqual(recovered, { state: 'succeeded', refundId: first.id });
  assert.equal(lab.counters.replayed, replayed + 1);
  assert.deepEqual(await submit(partial), recovered);
  assert.equal((await compare(card)).refunded, 100);
  const [trace] = await source.query(`SELECT array_agg(result ORDER BY generation) AS results
    FROM ecommerce_fintoc_refund_reads WHERE operation_id=$1`, [partial.operationId]);
  assert.deepEqual(trace.results, ['uncertain', 'succeeded']);

  const commands = [request(card, total(card) - 100), request(card, total(card) - 100)];
  const race = await Promise.all(commands.map(cmd => submit(cmd)));
  assert.deepEqual(race.map(r => r.state).sort(), ['blocked', 'pending']);
  assert.equal(race.find(r => r.state === 'blocked').reason, 'limit');
  const winner = race.findIndex(r => r.state === 'pending');
  const last = race[winner];
  card.account.advanceRefund(last.refundId, 'in_progress');
  assert.deepEqual(await submit(commands[winner], 'observe'), last);
  assert.equal((await compare(card)).refundable, 0);
  card.account.advanceRefund(last.refundId, 'succeeded');
  assert.equal((await submit(commands[winner], 'observe')).state, 'succeeded');
  assert.equal((await compare(card)).balance, 50);

  for (const status of ['canceled', 'failed']) {
    const discarded = request(bank, 100);
    const pending = await submit(discarded);
    assert.equal(pending.state, 'pending');
    bank.account.advanceRefund(pending.refundId, status);
    assert.equal((await submit(discarded, 'observe')).state, status);
    assert.equal((await compare(bank)).refundable, total(bank));
  }
  const full = request(bank, total(bank));
  const held = await submit(full);
  assert.equal(held.state, 'pending');
  assert.equal(bank.account.advanceRefund(held.refundId, 'succeeded'), 'pending');
  assert.equal((await submit(full, 'observe')).state, 'pending');
  assert.equal((await compare(bank)).pending, full.amount);
  bank.account.addSales('bank_transfer', 30);
  bank.account.advanceRefund(held.refundId, 'succeeded');
  assert.equal((await submit(full, 'observe')).state, 'succeeded');
  assert.equal((await compare(bank)).balance, 0);
  assert.equal((await compare(card)).balance, 50);
  await card.success.check();
  await bank.success.check();
  console.log('Refunds. Lost receipt recovered once, concurrent limit held, two card partials and one bank total reconciled.');
}
