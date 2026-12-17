import { describe, expect, it } from 'vitest';
import {
  buildOcrInvoiceData,
  normalizeOcrProducts,
} from './ocr-confirmation-products.js';

const line = {
  invoice_code: '  SUP-7 ',
  name: ' Harina ',
  alias: ' Harina revisada ',
  alias_reviewed: true,
  cost_price: 440,
  quantity: 1.25,
};

const product = {
  code: ' CAT-7 ',
  name: 'Harina',
  alias: 'Harina revisada',
  cost_price: 440,
  cost_price_tax: 524,
  sale_price: 685,
  is_active: false,
};

const initial = { kind: 'create', line, product };
const update = {
  kind: 'update',
  line,
  product,
  product_id: '12',
  expected_version: 3,
};
const manual = {
  kind: 'manual_match',
  line,
  product_id: '15',
  expected_version: 4,
  changes: { code: null, sale_price: 684 },
};

describe('Reviewed product confirmation command', () => {
  it('keeps stock intent out of the legacy command shape and invoice quantity', () => {
    const [legacy] = normalizeOcrProducts([initial]);
    expect(Object.keys(legacy)).toEqual(['kind', 'line', 'product']);
    const [reviewed] = normalizeOcrProducts([{
      ...manual,
      changes: {},
      track_stock: true,
      stock_action: { mode: 'replace', quantity: 0 },
    }]);
    expect(reviewed).toMatchObject({
      changes: {},
      track_stock: true,
      stock_action: { mode: 'replace', quantity: 0 },
    });
    const invoice = buildOcrInvoiceData([reviewed], [{ id: '15', version: 5 }]);
    expect(invoice.extracted_items[0]).toMatchObject({ quantity: 1.25, selected_update_fields: [] });
    expect(invoice.extracted_items[0]).not.toHaveProperty('stock_action');
  });

  it.each([
    [4, 4, 16],
    [0.7, 3, 2.1],
    [0.0005, 2, 0.001],
    [1e-7, 1e7, 1],
    [1_073_741_823.5, 2, 2_147_483_647],
    [0, Number.MAX_VALUE, 0],
  ])('validates %s times %s exactly and keeps %s as stock only', (quantity, multiplier, expected) => {
    const [item] = normalizeOcrProducts([{
      ...initial,
      line: { ...line, quantity },
      line_stock_multiplier: multiplier,
      ocr_stock_multiplier: multiplier,
      stock_action: { mode: 'add', quantity: expected },
    }]);
    expect(item).toMatchObject({
      line_stock_multiplier: multiplier,
      ocr_stock_multiplier: multiplier,
      stock_action: { mode: 'add', quantity: expected },
    });
    expect(buildOcrInvoiceData([item], [{ id: '12', version: 1 }]).extracted_items[0]).toMatchObject({
      quantity, cost_price: 440,
    });
    expect(buildOcrInvoiceData([item], [{ id: '12', version: 1 }]).extracted_items[0])
      .not.toHaveProperty('line_stock_multiplier');
  });

  it.each([
    [4, 4, 15],
    [4, 4, undefined],
    [4, '4', 16],
    [4, 1, 4],
    [4, 0, 0],
    [4, -4, 16],
    [4, null, 16],
    [4, NaN, 16],
    [4, Infinity, 16],
    [0.0005, 3, 0.002],
    [1e300, 1e300, 2_147_483_647],
    [1_073_741_824, 2, 2_147_483_647],
  ])('rejects invalid stock conversion %s times %s into %s', (quantity, multiplier, amount) => {
    expect(() => normalizeOcrProducts([{
      ...initial,
      line: { ...line, quantity },
      line_stock_multiplier: multiplier,
      ...(amount === undefined ? {} : { stock_action: { mode: 'replace', quantity: amount } }),
    }])).toThrow('business:cash_invalid_command');
  });

  it('accepts a standalone preference even with tracking off and accepts an explicit clear on a manual match', () => {
    const [saved, cleared] = normalizeOcrProducts([
      { ...initial, track_stock: false, ocr_stock_multiplier: 4 },
      { ...manual, changes: {}, ocr_stock_multiplier: null },
    ]);
    expect(saved).toMatchObject({ track_stock: false, ocr_stock_multiplier: 4 });
    expect(saved).not.toHaveProperty('stock_action');
    expect(cleared).toMatchObject({ changes: {}, ocr_stock_multiplier: null });
    expect(cleared).not.toHaveProperty('line_stock_multiplier');
  });

  it('keeps explicit zero-stock permission and accepts a stock adjustment for new products', () => {
    const [created, reviewed] = normalizeOcrProducts([
      { ...initial, stock_action: { mode: 'add', quantity: 0.125 }, allow_zero_stock_sales: true },
      { ...manual, changes: {}, allow_zero_stock_sales: false },
    ]);
    expect(created).toMatchObject({
      stock_action: { mode: 'add', quantity: 0.125 },
      allow_zero_stock_sales: true,
    });
    expect(created).not.toHaveProperty('track_stock');
    expect(reviewed).toMatchObject({ changes: {}, allow_zero_stock_sales: false });
  });

  it('canonicalizes the preference independently from the invoice price intent', () => {
    const preference = { divisor: 12, fields: ['cost_price_tax', 'cost_price', 'sale_price'] };
    const [created, updated, cleared] = normalizeOcrProducts([
      { ...initial, ocr_price_division: preference },
      { ...update, product: { ...product, code: 'CAT-12' } },
      { ...manual, changes: {}, ocr_price_division: null },
    ]);
    expect(created.ocr_price_division).toEqual({
      divisor: 12,
      fields: ['sale_price', 'cost_price', 'cost_price_tax'],
    });
    expect(created).not.toHaveProperty('line_cost_divisor');
    expect(updated).not.toHaveProperty('ocr_price_division');
    expect(cleared).toMatchObject({ changes: {}, ocr_price_division: null });
    expect(buildOcrInvoiceData([cleared], [{ id: '15', version: 5 }]).extracted_items[0])
      .not.toHaveProperty('ocr_price_division');
  });

  it.each([
    undefined,
    { divisor: 1, fields: ['sale_price'] },
    { divisor: 0, fields: ['sale_price'] },
    { divisor: -12, fields: ['sale_price'] },
    { divisor: Infinity, fields: ['sale_price'] },
    { divisor: '12', fields: ['sale_price'] },
    { divisor: 12, fields: [] },
    { divisor: 12, fields: ['sale_price', 'sale_price'] },
    { divisor: 12, fields: ['offer_price'] },
    { divisor: 12, fields: ['cost_price'], target_product_id: '8' },
  ])('rejects an invalid saved division intent %#', (preference) => {
    expect(() => normalizeOcrProducts([{ ...initial, ocr_price_division: preference }]))
      .toThrow('business:cash_invalid_command');
  });

  it('normalizes canonical intent and keeps supplier code and fractional quantity in the invoice snapshot', () => {
    const items = normalizeOcrProducts([manual, initial]);
    expect(items[0]).toMatchObject({
      changes: { code: null, sale_price: 680 },
    });
    expect(items[1]).toMatchObject({
      product: { code: 'CAT-7', sale_price: 690, is_active: false },
    });
    expect(
      buildOcrInvoiceData(items, [
        { id: '15', version: 5 },
        { id: '60', version: 1 },
      ]),
    ).toEqual({
      items_count: 2,
      extracted_items: [
        {
          code: 'SUP-7',
          name: 'Harina',
          alias: 'Harina revisada',
          alias_reviewed: true,
          cost_price: 440,
          quantity: 1.25,
          is_update: true,
          matched_product_id: '15',
          selected_update_fields: ['code', 'sale_price'],
        },
        {
          code: 'SUP-7',
          name: 'Harina',
          alias: 'Harina revisada',
          alias_reviewed: true,
          cost_price: 440,
          quantity: 1.25,
          is_update: false,
        },
      ],
    });
    expect(
      normalizeOcrProducts([
        { ...update, product: { ...product, code: '   ' } },
      ]),
    ).toMatchObject([{ product: { code: null } }]);
  });

  it.each(['cost_price', 'cost_price_tax', 'sale_price', 'offer_price'])('rejects fractional %s in the commercial command', key => {
    expect(() => normalizeOcrProducts([{ ...initial, product: { ...product, [key]: 1250.9 } }])).toThrow();
  });

  it('preserves the purchase cost while saving the divided catalog cost for each item kind', () => {
    const division = { line_cost_divisor: 32 };
    const dividedProduct = { ...product, cost_price: 14 };
    const items = normalizeOcrProducts([
      { ...initial, ...division, product: dividedProduct },
      { ...update, ...division, product: { ...dividedProduct, code: 'CAT-12' } },
      { ...manual, ...division, changes: { cost_price: 14 } },
    ]);

    expect(items).toMatchObject([
      { ...division, kind: 'create', product: { cost_price: 14 } },
      { ...division, kind: 'update', product: { cost_price: 14 } },
      { ...division, kind: 'manual_match', changes: { cost_price: 14 } },
    ]);
    const invoice = buildOcrInvoiceData(items, [
      { id: '11', version: 1 },
      { id: '12', version: 4 },
      { id: '15', version: 5 },
    ]);
    for (const item of invoice.extracted_items) {
      expect(item).toMatchObject({ cost_price: 440, quantity: 1.25 });
      expect(item).not.toHaveProperty('line_cost_divisor');
    }
  });

  it.each([
    { ...initial, line_cost_divisor: 0 },
    { ...initial, line_cost_divisor: -2 },
    { ...initial, line_cost_divisor: '2' },
    { ...initial, line_cost_divisor: null },
    { ...initial, line_cost_divisor: undefined },
    { ...initial, line_cost_divisor: Number.NaN },
    { ...initial, line_cost_divisor: Infinity },
    { ...initial, line_cost_divisor: Number.MIN_VALUE },
    { ...initial, line_cost_divisor: 2, product: { ...product, cost_price: 221 } },
    { ...initial, line_cost_divisor: 2, product: { ...product, name: 'Different', cost_price: 220 } },
    { ...manual, line_cost_divisor: 2 },
    { ...manual, line_cost_divisor: 2, changes: { alias: 'Different', cost_price: 220 } },
  ])('rejects an invalid divisor or a mismatched catalog change %#', (item) => {
    expect(() => normalizeOcrProducts([item])).toThrow('business:cash_invalid_command');
  });

  it('preserves reviewed catalog options without adding them to invoice line values', () => {
    const options = {
      barcode: '00001234',
      measurement_unit: 'kg',
      provider_id: '21',
      offer_price: 0,
      is_offer_enabled: true,
    };
    const changes = {
      barcode: null,
      provider_id: null,
      offer_price: null,
      is_offer_enabled: false,
      is_active: false,
    };
    const items = normalizeOcrProducts([
      { ...initial, product: { ...product, ...options } },
      { ...update, product: { ...product, code: 'CAT-12' } },
      { ...manual, changes },
    ]);
    expect(items[0]).toMatchObject({ product: options });
    expect(items[1]).toMatchObject({ product: { code: 'CAT-12' } });
    expect(items[1]).not.toHaveProperty('product.provider_id');
    expect(items[2]).toMatchObject({ changes });
    const invoice = buildOcrInvoiceData(items, [
      { id: '11', version: 1 },
      { id: '12', version: 4 },
      { id: '15', version: 5 },
    ]);
    expect(invoice.extracted_items[2]).toMatchObject({
      code: 'SUP-7',
      selected_update_fields: Object.keys(changes),
    });
    expect(invoice.extracted_items[0]).not.toHaveProperty('barcode');
    expect(invoice.extracted_items[2]).not.toHaveProperty('provider_id');
  });

  it('keeps publication paired with its revision only on explicit existing catalog edits', () => {
    const items = normalizeOcrProducts([
      initial,
      {
        ...update,
        product: { ...product, code: 'Update-12', is_publish: true },
        expected_publication_version: 2,
      },
      { ...manual, changes: { is_publish: false }, expected_publication_version: 3 },
    ]);
    expect(items[0]).not.toHaveProperty('product.is_publish');
    expect(items[0]).not.toHaveProperty('expected_publication_version');
    expect(items[1]).toMatchObject({ product: { is_publish: true }, expected_publication_version: 2 });
    expect(items[2]).toMatchObject({ changes: { is_publish: false }, expected_publication_version: 3 });

    const invoice = buildOcrInvoiceData(items, [
      { id: '11', version: 1 },
      { id: '12', version: 4 },
      { id: '15', version: 5 },
    ]);
    expect(invoice.extracted_items[2]).toMatchObject({
      selected_update_fields: ['is_publish'],
      quantity: line.quantity,
      cost_price: line.cost_price,
    });
    expect(invoice.extracted_items[1]).not.toHaveProperty('selected_update_fields');
    for (const item of invoice.extracted_items) {
      expect(item).not.toHaveProperty('is_publish');
      expect(item).not.toHaveProperty('expected_publication_version');
    }
  });

  it.each([
    { ...initial, product: { ...product, is_publish: false } },
    { ...initial, expected_publication_version: 1 },
    { ...update, product: { ...product, is_publish: true } },
    { ...update, expected_publication_version: 1 },
    { ...manual, changes: { is_publish: 'false' }, expected_publication_version: 1 },
    { ...manual, changes: { is_publish: null }, expected_publication_version: 1 },
    { ...manual, changes: { is_publish: false }, expected_publication_version: '1' },
    { ...manual, changes: { is_publish: false }, expected_publication_version: 0 },
    { ...manual, changes: { is_publish: false }, expected_publication_version: 2147483648 },
  ])('rejects invalid publication intent %#', (item) => {
    expect(() => normalizeOcrProducts([item])).toThrow('business:cash_invalid_command');
  });

  it.each(
    [
      [],
      Array.from({ length: 501 }, () => initial),
      [{ ...initial, product: { ...product, code: null } }],
      [{ ...initial, product: { ...product, stock: 999 } }],
      [{ ...initial, line: { ...line, alias_reviewed: 'true' } }],
      [{ ...initial, line: { ...line, quantity: Number.NaN } }],
      [{ ...initial, line: { ...line, name: '\uD800' } }],
      [{ ...initial, product: { ...product, alias: 'Unreviewed' } }],
      [{ ...initial, product: { ...product, sale_price: 2147483645 } }],
      [{ ...manual, changes: {} }],
      [{ ...manual, track_stock: false, stock_action: { mode: 'add', quantity: 1 } }],
      [{ ...manual, stock_action: { mode: 'add', quantity: 0.0001 } }],
      [{ ...manual, stock_action: { mode: 'add', quantity: 1, stock: 2 } }],
      [{ ...initial, track_stock: false, stock_action: { mode: 'add', quantity: 0 } }],
      [{ ...initial, allow_zero_stock_sales: 'true' }],
      [{ ...manual, changes: { cost_price: 441 } }],
      [{ ...manual, changes: { provider_id: '009' } }],
      [{ ...manual, changes: { provider_id: 9 } }],
      [{ ...manual, changes: { provider_id: '9223372036854775808' } }],
      [{ ...manual, changes: { barcode: ' 000123' } }],
      [{ ...manual, changes: { barcode: '123\uD800' } }],
      [{ ...manual, changes: { measurement_unit: 'mg' } }],
      [{ ...manual, changes: { measurement_unit: null } }],
      [{ ...manual, changes: { offer_price: -1 } }],
      [{ ...manual, changes: { offer_price: 2147483648 } }],
      [{ ...manual, changes: { offer_price: 450.5 } }],
      [{ ...manual, changes: { is_offer_enabled: null } }],
      [{ ...manual, changes: { is_active: 'false' } }],
      [{ ...update, product_id: '0012' }],
      [{ ...update, expected_version: '3' }],
      [update, { ...manual, product_id: update.product_id }],
      [initial, { ...update, product: { ...product, code: ' cat-7 ' } }],
    ].map((value, index) => [index + 1, value] as const),
  )('rejects invalid intent case %i before persistence', (_index, items) => {
    expect(() => normalizeOcrProducts(items)).toThrow();
  });
});
