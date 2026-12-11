import { isUUID } from 'class-validator';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ecommerceError } from '../ecommerce-errors.js';

export const catalogPageSize = 24;
const allowedFilters = new Set(['page', 'category', 'q', 'limit', 'sort', 'cursor']);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const cursorPattern = /^[A-Za-z0-9_-]{8,2048}\.[A-Za-z0-9_-]{43}$/;
const positiveNumbers = /^[1-9]\d{0,14}$/;
const signedBigintLimit = 9223372036854775807n;

export type CatalogSort = 'title' | 'newest' | 'relevance';
export type CatalogQuery =
  | { page: number; category?: string }
  | { q?: string; category?: string; limit: number; sort: CatalogSort; cursor?: string };
export type CursorQuery = Extract<CatalogQuery, { limit: number }>;
export type CatalogPosition = [rank: number, title: string, publishedAt: string, id: string];

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function catalogSlug(value: unknown, limit = 120): value is string {
  return typeof value === 'string' && value.length <= limit && slugPattern.test(value);
}

export function catalogRevision(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9]\d{0,18})$/.test(value) && BigInt(value) <= signedBigintLimit;
}

export function invalidCatalogFilter() {
  return ecommerceError(400, 'INVALID_CATALOG_FILTER', 'invalid_catalog_filter');
}

function invalidCursor() {
  return ecommerceError(400, 'INVALID_CURSOR', 'invalid_catalog_cursor');
}

function positiveNumber(value: unknown): number {
  if (typeof value !== 'string' || !positiveNumbers.test(value)) throw invalidCatalogFilter();
  return Number(value);
}

export function readCatalogQuery(input: unknown): CatalogQuery {
  if (!record(input) || Object.keys(input).some(key => !allowedFilters.has(key))) throw invalidCatalogFilter();
  const { category, page, q: raw, limit, sort = raw === undefined ? 'title' : 'relevance', cursor } = input;
  if (category !== undefined && !catalogSlug(category)) throw invalidCatalogFilter();
  if (page !== undefined) {
    if ([raw, limit, input.sort, cursor].some(value => value !== undefined)) throw invalidCatalogFilter();
    return { page: positiveNumber(page), category };
  }

  let q: string | undefined;
  if (raw !== undefined) {
    if (typeof raw !== 'string' || raw.length > 480 || /[\p{Cc}\p{Cs}]/u.test(raw)) throw invalidCatalogFilter();
    q = raw.normalize('NFKC').trim().replace(/\s+/gu, ' ');
    if ([...q].length < 2 || [...q].length > 120) throw invalidCatalogFilter();
  }
  if (sort !== 'title' && sort !== 'newest' && (sort !== 'relevance' || !q)) throw invalidCatalogFilter();
  const size = limit === undefined ? catalogPageSize : positiveNumber(limit);
  if (size > 48) throw invalidCatalogFilter();
  if (cursor !== undefined && (typeof cursor !== 'string' || !cursorPattern.test(cursor))) throw invalidCursor();
  return { q, category, limit: size, sort, cursor };
}

function filterDigest(query: CursorQuery): string {
  return createHash('sha256').update(JSON.stringify([query.q ?? null, query.category ?? null, query.sort])).digest('base64url');
}

function signCursor(encoded: string, secret: string): Buffer {
  return createHmac('sha256', Buffer.from(secret, 'hex')).update('nodia:ecommerce:catalog-cursor:v1\0')
    .update(encoded).digest();
}

function catalogPosition(value: unknown): value is CatalogPosition {
  if (!Array.isArray(value) || value.length !== 4) return false;
  const [rank, title, publishedAt, id]: unknown[] = value;
  return typeof rank === 'number' && Number.isFinite(rank) && rank >= 0 &&
    typeof title === 'string' && title.length <= 640 &&
    typeof publishedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(publishedAt) &&
    typeof id === 'string' && isUUID(id);
}

export function encodeCatalogCursor(
  scope: { storeId: string; catalogRevision: string }, query: CursorQuery, position: CatalogPosition, secret: string,
): string {
  const encoded = Buffer.from(JSON.stringify([scope.storeId, scope.catalogRevision, filterDigest(query), position]))
    .toString('base64url');
  return encoded + '.' + signCursor(encoded, secret).toString('base64url');
}

export function decodeCatalogCursor(
  scope: { storeId: string; catalogRevision: string }, query: CursorQuery, secret: string,
): CatalogPosition | undefined {
  if (!query.cursor) return undefined;
  const [encoded, signature] = query.cursor.split('.');
  const signed = Buffer.from(signature, 'base64url');
  if (signed.length !== 32 || !timingSafeEqual(signed, signCursor(encoded, secret))) throw invalidCursor();

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }
  if (!Array.isArray(payload) || payload.length !== 4) throw invalidCursor();
  const [storeId, revision, filters, position]: unknown[] = payload;
  if (storeId !== scope.storeId || filters !== filterDigest(query) || !catalogRevision(revision) ||
      !catalogPosition(position)) throw invalidCursor();
  if (revision !== scope.catalogRevision) throw ecommerceError(409, 'CATALOG_CHANGED', 'catalog_changed');
  return position;
}
