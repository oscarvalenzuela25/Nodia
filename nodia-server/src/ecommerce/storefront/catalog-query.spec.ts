import { describe, expect, it } from 'vitest';
import {
  decodeCatalogCursor, encodeCatalogCursor, readCatalogQuery, type CatalogPosition, type CursorQuery,
} from './catalog-query.js';

describe('public catalog query', () => {
  it('keeps numbered pages separate from bounded interactive searches', () => {
    expect(readCatalogQuery({ page: '2', category: 'bebidas' })).toEqual({ page: 2, category: 'bebidas' });
    expect(readCatalogQuery({ q: '  café   molido  ', limit: '48' })).toMatchObject({
      q: 'café molido', limit: 48, sort: 'relevance',
    });
    expect(readCatalogQuery({})).toMatchObject({ limit: 24, sort: 'title' });
  });

  it('normalizes repeated facet keys in either representation the query layer supports', () => {
    const expected = { discovery: true, collection: 'para-la-once',
      filters: [['marca', ['campo-claro', 'valle-seco']], ['presentacion', ['volumen-1000']]] };
    expect(readCatalogQuery({
      collection: 'para-la-once',
      f: { presentacion: 'volumen-1000', marca: ['valle-seco', 'campo-claro', 'campo-claro'] },
    })).toMatchObject(expected);
    expect(readCatalogQuery({
      collection: 'para-la-once', 'f.marca': ['campo-claro', 'valle-seco'], 'f.presentacion': 'volumen-1000',
    })).toMatchObject(expected);
    expect(readCatalogQuery({ page: '1', collection: 'para-la-once' })).toMatchObject({
      page: 1, discovery: true, collection: 'para-la-once', filters: [],
    });
  });

  const invalidFilters = [
    { page: '0' }, { page: '1', q: 'café' }, { page: '1', sort: 'newest' }, { businessId: 'foreign' },
    { q: ['café', 'pan'] }, { q: 'a' }, { q: 'b'.repeat(121) }, { limit: '49' },
    { category: 'bebi/das' }, { sort: 'relevance' }, { q: 'ca\nfe' },
    { discovery: '0' }, { discovery: true }, { category: 'bebidas', collection: 'para-la-once' },
    { page: '1', f: { marca: 'campo-claro' } }, { 'f.marca': 'campo-claro', f: { marca: 'valle-seco' } },
    { f: { marca: { value: 'campo-claro' } } }, { f: { marca: [] } }, { f: { marca: ['campo-claro', ''] } },
    { f: { marca: Array(13).fill('campo-claro') } },
  ];
  for (const filters of invalidFilters) {
    it(`rejects invalid catalog filters ${JSON.stringify(filters)}`, () => {
      expect(() => readCatalogQuery(filters)).toThrow(expect.objectContaining({
        response: expect.objectContaining({ code: 'INVALID_CATALOG_FILTER' }),
      }));
    });
  }
});

describe('public catalog cursors', () => {
  const secret = 'be'.repeat(32);
  const scope = { storeId: '3a064d66-025a-4e31-ab06-cdc54ecff0f2', catalogRevision: '9' };
  const position = [0.1, 'cafe', '2026-12-10T16:25:29.033002Z', 'f0863474-03e2-4e86-bd6d-e77e0cc0b8fd'] satisfies CatalogPosition;
  const query: CursorQuery = { q: 'café', sort: 'relevance', limit: 24 };
  const cursor = encodeCatalogCursor(scope, query, position, secret);

  it('round-trips a deterministic ordering key, including microseconds', () => {
    expect(decodeCatalogCursor(scope, { ...query, cursor }, secret)).toEqual(position);
  });

  it('rejects a token from another store, filter or signature', () => {
    const [payload, signature] = cursor.split('.');
    const invalid = expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_CURSOR' }) });
    expect(() => decodeCatalogCursor({ ...scope, storeId: position[3] }, { ...query, cursor }, secret)).toThrow(invalid);
    expect(() => decodeCatalogCursor(scope, { ...query, q: 'pan', cursor }, secret)).toThrow(invalid);
    expect(() => decodeCatalogCursor(scope, { ...query, cursor: payload + '.' + 'A'.repeat(signature.length) }, secret))
      .toThrow(invalid);
  });

  it('asks for a restart when a signed cursor refers to a previous revision', () => {
    expect(() => decodeCatalogCursor({ ...scope, catalogRevision: '10' }, { ...query, cursor }, secret)).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ code: 'CATALOG_CHANGED' }) }),
    );
  });

  it('binds a collection cursor to its normalized filters and editorial position', () => {
    const normalized: CursorQuery = { ...query, discovery: true, collection: 'para-la-once',
      filters: [['marca', ['campo-claro', 'valle-seco']]] };
    const selected: CatalogPosition = [...position, 2];
    const token = encodeCatalogCursor(scope, normalized, selected, secret);
    expect(decodeCatalogCursor(scope, { ...normalized, cursor: token }, secret)).toEqual(selected);
    expect(() => decodeCatalogCursor(scope, { ...normalized, collection: 'otra', cursor: token }, secret))
      .toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_CURSOR' }) }));
    expect(() => decodeCatalogCursor(scope, { ...normalized, filters: [], cursor: token }, secret))
      .toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_CURSOR' }) }));
  });
});
