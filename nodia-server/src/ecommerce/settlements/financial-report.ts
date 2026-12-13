import { serializeCatalogCell } from '../catalog-transfer/catalog-csv.js';
import type { FinancialReportQueryDto, FinancialSummaryDto } from '../dto/financial-report.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { exportRows, reportFacts, summarizeRows } from './financial-report-query.js';

const exportLimit = 5000;
const columns = ['source', 'kind', 'orderNumber', 'occurredAt', 'postedAt', 'currency',
  'amount', 'fee', 'withholding', 'net', 'matchKind', 'entryKey', 'batchId'] as const;
type ExportRow = Record<typeof columns[number], string | null>;
const signedAmounts = new Set<string>(['net', 'amount']);

type Group = {
  source: 'web' | 'settlement'; kind: string; count: number; amount: string;
  fees: number; fee: string | null; withholdings: number; withholding: string | null;
  nets: number; net: string | null;
};
type SummaryRow = { asOf: string; groups: Group[] };

function exportExceeded(): never {
  throw ecommerceError(422, 'FINANCIAL_EXPORT_LIMIT', 'financial_export_limit');
}

export function checkFinancialWindow(query: FinancialReportQueryDto, csv: boolean) {
  const span = Date.parse(query.to) - Date.parse(query.from);
  if (!Number.isFinite(span) || span <= 0) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  if (csv && span > 31 * 86400000) exportExceeded();
  if (span > 93 * 86400000) throw ecommerceError(422, 'FINANCIAL_REPORT_LIMIT', 'financial_report_limit');
}

export function financialCsv(rows: ExportRow[]) {
  if (rows.length > exportLimit) exportExceeded();
  const values = rows.map(row => columns.map(column => {
    const value = row[column];
    // Only signed integer columns can begin with an unescaped minus sign.
    if (signedAmounts.has(column) && value !== null && /^-\d+$/.test(value)) return value;
    return serializeCatalogCell(value);
  }).join(','));
  return [columns.join(','), ...values, ''].join('\r\n');
}

export function summarizeFinance(query: FinancialReportQueryDto, timeZone: string | null,
  { asOf, groups }: SummaryRow): FinancialSummaryDto {
  const { from, to, currency, axis } = query;
  const posted = axis === 'settlementsPosted';
  const movements = groups.filter(g => g.source === 'settlement' && g.kind !== 'payout');
  const count = movements.reduce((n, g) => n + g.count, 0);
  const metric = (source: Group['source'], kind: string) => {
    const row = groups.find(g => g.source === source && g.kind === kind);
    if (row) return { count: row.count, amount: row.amount };
    // Zero is meaningful for a measured population. Outside that population,
    // or without any statement, there is no monetary observation.
    const measured = source === 'web' ? !posted && (kind !== 'order' || axis === 'ordersCreated')
      : kind !== 'payout' && count > 0;
    return { count: 0, amount: measured ? '0' : null };
  };
  const captures = metric('web', 'capture');
  const refunds = metric('web', 'refund');
  const settlementCaptures = metric('settlement', 'capture');
  const settlementRefunds = metric('settlement', 'refund');
  // The relation only includes exact matches for a local cohort. A partial
  // statement cannot establish total fees for the remaining web payments.
  const covered = posted || (captures.count === settlementCaptures.count && refunds.count === settlementRefunds.count);
  function observed(field: 'fee' | 'withholding' | 'net', counter: 'fees' | 'withholdings' | 'nets') {
    const known = movements.reduce((n, g) => n + g[counter], 0);
    const total = covered && known > 0 && known === count
      ? movements.reduce((amount, g) => amount + BigInt(g[field]!), 0n).toString() : null;
    return { count: known, amount: total };
  }
  const principal = movements.reduce((sum, g) =>
    sum + (g.kind === 'refund' || g.kind === 'reversal' ? -BigInt(g.amount) : BigInt(g.amount)), 0n);
  return {
    from, to, asOf, timeZone, currency, axis, orders: metric('web', 'order'),
    captures, refunds, pendingPayments: metric('web', 'pendingPayment'), pendingRefunds: metric('web', 'pendingRefund'),
    settlements: { count, amount: count ? principal.toString() : null }, settlementCaptures, settlementRefunds,
    reversals: metric('settlement', 'reversal'), adjustments: metric('settlement', 'adjustment'),
    fees: observed('fee', 'fees'), withholdings: observed('withholding', 'withholdings'), net: observed('net', 'nets'),
    payouts: metric('settlement', 'payout'),
  };
}

export function financialReport(scope: EcommerceStoreTransaction, query: FinancialReportQueryDto,
  csv: true): Promise<string>;
export function financialReport(scope: EcommerceStoreTransaction, query: FinancialReportQueryDto,
  csv: false): Promise<FinancialSummaryDto>;
export function financialReport(scope: EcommerceStoreTransaction, query: FinancialReportQueryDto,
  csv: boolean): Promise<FinancialSummaryDto | string>;
export async function financialReport(scope: EcommerceStoreTransaction, query: FinancialReportQueryDto, csv: boolean) {
  checkFinancialWindow(query, csv);
  const params = [scope.businessId, scope.store.id, query.from, query.to, query.currency];
  const facts = reportFacts(query.axis);
  if (csv) {
    const rows = await scope.manager.query<ExportRow[]>(facts + exportRows, [...params, exportLimit + 1]);
    return financialCsv(rows);
  }
  const [summary] = await scope.manager.query<SummaryRow[]>(facts + summarizeRows, params);
  return summarizeFinance(query, scope.store.time_zone, summary);
}
