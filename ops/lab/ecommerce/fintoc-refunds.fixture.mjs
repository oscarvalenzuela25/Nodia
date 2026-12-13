// EC-F1-12D. Synthetic CLP only. Opening balance, fees and additional sales are explicit test inputs.
// A single sale per payment method is itemized. Other unsettled sales enter that method's pool net of fees.
import { randomUUID } from 'node:crypto';

const money = value => Number.isSafeInteger(value) && value >= 0;
const active = status => status === 'pending' || status === 'in_progress';

export function refundLab(payments) {
  const pools = new Map();
  const refunds = new Map();

  function finance(paymentId, { fee, balance, refundFee }) {
    const payment = payments.get(paymentId)?.payment;
    if (payment?.status !== 'succeeded' || pools.has(payment.payment_type) || !money(fee)
        || !money(balance) || !money(refundFee) || fee > payment.amount || !money(payment.amount + refundFee)
        || !money(balance + payment.amount)) throw new Error('lab:invalid_finance');
    const method = payment.payment_type;
    pools.set(method, { paymentId, method, currency: payment.currency, gross: payment.amount, fee, refundFee,
      openingBalance: balance, addedSales: 0, balance: balance + (payment.amount - fee), refunds: [] });
  }

  function addSales(method, amount) {
    const pool = pools.get(method);
    if (!pool || !money(amount) || amount === 0 || !money(pool.addedSales + amount)
        || !money(pool.openingBalance + pool.gross + pool.addedSales + amount)) throw new Error('lab:invalid_sale');
    pool.addedSales += amount;
    pool.balance += amount;
  }

  function poolFor(id) {
    const pool = pools.get(payments.get(id)?.payment.payment_type);
    return pool?.paymentId === id ? pool : undefined;
  }

  function statement(paymentId) {
    const pool = poolFor(paymentId);
    if (!pool) throw new Error('lab:unknown_finance');
    let refunded = 0;
    let pending = 0;
    let refundFees = 0;
    const entries = pool.refunds.map(({ id, amount, status, metadata }) => {
      const fee = status === 'succeeded' ? pool.refundFee : 0;
      if (status === 'succeeded') refunded += amount;
      if (active(status)) pending += amount;
      refundFees += fee;
      return { id, amount, status, fee, reference: metadata.reference };
    });
    return { ...pool, refunded, pending, refundFees, refundable: pool.gross - refunded - pending, refunds: entries };
  }

  function create(payload) {
    const id = payload?.resource_id;
    const pool = poolFor(id);
    if (!pool || Object.keys(payload).length !== 4 || payload.resource_type !== 'payment_intent' || !money(payload.amount) || !payload.amount
        || payload.amount > statement(id).refundable || typeof payload.metadata?.reference !== 'string'
        || Object.keys(payload.metadata).length !== 1 || !/^[0-9a-f]{64}$/.test(payload.metadata.reference)) return;
    const now = new Date().toISOString();
    const refund = {
      id: 'ref_' + randomUUID().replaceAll('-', ''), object: 'refund', mode: 'test', currency: 'CLP',
      resource_type: 'payment_intent', resource_id: id, amount: payload.amount,
      metadata: { reference: payload.metadata.reference }, created_at: now, updated_at: now,
      failure_code: null, status: 'pending', recipient_account: payments.get(id).payment.sender_account,
    };
    pool.refunds.push(refund);
    refunds.set(refund.id, refund);
    return refund;
  }

  function advanceRefund(id, status, failureCode = null) {
    const refund = refunds.get(id);
    if (!refund || !active(refund.status)
        || !['succeeded', 'failed', 'in_progress', 'canceled'].includes(status)
        || (refund.status === 'in_progress' && !['succeeded', 'failed'].includes(status))
        || (failureCode !== null && (status !== 'failed' || !['insufficient_funds', 'fraud_risk'].includes(failureCode))))
      throw new Error('lab:invalid_refund_transition');
    const pool = poolFor(refund.resource_id);
    if (status === 'succeeded' || status === 'in_progress') {
      const debit = refund.amount + pool.refundFee;
      if (pool.balance < debit || pool.refunds.find(item => active(item.status)) !== refund) return refund.status;
      if (status === 'succeeded') pool.balance -= debit;
    }
    refund.status = status;
    refund.updated_at = new Date().toISOString();
    if (status === 'failed') refund.failure_code = failureCode ?? 'insufficient_funds';
    return status;
  }

  return { create, get: id => refunds.get(id), scenarios: { finance, addSales, statement, advanceRefund } };
}
