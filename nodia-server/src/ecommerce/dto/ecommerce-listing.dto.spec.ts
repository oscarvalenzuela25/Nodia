import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateEcommerceListingDto, ListEcommerceSkuCandidatesDto } from './ecommerce-listing.dto.js';

const valid = {
  businessId: '10000000-0000-4000-8000-000000000001',
  slug: 'vuelo',
  title: 'Vuelo sintético',
  options: [],
  variants: [{ productId: '1', values: [] }],
};

const errors = (overrides: Record<string, unknown>) =>
  validateSync(plainToInstance(CreateEcommerceListingDto, { ...valid, ...overrides }));

describe('catalog draft input boundaries', () => {
  it('counts variation selectors as PostgreSQL does at the title limit', () => {
    const travel = '\u2708\uFE0F';
    expect(errors({ title: travel.repeat(80) })).toEqual([]);
    expect(errors({ title: travel.repeat(81) })).toMatchObject([{ property: 'title' }]);
  });

  it('preserves an empty optional field without accepting non-text input', () => {
    expect(errors({ summary: '  ', descriptionMarkdown: 'Línea 1\r\nLínea 2' })).toEqual([]);
    expect(errors({ summary: false })).toMatchObject([{ property: 'summary' }]);
  });

  it('accepts bigint SKU IDs and rejects a cursor beyond the database range', () => {
    expect(errors({ variants: [{ productId: '9007199254740993', values: [] }] })).toEqual([]);
    expect(validateSync(plainToInstance(ListEcommerceSkuCandidatesDto, {
      businessId: valid.businessId, cursor: '9223372036854775808',
    }))).toMatchObject([{ property: 'cursor' }]);
  });
});
