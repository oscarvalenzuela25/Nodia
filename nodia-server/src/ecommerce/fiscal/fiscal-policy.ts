import { isISO8601 } from 'class-validator';
import { fiscalInstant, labIssuer, type EcommerceFiscalDocumentDto, type FiscalKind } from '../dto/fiscal.dto.js';

export interface FiscalScope {
  businessId: string;
  storeId: string;
}

export interface FiscalObligation {
  obligationId: string;
  captureId: string;
  refundId: string | null;
  createdAt: Date;
  currency: string;
  totalMinor: string;
  netMinor: string | null;
  taxMinor: string | null;
  model: string | null;
  revision: string | null;
  ready: boolean;
  baseDocumentId: string | null;
  baseIssuer: string | null;
  baseIssuedAt: Date | null;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validMinor(value: string | null): value is string {
  return typeof value === 'string' && /^(?:0|[1-9]\d{0,18})$/.test(value);
}

export function fiscalPolicy(scope: FiscalScope, item: FiscalObligation, profile: unknown, now: Date) {
  const kind: FiscalKind | null = item.model === 'always_receipt'
    ? item.refundId ? 'credit_note' : 'receipt'
    : item.model === 'verified_voucher' ? item.refundId ? 'voucher_reversal' : 'voucher' : null;
  if (!kind || !record(profile) || profile.businessId !== scope.businessId || profile.storeId !== scope.storeId
    || !item.revision?.trim() || profile.revision !== item.revision || profile.model !== item.model
    || typeof profile.issuerTaxId !== 'string' || !labIssuer.test(profile.issuerTaxId)
    || typeof profile.deadlineHours !== 'number' || !Number.isSafeInteger(profile.deadlineHours)
    || profile.deadlineHours <= 0) {
    return { kind, dueAt: null, issuer: null, reason: 'verify_profile' } as const;
  }

  const dueAt = new Date(item.createdAt.getTime() + profile.deadlineHours * 3600000);
  if (!Number.isFinite(dueAt.getTime())) {
    return { kind, dueAt: null, issuer: null, reason: 'verify_profile' } as const;
  }
  const issuer = profile.issuerTaxId;
  if (!item.ready || item.currency !== 'CLP' || !validMinor(item.netMinor) || !validMinor(item.taxMinor)
    || !validMinor(item.totalMinor) || item.totalMinor === '0'
    || BigInt(item.totalMinor) !== BigInt(item.netMinor) + BigInt(item.taxMinor)) {
    return { kind, dueAt, issuer, reason: 'reconcile_source' } as const;
  }
  if (item.refundId && (!item.baseDocumentId || item.baseIssuer !== issuer || !item.baseIssuedAt)) {
    return { kind, dueAt, issuer, reason: 'verify_original' } as const;
  }
  const reason = now > dueAt ? 'reconcile_overdue' : item.model === 'verified_voucher' ? 'verify_voucher' : null;
  return { kind, dueAt, issuer, reason } as const;
}

export function canRegisterFiscal(policy: ReturnType<typeof fiscalPolicy>) {
  return !!policy.dueAt && policy.reason !== 'reconcile_source' && policy.reason !== 'verify_original';
}

function instant(value: unknown) {
  if (typeof value !== 'string' || !fiscalInstant.test(value)
    || !isISO8601(value, { strict: true, strictSeparator: true })) return Number.NaN;
  return Date.parse(value);
}

// Compare only the attested fields. Never store an arbitrary issuer payload or locator URL.
export function fiscalProof(
  scope: FiscalScope & { orderId: string },
  item: FiscalObligation,
  policy: ReturnType<typeof fiscalPolicy>,
  body: EcommerceFiscalDocumentDto,
  evidence: unknown,
  now: Date,
) {
  if (!record(evidence) || !policy.dueAt || !canRegisterFiscal(policy)
    || body.businessId.toLowerCase() !== scope.businessId || body.kind !== policy.kind
    || body.issuerTaxId !== policy.issuer || body.totalMinor !== item.totalMinor
    || (body.refundId?.toLowerCase() ?? null) !== item.refundId) return null;

  const dte = body.kind === 'credit_note' || body.kind === 'receipt';
  if (dte ? !body.folio || body.externalReference !== undefined : !body.externalReference || body.folio !== undefined) {
    return null;
  }

  const issued = instant(body.issuedAt);
  const delivered = instant(evidence.deliveredAt);
  if (instant(evidence.issuedAt) !== issued || issued < item.createdAt.getTime()
    || (item.baseIssuedAt && issued < item.baseIssuedAt.getTime()) || issued > policy.dueAt.getTime()
    || !Number.isFinite(delivered) || delivered < issued || delivered > now.getTime()) return null;

  const expected = {
    businessId: scope.businessId, storeId: scope.storeId, orderId: scope.orderId, environment: 'lab',
    kind: body.kind, issuerTaxId: policy.issuer, currency: item.currency,
    totalMinor: item.totalMinor, netMinor: item.netMinor, taxMinor: item.taxMinor,
    folio: body.folio ?? null, externalReference: body.externalReference ?? null,
    evidenceReference: body.evidenceReference, refundId: item.refundId, baseDocumentId: item.baseDocumentId,
  };
  if (Object.entries(expected).some(([key, value]) => value !== (evidence[key] ?? null))) return null;
  return { ...expected, issuedAt: new Date(issued).toISOString(), deliveredAt: new Date(delivered).toISOString() };
}
