import { randomUUID } from 'node:crypto';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EcommerceFiscalDocumentDto } from '../dto/fiscal.dto.js';
import { fiscalPolicy, fiscalProof, type FiscalObligation } from './fiscal-policy.js';
import { FiscalPilot } from './fiscal.js';

const scope = { businessId: randomUUID(), storeId: randomUUID(), orderId: randomUUID() };
const profile = { ...scope, model: 'always_receipt', issuerTaxId: 'LAB-A', revision: 'lab-1', deadlineHours: 24 };
const now = new Date('2026-12-12T15:00:00Z');
const captureId = randomUUID();
const sale: FiscalObligation = {
  obligationId: captureId, captureId, refundId: null, createdAt: new Date('2026-12-12T13:00:00Z'),
  currency: 'CLP', totalMinor: '119', netMinor: '100', taxMinor: '19', model: profile.model,
  revision: profile.revision, ready: true, baseDocumentId: null, baseIssuer: null, baseIssuedAt: null,
};
const body: EcommerceFiscalDocumentDto = {
  businessId: scope.businessId, expectedVersion: '2', kind: 'receipt', issuerTaxId: 'LAB-A',
  issuedAt: '2026-12-12T11:00:00-03:00', totalMinor: '119', evidenceReference: 'lab.receipt', folio: '12',
};
const receipt = {
  ...scope, ...body, environment: 'lab', currency: 'CLP', netMinor: '100', taxMinor: '19',
  issuedAt: '2026-12-12T14:00:00Z', deliveredAt: '2026-12-12T14:01:00Z',
};
const policy = fiscalPolicy(scope, sale, profile, now);

describe('fiscal reconciliation', () => {
  it('has no built-in issuer or proof and never assigns missing historical profiles', () => {
    const closed = new FiscalPilot();
    expect(closed.evidence(scope, 'lab')).toBeNull();
    for (const profileData of [closed.profile(scope), {}, { ...profile, model: 'verified_voucher' },
      { ...profile, deadlineHours: 0 }, { ...profile, storeId: randomUUID() }, { ...profile, issuerTaxId: '12345' },
      { ...profile, businessId: randomUUID() }, { ...profile, revision: 'later' }]) {
      expect(fiscalPolicy(scope, sale, profileData, now).reason).toBe('verify_profile');
    }
    expect(fiscalPolicy(scope, { ...sale, revision: null }, profile, now).reason).toBe('verify_profile');
    expect(fiscalPolicy(scope, { ...sale, model: 'unknown' }, profile, now).kind).toBeNull();
  });

  it('requires a published source and balanced integer CLP components without rounding large amounts', () => {
    for (const changes of [{ ready: false }, { currency: 'USD' }, { taxMinor: null }, { netMinor: '-1' },
      { taxMinor: '19.0' }, { totalMinor: '9007199254740993', netMinor: '9007199254740992', taxMinor: '0' }]) {
      const item = { ...sale, ...changes };
      const blocked = fiscalPolicy(scope, item, profile, now);
      expect(blocked.reason).toBe('reconcile_source');
      expect(fiscalProof(scope, item, blocked, body, receipt, now)).toBeNull();
    }
  });

  it('allows attested timely issuance even when accounting reconciles it later', () => {
    const later = new Date('2026-12-14T15:00:00Z');
    const overdue = fiscalPolicy(scope, sale, profile, later);
    expect(overdue.reason).toBe('reconcile_overdue');
    const proof = fiscalProof(scope, sale, overdue, body, { ...receipt, raw: 'secret' }, later);
    expect(proof?.issuedAt).toBe('2026-12-12T14:00:00.000Z');
    expect(proof).not.toHaveProperty('raw');
    for (const issuedAt of ['2026-12-12T12:59:59Z', '2026-12-13T13:00:01Z', '2026-02-30T14:00:00Z']) {
      expect(fiscalProof(scope, sale, overdue, { ...body, issuedAt },
        { ...receipt, issuedAt, deliveredAt: issuedAt }, later)).toBeNull();
    }
  });

  it('rejects unverified, cross-store, wrong-value and undelivered receipts', () => {
    expect(fiscalProof(scope, sale, policy, body, null, now)).toBeNull();
    for (const changes of [{ businessId: randomUUID() }, { storeId: randomUUID() }, { orderId: randomUUID() },
      { environment: 'test' }, { issuerTaxId: 'LAB-B' }, { kind: 'voucher' }, { currency: 'USD' }, { totalMinor: '120' },
      { folio: '012' }, { externalReference: 'payment' }, { evidenceReference: 'other' }, { netMinor: '99' },
      { taxMinor: '20' }, { refundId: randomUUID() }, { deliveredAt: undefined },
      { deliveredAt: '2026-12-12T13:59:59Z' }, { deliveredAt: '2026-12-12T15:00:01Z' }]) {
      expect(fiscalProof(scope, sale, policy, body, { ...receipt, ...changes }, now)).toBeNull();
    }
  });

  for (const voucher of [false, true]) {
    const model = voucher ? 'verified_voucher' : 'always_receipt';
    const config = { ...profile, model };
    const refundId = randomUUID();
    const original = { ...sale, model };
    const adjustment = {
      ...original, obligationId: refundId, refundId, baseDocumentId: randomUUID(), baseIssuer: profile.issuerTaxId,
      baseIssuedAt: new Date('2026-12-12T13:30:00Z'),
    };
    const identity = voucher ? { folio: undefined, externalReference: 'operator' } : { folio: '13' };
    it('keeps the original and adjustment distinct for ' + model, () => {
      const rules = fiscalPolicy(scope, original, config, now);
      expect(rules.reason).toBe(voucher ? 'verify_voucher' : null);
      if (voucher) expect(fiscalProof(scope, original, rules, body, receipt, now)).toBeNull();
      const correction = fiscalPolicy(scope, adjustment, config, now);
      const request: EcommerceFiscalDocumentDto = {
        ...body, refundId, ...identity, kind: voucher ? 'voucher_reversal' : 'credit_note',
      };
      const evidence = { ...receipt, ...request, baseDocumentId: adjustment.baseDocumentId };
      expect(fiscalProof(scope, adjustment, correction, request, evidence, now)?.kind).toBe(request.kind);
      expect(fiscalProof(scope, adjustment, correction, request,
        { ...evidence, baseDocumentId: randomUUID() }, now)).toBeNull();
      for (const changes of [{ baseDocumentId: null }, { baseIssuer: 'LAB-B' }, { baseIssuedAt: null }]) {
        expect(fiscalPolicy(scope, { ...adjustment, ...changes }, config, now).reason).toBe('verify_original');
      }
    });
  }

  it('requires a fiscal reference, timezone and issuer in the lab contract', () => {
    const dto = (changes: object) => Object.assign(new EcommerceFiscalDocumentDto(), body, changes);
    expect(validateSync(dto({}))).toHaveLength(0);
    for (const changes of [{ folio: undefined }, { folio: '0001' }, { issuerTaxId: 'real' },
      { issuedAt: '2026-12-12T14:00:00' }, { issuedAt: '2026-02-30T14:00:00Z' },
      { evidenceReference: 'https://host.invalid' }, { kind: 'credit_note' }, { kind: 'voucher' }]) {
      expect(validateSync(dto(changes)).length).toBeGreaterThan(0);
    }
  });
});
