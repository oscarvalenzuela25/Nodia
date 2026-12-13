import { isUUID } from 'class-validator';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ecommerceError } from '../ecommerce-errors.js';

export const catalogPageSize = 24;
const allowedFilters = new Set(['page', 'category', 'collection', 'q', 'limit', 'sort', 'cursor', 'discovery', 'f']);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const cursorPattern = /^[A-Za-z0-9_-]{8,2048}\.[A-Za-z0-9_-]{43}$/;
const positiveNumbers = /^[1-9]\d{0,14}$/;
const signedBigintLimit = 9223372036854775807n;
const facetKeyLimit = 12;
const facetValueLimit = 12;
const facetSelectionLimit = 32;

export type CatalogSort = 'title' | 'newest' | 'relevance';
export type CatalogFilters = [key: string, values: string[]][];
export type CatalogQuery = (
  | { page: number; category?: string }
  | { q?: string; category?: string; limit: number; sort: CatalogSort; cursor?: string }
) & { discovery?: true; collection?: string; filters?: CatalogFilters };
export type CursorQuery = Extract<CatalogQuery, { limit: number }>;
export type CatalogPosition = [rank: number, title: string, publishedAt: string, id: string, collectionPosition?: number];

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

export function readDiscoveryQuery(input: unknown): boolean {
  if (!record(input) || Object.keys(input).some(key => key !== 'discovery')) throw invalidCatalogFilter();
  return discoveryFlag(input.discovery);
}

function discoveryFlag(value: unknown): boolean {
  if (value !== undefined && value !== '1') throw invalidCatalogFilter();
  return value === '1';
}

function readFacetFilters(input: Record<string, unknown>): CatalogFilters {
  const flat = Object.entries(input).filter(([key]) => key.startsWith('f.'));
  if (input.f !== undefined && (!record(input.f) || flat.length > 0)) throw invalidCatalogFilter();
  // The HTTP query parser groups f.key under f. Flat keys are also accepted by internal callers.
  const entries = record(input.f) ? Object.entries(input.f) : flat.map(([key, value]) => [key.slice(2), value] as const);
  if (entries.length > facetKeyLimit || (input.f !== undefined && entries.length === 0)) throw invalidCatalogFilter();
  let total = 0;
  const filters: CatalogFilters = [];
  for (const [key, entry] of entries) {
    const values: unknown[] = Array.isArray(entry) ? Array.from(entry) : [entry];
    total += values.length;
    if (!catalogSlug(key, 96) || values.length === 0 || values.length > facetValueLimit || total > facetSelectionLimit ||
        !values.every((value): value is string => catalogSlug(value))) throw invalidCatalogFilter();
    filters.push([key, [...new Set(values)].sort()]);
  }
  return filters.sort(([left], [right]) => left < right ? -1 : left === right ? 0 : 1);
}

export function readCatalogQuery(input: unknown): CatalogQuery {
  if (!record(input) || Object.keys(input).some(key => !allowedFilters.has(key) && !key.startsWith('f.'))) {
    throw invalidCatalogFilter();
  }
  const { category, collection, page, q: raw, limit, sort = raw === undefined ? 'title' : 'relevance', cursor } = input;
  if ((category !== undefined && !catalogSlug(category)) ||
      (collection !== undefined && (!catalogSlug(collection) || category !== undefined))) throw invalidCatalogFilter();
  const filters = readFacetFilters(input);
  const discover = discoveryFlag(input.discovery) || collection !== undefined || filters.length > 0;
  const discovery = discover ? { discovery: true as const, collection, filters } : {};
  if (page !== undefined) {
    if (filters.length || [raw, limit, input.sort, cursor].some(value => value !== undefined)) throw invalidCatalogFilter();
    return { page: positiveNumber(page), category, ...discovery };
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
  return { q, category, limit: size, sort, cursor, ...discovery };
}

function filterDigest(query: CursorQuery): string {
  const base = [query.q ?? null, query.category ?? null, query.sort];
  return createHash('sha256').update(JSON.stringify(query.discovery
    ? [...base, query.collection ?? null, query.filters ?? []]
    : base)).digest('base64url');
}

function signCursor(encoded: string, secret: string): Buffer {
  return createHmac('sha256', Buffer.from(secret, 'hex')).update('nodia:ecommerce:catalog-cursor:v1\0')
    .update(encoded).digest();
}

function catalogPosition(value: unknown, collection: boolean): value is CatalogPosition {
  if (!Array.isArray(value) || value.length !== (collection ? 5 : 4)) return false;
  const [rank, title, publishedAt, id, position]: unknown[] = value;
  return typeof rank === 'number' && Number.isFinite(rank) && rank >= 0 &&
    typeof title === 'string' && title.length <= 640 &&
    typeof publishedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(publishedAt) &&
    typeof id === 'string' && isUUID(id) &&
    (!collection || (typeof position === 'number' && Number.isInteger(position) && position > 0 && position <= 2147483647));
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
      !catalogPosition(position, query.collection !== undefined)) throw invalidCursor();
  if (revision !== scope.catalogRevision) throw ecommerceError(409, 'CATALOG_CHANGED', 'catalog_changed');
  return position;
}

export function variantValues(value: unknown): { optionId: string; valueId: string }[] {
  if (!Array.isArray(value)) throw ecommerceError(503, 'CATALOG_UNAVAILABLE', 'catalog_unavailable');
  return value.map(item => {
    if (!record(item) || typeof item.optionId !== 'string' || !isUUID(item.optionId) ||
        typeof item.valueId !== 'string' || !isUUID(item.valueId)) throw ecommerceError(503, 'CATALOG_UNAVAILABLE', 'catalog_unavailable');
    return { optionId: item.optionId, valueId: item.valueId };
  });
}
