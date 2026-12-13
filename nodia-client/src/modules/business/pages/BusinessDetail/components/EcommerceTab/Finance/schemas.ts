import { z } from "zod";

const instant = z.iso.datetime({ offset: true });
const version = z.string().regex(/^[1-9]\d{0,18}$/);
const id = z.uuid();
const cursor = z.string().min(1).max(256).nullable();
const currencyCode = z.string().regex(/^[A-Z]{3}$/);
const amount = z.string().regex(/^-?\d+$/);
const count = z.number().int().nonnegative();
const status = z.enum(["queued", "parsing", "applied", "applied_with_issues", "failed"]);
const match = z.enum(["matched", "unmatched_provider", "unmatched_local", "amount_mismatch",
  "currency_mismatch", "unverified", "duplicate"]);
const statementKind = z.enum(["capture", "refund", "reversal", "adjustment", "payout"]);
const caseStatus = z.enum(["open", "resolved"]);
export const decisions = ["reobserve", "verified_match", "external_resolution"] as const;
const decision = z.enum(decisions);
const settlementReceipt = z.object({ importId: id, version, status });
export { settlementReceipt };
export type SettlementReceipt = z.infer<typeof settlementReceipt>;

export const settlementAccounts = z.object({ items: z.array(z.object({
  connectionId: id,
  environment: z.literal("lab"),
  provider: z.literal("fintoc"),
  formatVersion: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/),
  maxBytes: count.positive(),
})) });
export type SettlementAccount = z.infer<typeof settlementAccounts>["items"][number];

const settlementImport = settlementReceipt.extend({
  connectionId: id,
  environment: z.literal("lab"),
  source: z.literal("lab_csv"),
  createdAt: instant,
  finishedAt: instant.nullable(),
  windowFrom: instant.nullable(),
  windowTo: instant.nullable(),
  formatVersion: z.string(),
  detectedVersion: z.string().nullable(),
  counts: z.object({ rows: count, matched: count, invalid: count, issues: count, duplicates: count, unmatchedLocal: count }).nullable(),
  currencies: z.array(currencyCode).nullable(),
  error: z.string().nullable(),
});
export type SettlementImport = z.infer<typeof settlementImport>;

const statementRow = z.object({
  line: z.number().int().positive(),
  matchKind: match,
  error: z.string().nullable(),
  batchId: z.string().nullable(),
  entryKey: z.string().nullable(),
  kind: statementKind.nullable(),
  currency: currencyCode.nullable(),
  amount: amount.nullable(),
  fee: amount.nullable(),
  withholding: amount.nullable(),
  net: amount.nullable(),
  occurredAt: instant.nullable(),
  postedAt: instant.nullable(),
});
export type StatementRow = z.infer<typeof statementRow>;

export const settlementDetail = settlementImport.extend({ items: z.array(statementRow), nextCursor: cursor });
export const settlementPage = z.object({ items: z.array(settlementImport), nextCursor: cursor });

export const caseKinds = ["unmatched_provider", "unmatched_local", "amount_mismatch", "currency_mismatch", "unverified", "duplicate"] as const;
export const reconciliationStatuses = caseStatus.options;
const reconciliationCase = z.object({
  caseId: id,
  version,
  status: caseStatus,
  caseKind: z.enum(caseKinds),
  createdAt: instant,
  orderNumber: version.nullable(),
  importId: id,
  connectionId: id,
  environment: z.literal("lab"),
  line: z.number().int().positive().nullable(),
  kind: statementKind.nullable(),
  expectedAmount: amount.nullable(),
  expectedCurrency: currencyCode.nullable(),
  observedAmount: amount.nullable(),
  observedCurrency: currencyCode.nullable(),
  lastObservation: match.nullable(),
  entryKey: z.string().nullable(),
  batchId: z.string().nullable(),
  error: z.string().nullable(),
  attempt: z.object({
    id,
    state: z.enum(["queued", "ready", "launched", "uncertain", "confirmed", "failed", "expired", "attention_required"]),
    capturedAt: instant.nullable(),
    amount: amount.nullable(),
    currency: currencyCode.nullable(),
  }).nullable(),
  latestDecision: z.object({
    decision, reason: z.string(), evidenceReference: z.string().nullable(), observedAt: instant,
  }).nullable(),
});
export type ReconciliationCase = z.infer<typeof reconciliationCase>;
export const reconciliationPage = z.object({ items: z.array(reconciliationCase), nextCursor: cursor });
export const resolutionReceipt = reconciliationCase.pick({ caseId: true, version: true, status: true });
export const ledgerReference = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,131}$/;
export const orderNumber = version.refine(value => /^\d+$/.test(value) && BigInt(value) <= 9223372036854775807n);

export const resolutionFields = z.object({
  decision,
  reason: z.string().trim().min(1, "business:ecommerce.invalid_input").max(500, "business:ecommerce.invalid_input")
    .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u, "business:ecommerce.invalid_input"),
  evidenceReference: z.string().trim(),
}).superRefine(({ decision, evidenceReference }, context) => {
  if ((!evidenceReference && decision !== "reobserve")
      || (evidenceReference && !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(evidenceReference))) {
    context.addIssue({ code: "custom", path: ["evidenceReference"], message: "business:ecommerce.finance_reference_invalid" });
  }
});
export type ResolutionFields = z.infer<typeof resolutionFields>;

export const axes = ["ordersCreated", "paymentsOccurred", "settlementsPosted"] as const;
export const reportCurrency = "CLP";
export type ReportCriteria = { axis: typeof axes[number]; currency: typeof reportCurrency; from: string; to: string };
const metric = z.object({ count, amount: amount.nullable() });

export const financialSummary = z.object({
  from: instant, to: instant, asOf: instant, timeZone: z.string().nullable(), axis: z.enum(axes), currency: z.literal(reportCurrency),
  orders: metric, captures: metric, refunds: metric, pendingPayments: metric, pendingRefunds: metric,
  settlements: metric, settlementCaptures: metric, settlementRefunds: metric, reversals: metric, adjustments: metric,
  fees: metric, withholdings: metric, net: metric, payouts: metric,
});
export type FinancialSummary = z.infer<typeof financialSummary>;
