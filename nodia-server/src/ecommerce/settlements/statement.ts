import { isISO8601, isUUID } from 'class-validator';
import { ecommerceDigest } from '../ecommerce-command.js';

// Synthetic contract only. Each field is a single token, optionally quoted.
// This profile has no free text, embedded delimiters or multiline records.
export const statementFormat = 'lab-v1';
export const statementLimits = { maxBytes: 1024 * 1024, maxRows: 2000 } as const;
export const statementHeader = 'connectionId,environment,windowFrom,windowTo,batchId,entryKey,kind,providerId,' +
  'currency,amount,fee,withholding,net,occurredAt,postedAt';
const width = statementHeader.split(',').length;
const reference = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,131}$/;
const kinds = ['capture', 'refund', 'reversal', 'adjustment', 'payout'] as const;
const timestamp = /^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/;

export interface StatementEntry {
  batchId: string;
  entryKey: string;
  kind: typeof kinds[number];
  providerId: string | null;
  currency: string;
  amount: string;
  fee: string | null;
  withholding: string | null;
  net: string | null;
  occurredAt: string;
  postedAt: string;
}

type RowError = 'INVALID_COLUMNS' | 'INVALID_REFERENCE' | 'INVALID_KIND' | 'INVALID_CURRENCY' |
  'INVALID_AMOUNT' | 'INVALID_DATE';
type RowResult = { entry: StatementEntry; error: null } | { entry: null; error: RowError };
export type StatementRow = { line: number; fingerprint: string } & RowResult;
type StatementResult = { ok: false; error: string } |
  { ok: true; windowFrom: string; windowTo: string; rows: StatementRow[] };

function instant(value: string): string | null {
  if (!timestamp.test(value) || !isISO8601(value, { strict: true })) return null;
  const utc = new Date(value).toISOString();
  return utc.length === 24 ? utc : null;
}

function minorUnits(value: string, signed: boolean) {
  if (!/^(?:0|-?[1-9]\d{0,18})$/.test(value)) return false;
  const units = BigInt(value);
  return units >= (signed ? -9223372036854775808n : 0n) && units <= 9223372036854775807n;
}

function parseRow(cells: string[], from: string, to: string): RowResult {
  if (cells.length !== width) return { entry: null, error: 'INVALID_COLUMNS' };
  const [, , , , batchId, entryKey, rawKind, providerId, currency, amount, fee, withholding, net, occurred, posted] = cells;
  if (!reference.test(batchId) || !reference.test(entryKey) || (providerId && !reference.test(providerId)))
    return { entry: null, error: 'INVALID_REFERENCE' };
  const kind = kinds.find(value => value === rawKind);
  if (!kind) return { entry: null, error: 'INVALID_KIND' };
  if (!/^[A-Z]{3}$/.test(currency)) return { entry: null, error: 'INVALID_CURRENCY' };
  if (!minorUnits(amount, kind === 'adjustment') || (kind !== 'adjustment' && amount === '0')
      || (fee && !minorUnits(fee, false)) || (withholding && !minorUnits(withholding, false))
      || (net && !minorUnits(net, true))) return { entry: null, error: 'INVALID_AMOUNT' };
  const occurredAt = instant(occurred);
  const postedAt = instant(posted);
  if (!occurredAt || !postedAt || occurredAt < from || occurredAt >= to)
    return { entry: null, error: 'INVALID_DATE' };
  // Preserve the reported net even when it disagrees with the components.
  return { error: null, entry: {
    batchId, entryKey, kind, providerId: providerId || null, currency, amount, fee: fee || null,
    withholding: withholding || null, net: net || null, occurredAt, postedAt,
  } };
}

function fields(line: string) {
  const cells = line.split(',', width + 1);
  for (let index = 0; index < cells.length; index++) {
    const cell = cells[index];
    if (!cell.includes('"')) continue;
    if (!/^"[^"]*"$/.test(cell)) return null;
    cells[index] = cell.slice(1, -1);
  }
  return cells;
}

export function parseStatement(file: Buffer, formatVersion: string, connectionId: string): StatementResult {
  if (formatVersion !== statementFormat) return { ok: false, error: 'UNKNOWN_FORMAT' };
  if (file.byteLength > statementLimits.maxBytes) return { ok: false, error: 'FILE_TOO_LARGE' };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(file);
  } catch {
    return { ok: false, error: 'INVALID_UTF8' };
  }
  const lines = text.split(/\r?\n/, statementLimits.maxRows + 3);
  if (lines.at(-1) === '') lines.pop();
  if (!lines.length) return { ok: false, error: 'EMPTY_STATEMENT' };
  if (fields(lines[0])?.join(',') !== statementHeader) return { ok: false, error: 'UNKNOWN_FORMAT' };
  if (lines.length === 1) return { ok: false, error: 'EMPTY_STATEMENT' };
  if (lines.length > statementLimits.maxRows + 1) return { ok: false, error: 'TOO_MANY_ROWS' };
  const rows: StatementRow[] = [];
  let windowFrom: string | undefined, windowTo: string | undefined;
  const account = connectionId.toLowerCase();
  for (let i = 1; i < lines.length; i++) {
    const cells = fields(lines[i]);
    if (!cells) return { ok: false, error: 'INVALID_CSV' };
    if (cells.length < 4) {
      rows.push({ line: i + 1, entry: null, error: 'INVALID_COLUMNS', fingerprint: ecommerceDigest(lines[i]) });
      continue;
    }
    const [id, environment, start, end] = cells;
    if (environment !== 'lab' || !isUUID(id) || id.toLowerCase() !== account)
      return { ok: false, error: 'SCOPE_MISMATCH' };
    const from = instant(start), to = instant(end);
    if (!from || !to || from >= to || Date.parse(to) - Date.parse(from) > 93 * 86400000 ||
        (windowFrom && (from !== windowFrom || to !== windowTo))) return { ok: false, error: 'INVALID_WINDOW' };
    windowFrom = from;
    windowTo = to;
    const result = parseRow(cells, from, to);
    const fingerprint = result.entry
      ? ecommerceDigest({ connectionId: account, environment, ...result.entry })
      : ecommerceDigest(lines[i]);
    rows.push({ line: i + 1, ...result, fingerprint });
  }
  if (!windowFrom || !windowTo) return { ok: false, error: 'INVALID_WINDOW' };
  return { ok: true, windowFrom, windowTo, rows };
}
