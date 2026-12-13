import { describe, expect, it } from 'vitest';
import { parseStatement, statementHeader } from './statement.js';

const connectionId = 'fb88d3dd-a3c9-4f58-9323-ba13fbf37101';
const origin = '2026-04-04T23:30:00-03:00';
const occurredAt = '2026-04-04T23:30:00-04:00';
const end = '2026-04-05T00:00:00-04:00';
const postedAt = '2026-04-06T09:20:12.04-04:00';
const sample = { connectionId, environment: 'lab', windowFrom: origin, windowTo: end, batchId: 'APR-5', entryKey: 'E:1',
  kind: 'capture', providerId: 'pi_1', currency: 'CLP', amount: '4490', fee: '0', withholding: '', net: '', occurredAt, postedAt };
const row = (fields: Partial<typeof sample> = {}) => Object.values({ ...sample, ...fields }).join(',');
const read = (...lines: string[]) => parseStatement(Buffer.from([statementHeader, ...lines].join('\n')), 'lab-v1', connectionId);

function entries(...lines: string[]) {
  const result = read(...lines);
  if (!result.ok) throw new Error(result.error);
  return result.rows;
}

describe('synthetic settlement file', () => {
  it('preserves the civil offset, unknown components, genuine zero and later posting date', () => {
    const batch = read(row(), row({ occurredAt: origin }), row({ occurredAt: end }));
    expect(batch).toMatchObject({ ok: true, windowFrom: '2026-04-05T02:30:00.000Z', windowTo: '2026-04-05T04:00:00.000Z',
      rows: [
        { line: 2, entry: { fee: '0', withholding: null, net: null, occurredAt: '2026-04-05T03:30:00.000Z',
          postedAt: '2026-04-06T13:20:12.040Z' } },
        { line: 3, entry: { occurredAt: '2026-04-05T02:30:00.000Z' } },
        { line: 4, entry: null, error: 'INVALID_DATE' },
      ] });
  });

  it('identifies the same fact across quoting, BOM, offset and overlapping reports without combining distinct facts', () => {
    const [a, b, c] = entries(row(), row({ net: '0' }), row({ entryKey: 'E:2' }));
    const quoted = row({ connectionId: connectionId.toUpperCase(), occurredAt: '2026-04-05T03:30:00Z',
      windowTo: '2026-04-10T00:00:00Z' }).split(',').map(value => '"' + value + '"').join(',');
    const next = parseStatement(Buffer.from('\uFEFF' + statementHeader + '\r\n' + quoted + '\r\n'), 'lab-v1', connectionId);
    expect(next).toMatchObject({ ok: true, rows: [{ fingerprint: a.fingerprint }] });
    expect(new Set([a.fingerprint, b.fingerprint, c.fingerprint]).size).toBe(3);
  });

  it('preserves signed minor units, reported differences, foreign currencies and unattributed payouts', () => {
    const rows = entries(row({ amount: '9223372036854775807', net: '0', withholding: '0' }),
      row({ kind: 'refund', currency: 'USD', amount: '23', net: '-24' }),
      row({ kind: 'adjustment', amount: '-2' }), row({ kind: 'payout', providerId: '', fee: '' }));
    expect(rows.map(item => item.entry)).toMatchObject([
      { amount: '9223372036854775807', net: '0' }, { amount: '23', currency: 'USD', net: '-24' },
      { amount: '-2' }, { providerId: null, fee: null, withholding: null, net: null },
    ]);
  });

  it('isolates invalid rows without returning supplied content or changing line numbers', () => {
    const rows = entries(row({ providerId: 'sensitive@example.invalid' }), row({ kind: 'reversal', amount: '-20' }),
      row({ amount: '0' }), row({ fee: '-1' }), row({ withholding: '0.1' }), row({ net: '1e5' }),
      row({ amount: '9223372036854775808' }), row({ net: '-9223372036854775809' }),
      row({ postedAt: '2026-02-29T01:00:00Z' }), row({ postedAt: '2026-04-05T00:00:00' }),
      row({ currency: 'clp' }), row({ kind: 'sale' }), row() + ',extra', row());
    expect(rows[0].error).toBe('INVALID_REFERENCE');
    expect(JSON.stringify(rows)).not.toContain('sensitive');
    expect(rows.slice(1, 8).every(item => item.error === 'INVALID_AMOUNT' && item.entry === null)).toBe(true);
    expect(rows.slice(8).map(item => item.error)).toEqual([
      'INVALID_DATE', 'INVALID_DATE', 'INVALID_CURRENCY', 'INVALID_KIND', 'INVALID_COLUMNS', null,
    ]);
    expect(rows.at(-1)?.line).toBe(15);
  });

  it('suspends the entire file for unknown schema, failed decoding or a second scope or window', () => {
    const file = Buffer.from(statementHeader + '\n' + row());
    expect(parseStatement(file, 'lab-v2', connectionId)).toEqual({ ok: false, error: 'UNKNOWN_FORMAT' });
    expect(parseStatement(Buffer.from(file.toString().replace('net,', 'gross,')), 'lab-v1', connectionId))
      .toEqual({ ok: false, error: 'UNKNOWN_FORMAT' });
    expect(parseStatement(Buffer.concat([file, Buffer.from([0xff])]), 'lab-v1', connectionId))
      .toEqual({ ok: false, error: 'INVALID_UTF8' });
    expect(read(row(), row({ environment: 'live' }))).toEqual({ ok: false, error: 'SCOPE_MISMATCH' });
    expect(read(row(), row({ connectionId: '377de2bd-1750-4cf5-837b-d62d92ebb637' })))
      .toEqual({ ok: false, error: 'SCOPE_MISMATCH' });
    expect(read(row(), row({ windowFrom: occurredAt }))).toEqual({ ok: false, error: 'INVALID_WINDOW' });
    expect(read(row({ windowTo: origin }))).toEqual({ ok: false, error: 'INVALID_WINDOW' });
    expect(read(row({ windowTo: '2026-08-01T00:00:00Z' }))).toEqual({ ok: false, error: 'INVALID_WINDOW' });
    expect(read(row() + '"', row())).toEqual({ ok: false, error: 'INVALID_CSV' });
  });

  it('caps bytes before decode and rows before parsing transactions', () => {
    expect(read()).toEqual({ ok: false, error: 'EMPTY_STATEMENT' });
    expect(parseStatement(Buffer.alloc(1048577), 'lab-v1', connectionId)).toEqual({ ok: false, error: 'FILE_TOO_LARGE' });
    const lines = Array.from({ length: 2000 }, () => row());
    expect(entries(...lines)).toHaveLength(2000);
    expect(read(...lines, row())).toEqual({ ok: false, error: 'TOO_MANY_ROWS' });
  });
});
