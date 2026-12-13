import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  type RefundCommand, parseRefund, refundBody, refundProjection, validRefund,
} from './refund-contract.js';

function example(): RefundCommand {
  return {
    intent: { storeId: randomUUID(), businessId: randomUUID(), attemptId: randomUUID(), sessionReference: randomUUID(),
      connectionId: randomUUID(), credentialGeneration: 1, createdAt: new Date(0), launchDeadline: new Date(20000),
      reservationExpiresAt: new Date(50000), currency: 'CLP', amountMinor: '2000' },
    sessionId: 'cs_local', paymentId: 'pi_local', paymentType: 'card', operationId: randomUUID(), amount: 100,
  };
}

describe('Fintoc refund contract', () => {
  it('rejects unsafe CLP amounts and pins the key to the same effect, payment and account', () => {
    const cmd = example();
    expect(validRefund(cmd)).toBe(true);
    for (const amount of [0, -1, 1.5, 2 ** 53, NaN]) expect(validRefund({ ...cmd, amount })).toBe(false);
    const body = refundBody(cmd);
    expect(refundBody(structuredClone(cmd))).toEqual(body);
    expect(JSON.stringify(body)).not.toContain(cmd.intent.storeId);
    for (const change of [{ paymentId: 'pi_other' }, { amount: 101 }, { operationId: randomUUID() },
      { intent: { ...cmd.intent, credentialGeneration: 2 } }])
      expect(refundBody({ ...cmd, ...change }).metadata.reference).not.toBe(body.metadata.reference);
  });

  it('projects only verified states and keeps inconsistent evidence uncertain', () => {
    const body = refundBody(example());
    const receipt = { ...body, object: 'refund', status: 'succeeded', id: 'ref_local', currency: 'CLP',
      mode: 'test', failure_code: null, recipient_account: { number: 'sensitive' } };
    expect(parseRefund(receipt, body, 'ref_local')).toEqual({ state: 'succeeded', refundId: 'ref_local' });
    for (const status of ['pending', 'in_progress', 'created'])
      expect(parseRefund({ ...receipt, status }, body).state).toBe('pending');
    expect(parseRefund({ ...receipt, status: 'failed', failure_code: 'fraud_risk' }, body).state).toBe('failed');
    for (const change of [{ status: 'failed' }, { status: 'failed', failure_code: 'unknown' }, { mode: 'live' }, { id: 'ref_other' }, { metadata: {} }, { currency: 'USD' },
      { amount: -1 }, { status: 'returned' }, { resource_id: 'pi_other' }, { failure_code: 'insufficient_funds' }])
      expect(parseRefund({ ...receipt, ...change }, body, 'ref_local')).toEqual({ state: 'uncertain' });
  });

  it('keeps only a safe discrepant amount for the exact payment, account mode, reference and refund', () => {
    const body = refundBody(example());
    const receipt = { ...body, amount: 101, object: 'refund', status: 'succeeded', id: 'ref_local',
      currency: 'CLP', mode: 'test', failure_code: null, recipient_account: { number: 'sensitive' } };
    expect(parseRefund(receipt, body, 'ref_local')).toEqual({
      state: 'uncertain', observedAmount: 101, observedProviderId: 'ref_local',
    });
    for (const change of [{ metadata: {} }, { id: 'ref_other' }, { mode: 'live' }, { resource_id: 'pi_other' },
      { amount: 1.2 }, { amount: '101' }, { amount: 2 ** 53 }, { currency: 'USD' }])
      expect(parseRefund({ ...receipt, ...change }, body, 'ref_local')).toEqual({ state: 'uncertain' });
  });

  it('keeps unconfirmed amounts committed and does not infer costs from missing data', () => {
    const fields = { provider_id: null, reference: 'local', amount: '100' };
    const rows = [{ ...fields, state: 'uncertain' }, { ...fields, state: 'pending' },
      { ...fields, state: 'succeeded' }, { ...fields, state: 'failed' }] as const;
    expect(refundProjection(500, [...rows])).toMatchObject({
      refundable: 200, pending: 200, refunded: 100, balance: null, fee: null, refundFees: null,
    });
    expect(refundProjection(500, [...rows], { fee: 0, refundFee: 0, openingBalance: 0, addedSales: 0 }))
      .toMatchObject({ balance: 400, fee: 0, refundFees: 0 });
    expect(refundProjection(200, [...rows])).toBeNull();
    expect(refundProjection(500, [], { fee: 20, refundFee: 5, openingBalance: 0, addedSales: -1 })).toBeNull();
  });
});
