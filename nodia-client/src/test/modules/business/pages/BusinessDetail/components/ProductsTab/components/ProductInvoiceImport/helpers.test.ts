import { describe, expect, it } from 'vitest';
import { applyInvoicePriceDivision, bindInvoiceRow, canBindInvoiceProduct, invoicePriceDivisionFields, invoicePublicationNeedsReview, invoiceRowForMatch, mapExtractedItemsToRows, stageInvoicePriceDivision, validateInvoiceRows, reviewInvoiceAlias, reviewInvoiceSalePrice, invoiceAliasNeedsReview, invoiceRowEditPrice, updateInvoiceProductRevision } from '../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/helpers';
import { firstInvoiceRowIssue, parseInvoiceMoneyInput } from '../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/helpers';
import { invoiceConfirmationItem, prepareInvoiceConfirmation } from '../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrConfirmation';
import { evaluateInvoiceStock, invoiceStockQuantity, multiplyInvoiceStockQuantity, observeInvoiceStock, setInvoiceStockTracking, stageInvoiceStockMultiplier } from '../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceStock';
import type { ProductEntity } from '../../../../../../../../../modules/business/infrastructure/types';

describe('Purchase invoice versus POS catalog', () => {
  it('retains invoice quantity without assigning inventory, availability, barcode or alternative price', () => {
    const existing = { id: '12', code: 'SUP', name: 'Existing', alias: 'Existing alias', sale_price: 10, cost_price: 5, cost_price_tax: 6,
      stock: 999, has_stock: false, barcode: '00012', offer_price: 150,
      is_offer_enabled: true, version: 4, is_active: false } as ProductEntity;
    const [row] = mapExtractedItemsToRows([{ code: 'SUP', name: 'New label', quantity: 7, cost_price: 8, cost_price_tax: 9 }], [existing]);
    expect(row).toMatchObject({ quantity: 7, stockReview: { tracking: false, observedBalance: 999 }, version: 4, is_active: false });
    const update = invoiceConfirmationItem(row, 'business');
    expect(update).toMatchObject({ kind: 'update', product_id: '12', expected_version: 4, product: { is_active: false }, line: { quantity: 7 } });
    for (const field of ['stock','quantity','has_stock','barcode','offer_price','is_offer_enabled']) expect(update).not.toHaveProperty(`product.${field}`);
    expect(update).not.toHaveProperty('track_stock');
    expect(update).not.toHaveProperty('stock_action');
  });
  it.each([0, 2.5])('proposes an initial stock of %s for a new product from its invoice line', quantity => {
    const [row] = mapExtractedItemsToRows([{ code: 'NEW', name: 'New', quantity, cost_price: 0, cost_price_tax: 0 }], []);
    expect(row.quantity).toBe(quantity);
    expect(row.stockReview).toMatchObject({ tracking: true, observedBalance: 0, allowZeroSales: false });
    expect(invoiceStockQuantity(row.stockReview!, row.quantity)).toBe(String(quantity));
    expect(evaluateInvoiceStock(row.stockReview, row.quantity)).toEqual({
      action: { mode: 'add', quantity },
      projectedBalance: quantity,
    });
    expect(row.isValid).toBe(true);
    const confirmation = invoiceConfirmationItem(row, 'business');
    expect(confirmation).toMatchObject({
      kind: 'create', line: { quantity }, product: { sale_price: 0, alias: 'New' },
      stock_action: { mode: 'add', quantity },
    });
    expect(confirmation).not.toHaveProperty('track_stock');
  });
});

// Synthetic catalog and invoice: no provider calls or personal data.
const product: ProductEntity = { id: '12', business_id: 'business', provider_id: 'old-provider', code: null, name: 'Manual product', alias: 'Manual alias',
  cost_price: 800, cost_price_tax: 952, sale_price: 990, stock: 77, has_stock: false, version: 3, is_active: true,
  barcode: '000123', offer_price: 950, is_offer_enabled: true, measurement_unit: 'kg' };
const invoice = { providerId: '9', code: '  Folio ', total: 119, issueDate: '' };
const sourceRow = () => mapExtractedItemsToRows([{ code: 'INV-9', name: 'Invoice label', quantity: 6, cost_price: 900, cost_price_tax: 1071 }], [])[0];

describe('OCR prices and direct row correction', () => {
  it.each([
    ['1.250,90', 'es', 1250],
    ['1,250.90', 'en', 1250],
    ['1.250', 'es', 1250],
    ['1,250', 'en', 1250],
    ['0,50', 'es', 0],
    ['0.500', 'es', 0],
    ['0', 'es', 0],
    ['2147483647', 'es', 2147483647],
  ] as const)('normalizes a fixed-point price %s in %s', (value, language, expected) => {
    expect(parseInvoiceMoneyInput(value, language)).toBe(expected);
  });

  it.each(['', ' ', '-0,1', '1e3', '1250,5c', '1.2.3', '2147483648'])('keeps an invalid or absent price %j invalid', value => {
    expect(parseInvoiceMoneyInput(value)).toBeNaN();
  });

  it('truncates provider unit prices before the usual calculations and keeps missing prices and quantities', () => {
    const [missing, raw, computed] = mapExtractedItemsToRows([
      { code: 'UNKNOWN', name: 'Missing price', cost_price: null, quantity: 0 },
      { code: 'RAW', name: 'Quoted price', cost_price: 1250.9, cost_price_tax: 0.5, quantity: 1.275 },
      { code: 'UNIT', name: 'Unit price', unit_price: 19.9, quantity: 1.25 },
    ], []);
    expect(missing.cost_price).toBeNaN();
    expect(missing.quantity).toBe(0);
    expect(raw).toMatchObject({ cost_price: 1250, cost_price_tax: 0, sale_price: 0, quantity: 1.275 });
    expect(computed).toMatchObject({ cost_price: 19, cost_price_tax: 23, sale_price: 30, quantity: 1.25 });
  });

  it('targets the reported input while allowing an absent barcode', () => {
    const row = sourceRow();
    expect(firstInvoiceRowIssue(row)).toBeUndefined();
    expect(firstInvoiceRowIssue({ ...row, barcode: 'invalid barcode ' })).toEqual({
      field: 'barcode', messageKey: 'business:invoice_validation_barcode',
    });
    expect(firstInvoiceRowIssue({ ...row, alias: null, barcode: 'invalid barcode ' })?.field).toBe('alias');
    expect(firstInvoiceRowIssue(row, [row, { ...row }])).toEqual({
      field: 'code', messageKey: 'business:invoice_validation_duplicate_code',
    });
  });
});

describe('OCR publication intent', () => {
  const products = { ...product, code: 'INV-9', is_publish: true, publication_version: 8 };
  const extracted = { code: 'INV-9', name: 'Invoice label', quantity: 6, cost_price: 900, cost_price_tax: 1071 };

  it('takes publication from the observed product and writes only an explicit transition', () => {
    const [observed] = mapExtractedItemsToRows([extracted], [products]);
    expect(observed.publication).toEqual({ productId: '12', businessId: 'business', value: true, version: 8 });
    const omitted = invoiceConfirmationItem(observed, 'business');
    expect(omitted).not.toHaveProperty('product.is_publish');
    expect(omitted).not.toHaveProperty('expected_publication_version');
    expect(invoiceConfirmationItem({ ...observed, is_publish: false }, 'business')).toMatchObject({
      kind: 'update', product_id: '12', expected_version: 3, expected_publication_version: 8,
      product: { is_publish: false }, line: { quantity: 6, cost_price: 900 },
    });
    expect(() => invoiceConfirmationItem({ ...observed, is_publish: true }, 'business')).toThrow('product:invalid_publication');

    const create = invoiceConfirmationItem(sourceRow(), 'business');
    expect(create).not.toHaveProperty('product.is_publish');
    expect(create).not.toHaveProperty('expected_publication_version');
    expect(() => invoiceConfirmationItem({ ...sourceRow(), is_publish: false }, 'business')).toThrow('product:invalid_publication');
    const [legacy] = mapExtractedItemsToRows([extracted], [{ ...products, publication_version: undefined }]);
    expect(legacy.publication).toBeUndefined();
    expect(() => invoiceConfirmationItem({ ...legacy, is_publish: false }, 'business')).toThrow('product:invalid_publication');
  });

  it('adds publication to a manual match only through the row editor and clears it on revert or a new target', () => {
    const bound = bindInvoiceRow(sourceRow(), products, [], 'business');
    const draft = { ...bound, is_publish: false };
    const edited = { ...draft, ...invoiceRowEditPrice(bound, draft) };
    expect(invoiceConfirmationItem(edited, 'business')).toMatchObject({
      kind: 'manual_match', expected_publication_version: 8, changes: { is_publish: false },
    });
    expect(bindInvoiceRow(edited, products, ['cost_price'], 'business').manual_match?.fields).toEqual(['cost_price', 'is_publish']);
    expect(invoiceRowEditPrice(edited, { ...edited, is_publish: undefined }).manual_match?.fields).toEqual([]);

    const rebound = bindInvoiceRow(edited, { ...products, id: '21', publication_version: 17 }, ['cost_price'], 'business');
    expect(rebound.publication).toMatchObject({ productId: '21', version: 17 });
    expect(rebound.is_publish).toBeUndefined();
    expect(rebound.manual_match?.fields).toEqual(['cost_price']);
    expect(invoiceConfirmationItem(rebound, 'business')).not.toHaveProperty('expected_publication_version');
  });

  it('detects editorial staleness independently of POS and clears stale intent only on explicit review', () => {
    const [observed] = mapExtractedItemsToRows([extracted], [products]);
    const edited = { ...observed, is_publish: false };
    const latest = { ...products, publication_version: 10 };
    expect(invoicePublicationNeedsReview(edited, latest)).toBe(true);
    expect(invoiceConfirmationItem(edited, 'business')).toHaveProperty('expected_publication_version', 8);
    const reviewed = updateInvoiceProductRevision(edited, latest, 'business');
    expect(reviewed.publication).toMatchObject({ productId: '12', version: 10 });
    expect(reviewed.is_publish).toBeUndefined();
    expect(invoiceConfirmationItem(reviewed, 'business')).not.toHaveProperty('expected_publication_version');
  });
});

describe('OCR row price division', () => {
  it('uses the same base when changing the divisor or fields and restores it with 1', () => {
    const row = sourceRow();
    const divided = applyInvoicePriceDivision(row, 6, ['cost_price', 'cost_price_tax', 'sale_price'])!;
    expect(divided).toMatchObject({ cost_price: 150, cost_price_tax: 179, sale_price: 230, priceDivision: { divisor: 6 } });
    const changed = applyInvoicePriceDivision(divided, 3, ['cost_price'])!;
    expect(changed).toMatchObject({ cost_price: 300, cost_price_tax: row.cost_price_tax, sale_price: row.sale_price });
    expect(changed.priceDivision?.base).toEqual({ cost_price: 900 });
    const restored = applyInvoicePriceDivision(changed, 1, ['cost_price'])!;
    expect(restored).toMatchObject({ cost_price: 900, cost_price_tax: 1071, sale_price: row.sale_price });
    expect(restored.priceDivision).toBeUndefined();
  });

  it('rejects missing or out-of-range prices and divides only included fields of a manually matched row', () => {
    const row = sourceRow();
    expect(applyInvoicePriceDivision(row, 0, ['cost_price'])).toBeNull();
    expect(applyInvoicePriceDivision(row, Infinity, ['cost_price'])).toBeNull();
    expect(applyInvoicePriceDivision(row, 0.00000001, ['cost_price'])).toBeNull();
    expect(applyInvoicePriceDivision({ ...row, cost_price: NaN }, 4, ['cost_price'])).toBeNull();

    const bound = bindInvoiceRow(row, product, ['cost_price'], 'business');
    expect(invoicePriceDivisionFields(bound)).toEqual(['cost_price']);
    expect(applyInvoicePriceDivision(bound, 3, ['sale_price'])).toBeNull();
    const divided = applyInvoicePriceDivision(bound, 3, ['cost_price'])!;
    const item = invoiceConfirmationItem(divided, 'business');
    expect(item).toMatchObject({ kind: 'manual_match', line_cost_divisor: 3, line: { cost_price: 900, quantity: 6 }, changes: { cost_price: 300 } });
    expect(item).not.toHaveProperty('changes.sale_price');
  });

  it('keeps document values and lets independent review replace the selected sale division', () => {
    const divided = applyInvoicePriceDivision(sourceRow(), 3, ['cost_price', 'sale_price'])!;
    const reviewed = reviewInvoiceSalePrice(divided, 590);
    expect(reviewed.priceDivision?.base).toEqual({ cost_price: 900 });
    expect(prepareInvoiceConfirmation([reviewed], 'business', invoice)).toMatchObject({
      invoice: { total_amount: 119 },
      items: [{ line: { cost_price: 900, quantity: 6 }, product: { cost_price: 300, cost_price_tax: 1071, sale_price: 590 } }],
    });
  });

  it('uses the preference only for the recognized product and calculates from the new invoice amounts', () => {
    const catalog = { ...product, code: 'INV-9', ocr_price_division: { divisor: 6, fields: ['cost_price' as const, 'sale_price' as const] } };
    const matched = { code: ' inv-9 ', name: 'Recognized item', quantity: 2, cost_price: 1200, cost_price_tax: 1428 };
    const [known, other] = mapExtractedItemsToRows([matched, { ...matched, code: 'OTHER' }], [catalog]);
    expect(known).toMatchObject({ id: product.id, cost_price: 200, cost_price_tax: 1428, sale_price: 310, priceDivision: { divisor: 6 } });
    expect(other).toMatchObject({ cost_price: 1200, cost_price_tax: 1428, sale_price: 1860 });
    expect(other.priceDivision).toBeUndefined();
    const confirmation = invoiceConfirmationItem(known, 'business');
    expect(confirmation).toMatchObject({ line_cost_divisor: 6, line: { cost_price: 1200, quantity: 2 }, product: { cost_price: 200 } });
    expect(confirmation).not.toHaveProperty('ocr_price_division');
  });

  it('stages create, invoice-only override and removal as distinct confirmation intents', () => {
    const remembered = stageInvoicePriceDivision(sourceRow(), 6, ['cost_price_tax', 'cost_price'], true)!;
    expect(invoiceConfirmationItem(remembered, 'business')).toMatchObject({
      kind: 'create', ocr_price_division: { divisor: 6, fields: ['cost_price_tax', 'cost_price'] },
    });
    const override = stageInvoicePriceDivision(remembered, 3, ['cost_price'], false)!;
    expect(override.rememberPriceDivision).toBe(false);
    expect(invoiceConfirmationItem(override, 'business')).not.toHaveProperty('ocr_price_division');
    const removed = stageInvoicePriceDivision(override, 1, [], true)!;
    expect(invoiceConfirmationItem(removed, 'business')).toMatchObject({ ocr_price_division: null, product: { cost_price: 900 } });
  });

  it('previews and uses just the new product preference when rebinding a matched row', () => {
    const first = { ...product, ocr_price_division: { divisor: 3, fields: ['cost_price' as const, 'cost_price_tax' as const] } };
    const second = { ...product, id: '21', ocr_price_division: { divisor: 6, fields: ['cost_price_tax' as const] } };
    const bound = bindInvoiceRow(sourceRow(), first, ['cost_price'], 'business');
    expect(bound).toMatchObject({ id: '12', cost_price: 300, cost_price_tax: 952, priceDivision: { divisor: 3 } });
    const edited = stageInvoicePriceDivision(bound, 9, ['cost_price'], true)!;
    const preview = invoiceRowForMatch(edited, second);
    expect(preview).toMatchObject({ cost_price: 900, cost_price_tax: 179, priceDivision: { divisor: 6 } });
    const rebound = bindInvoiceRow(edited, second, ['cost_price', 'cost_price_tax'], 'business');
    expect(rebound).toMatchObject({ id: '21', cost_price: 900, cost_price_tax: 179, priceDivision: { divisor: 6 } });
    expect(rebound.ocrPriceDivisionUpdate).toBeUndefined();
  });

  it('requires a review when the saved divisor cannot be applied to the new amounts', () => {
    const catalog = { ...product, code: 'INV-9', ocr_price_division: { divisor: 1e-8, fields: ['cost_price' as const] } };
    const [row] = mapExtractedItemsToRows([{ code: 'INV-9', name: 'Invoice label', quantity: 1, cost_price: 900, cost_price_tax: 1071 }], [catalog]);
    expect(row).toMatchObject({ cost_price: 900, priceDivisionNeedsReview: true });
    expect(() => invoiceConfirmationItem(row, 'business')).toThrow('business:invoice_price_division.review_required');
    const resolved = stageInvoicePriceDivision(row, 1, [], false)!;
    expect(invoiceConfirmationItem(resolved, 'business')).toMatchObject({ product: { cost_price: 900 } });
    expect(invoiceConfirmationItem(resolved, 'business')).not.toHaveProperty('ocr_price_division');
  });
});

describe('OCR stock review', () => {
  it('adds decimal quantities exactly and distinguishes a blank amount from replacement zero', () => {
    const review = observeInvoiceStock({ track_stock: true, stock: 1.125 });
    expect(evaluateInvoiceStock({ ...review, quantity: '0,125' }, 6)).toEqual({
      action: { mode: 'add', quantity: 0.125 },
      projectedBalance: 1.25,
    });
    expect(evaluateInvoiceStock({ ...review, mode: 'replace', quantity: '' }, 6)).toEqual({});
    expect(evaluateInvoiceStock({ ...review, mode: 'replace', quantity: '0' }, 6)).toEqual({
      action: { mode: 'replace', quantity: 0 },
      projectedBalance: 0,
    });
    for (const quantity of ['0.0001', '-1', '1e2', '2147483647']) {
      expect(evaluateInvoiceStock({ ...review, quantity }, 6)).toHaveProperty('error');
    }
  });

  it('proposes the invoiced quantity for tracked products and keeps an explicit clear', () => {
    const tracked = observeInvoiceStock({ track_stock: true, stock: 1.125 });
    expect(evaluateInvoiceStock(tracked, 0.125)).toEqual({
      action: { mode: 'add', quantity: 0.125 },
      projectedBalance: 1.25,
    });
    expect(evaluateInvoiceStock(tracked, 0)).toMatchObject({ action: { quantity: 0 } });
    expect(evaluateInvoiceStock(tracked, Number.NaN)).toEqual({});
    expect(evaluateInvoiceStock(tracked, 0.0001)).toHaveProperty('error');
    expect(evaluateInvoiceStock({ ...tracked, quantity: '' }, 6)).toEqual({});
  });

  it('requires replacing an invalid saved balance when enabling stock, and clears a disabled draft', () => {
    const observed = observeInvoiceStock({ track_stock: false, stock: -1 });
    const review = setInvoiceStockTracking(observed, true);
    expect(evaluateInvoiceStock(review, 6)).toEqual({ error: 'business:ocr_stock_replace_invalid_balance' });
    const replacement = { ...review, mode: 'replace', quantity: '0' } as const;
    expect(evaluateInvoiceStock(replacement, 6)).toMatchObject({ projectedBalance: 0 });
    expect(setInvoiceStockTracking(replacement, false)).toEqual(observed);
  });

  it('serializes explicit tracking and stock intent at row level, alongside the independent invoice quantity', () => {
    const review = { ...observeInvoiceStock(), allowZeroSales: true, quantity: '1.25' };
    expect(invoiceConfirmationItem({ ...sourceRow(), stockReview: review }, 'business')).toMatchObject({
      kind: 'create',
      line: { quantity: 6 },
      allow_zero_stock_sales: true,
      stock_action: { mode: 'add', quantity: 1.25 },
    });
    const tracked = { ...product, track_stock: true };
    const row = bindInvoiceRow(sourceRow(), tracked, ['cost_price'], 'business');
    expect(invoiceConfirmationItem(row, 'business')).toMatchObject({
      line: { quantity: 6 },
      stock_action: { mode: 'add', quantity: 6 },
    });
    expect(invoiceConfirmationItem({ ...row, stockReview: { ...observeInvoiceStock(tracked), mode: 'replace', quantity: '0' } }, 'business')).toMatchObject({
      kind: 'manual_match',
      expected_version: 3,
      line: { quantity: 6 },
      changes: { cost_price: 900 },
      stock_action: { mode: 'replace', quantity: 0 },
    });
    const disabled = invoiceConfirmationItem({ ...row, stockReview: setInvoiceStockTracking(observeInvoiceStock(tracked), false) }, 'business');
    expect(disabled).toHaveProperty('track_stock', false);
    expect(disabled).not.toHaveProperty('stock_action');
  });

  it('requires an explicit catalog or stock change and supports stock-only manual binding', () => {
    const row = bindInvoiceRow(sourceRow(), { ...product, track_stock: true }, [], 'business');
    expect(() => invoiceConfirmationItem({
      ...row,
      stockReview: { ...observeInvoiceStock({ ...product, track_stock: true }), quantity: '' },
    }, 'business')).toThrow('business:ocr_stock_manual_change_required');
    const stockReview = { ...observeInvoiceStock({ ...product, track_stock: true }), quantity: '2' };
    expect(invoiceConfirmationItem({ ...row, stockReview }, 'business')).toMatchObject({
      kind: 'manual_match',
      product_id: product.id,
      changes: {},
      stock_action: { mode: 'add', quantity: 2 },
    });
  });

  it('resets stock when binding a different product and recalculates an accepted revision using the same explicit intent', () => {
    const tracked = { ...product, track_stock: true };
    const row = {
      ...bindInvoiceRow(sourceRow(), tracked, ['cost_price'], 'business'),
      stockReview: { ...observeInvoiceStock(tracked), quantity: '2' },
    };
    const latest = updateInvoiceProductRevision(row, { ...tracked, stock: 78.5, version: 4 }, 'business');
    expect(latest.stockReview).toMatchObject({ quantity: '2', observedBalance: 78.5 });
    expect(evaluateInvoiceStock(latest.stockReview, latest.quantity)).toMatchObject({ projectedBalance: 80.5 });
    const cleared = updateInvoiceProductRevision(
      { ...row, stockReview: { ...row.stockReview, quantity: '' } },
      { ...tracked, stock: 78.5, version: 4 },
      'business',
    );
    expect(evaluateInvoiceStock(cleared.stockReview, cleared.quantity)).toEqual({});
    const different = bindInvoiceRow(row, { ...tracked, id: '13', stock: 1 }, ['cost_price'], 'business');
    expect(evaluateInvoiceStock(different.stockReview, different.quantity)).toMatchObject({
      action: { mode: 'add', quantity: 6 },
      projectedBalance: 7,
    });
    const noTracking = updateInvoiceProductRevision(row, { ...tracked, track_stock: false, version: 5 }, 'business');
    expect(invoiceConfirmationItem(noTracking, 'business')).not.toHaveProperty('stock_action');
    expect(invoiceConfirmationItem(noTracking, 'business')).not.toHaveProperty('track_stock');
  });
});

describe('OCR stock multiplier', () => {
  it.each([
    { quantity: 4, multiplier: 4, stock: 16 },
    { quantity: 0.1, multiplier: 3, stock: 0.3 },
    { quantity: 0.0005, multiplier: 2, stock: 0.001 },
    { quantity: 1e-7, multiplier: 1e4, stock: 0.001 },
    { quantity: 0, multiplier: 4, stock: 0 },
    { quantity: 1073741823.5, multiplier: 2, stock: 2147483647 },
    { quantity: 2147483647, multiplier: 2, stock: null },
    { quantity: 0.0001, multiplier: 3, stock: null },
    { quantity: NaN, multiplier: 4, stock: null },
    { quantity: 4, multiplier: Infinity, stock: null },
    { quantity: 4, multiplier: 0, stock: null },
  ])('converts $quantity × $multiplier to $stock exactly within supported stock bounds', ({ quantity, multiplier, stock }) => {
    expect(multiplyInvoiceStockQuantity(quantity, multiplier)).toBe(stock);
  });

  it('recalculates from the original quantity and accepts a separately reviewed manual amount', () => {
    const row = { ...sourceRow(), quantity: 4 };
    const converted = stageInvoiceStockMultiplier(observeInvoiceStock(), 4, true);
    const revised = stageInvoiceStockMultiplier(converted, 2, false);
    expect(invoiceConfirmationItem({ ...row, stockReview: converted }, 'business')).toMatchObject({
      line: { quantity: 4 }, line_stock_multiplier: 4, ocr_stock_multiplier: 4,
      stock_action: { mode: 'add', quantity: 16 },
    });
    const local = invoiceConfirmationItem({ ...row, stockReview: revised }, 'business');
    expect(local).toMatchObject({ line: { quantity: 4 }, stock_action: { quantity: 8 }, line_stock_multiplier: 2 });
    expect(local).not.toHaveProperty('ocr_stock_multiplier');

    const manual = invoiceConfirmationItem({ ...row, stockReview: { ...converted, quantity: '0', mode: 'replace' } }, 'business');
    expect(manual).toMatchObject({ stock_action: { mode: 'replace', quantity: 0 }, ocr_stock_multiplier: 4 });
    expect(manual).not.toHaveProperty('line_stock_multiplier');
  });

  it('uses the linked product preference and keeps any override specific to the reviewed target', () => {
    const tracked = { ...product, track_stock: true, ocr_stock_multiplier: 4 };
    const row = bindInvoiceRow(sourceRow(), tracked, [], 'business');
    const reused = invoiceConfirmationItem(row, 'business');
    expect(reused).toMatchObject({ changes: {}, stock_action: { quantity: 24 }, line_stock_multiplier: 4 });
    expect(reused).not.toHaveProperty('ocr_stock_multiplier');

    const pending = { ...row, stockReview: stageInvoiceStockMultiplier(observeInvoiceStock(tracked), 1, true) };
    const cleared = invoiceConfirmationItem(pending, 'business');
    expect(cleared).toMatchObject({ stock_action: { quantity: 6 }, ocr_stock_multiplier: null });
    expect(cleared).not.toHaveProperty('line_stock_multiplier');

    const rebound = bindInvoiceRow(pending, { ...tracked, id: '13', ocr_stock_multiplier: 2 }, [], 'business');
    const confirmation = invoiceConfirmationItem(rebound, 'business');
    expect(confirmation).toMatchObject({ product_id: '13', stock_action: { quantity: 12 }, line_stock_multiplier: 2 });
    expect(confirmation).not.toHaveProperty('ocr_stock_multiplier');
  });

  it('needs review when a saved factor cannot produce a valid stock quantity and can save with tracking disabled', () => {
    const tracked = { ...product, track_stock: true, ocr_stock_multiplier: 4 };
    const row = bindInvoiceRow({ ...sourceRow(), quantity: 0.0001 }, tracked, [], 'business');
    expect(() => invoiceConfirmationItem(row, 'business')).toThrow('business:invoice_stock_multiplier.quantity_invalid');
    const disabled = stageInvoiceStockMultiplier(setInvoiceStockTracking(observeInvoiceStock(tracked), false), 7, true);
    const preferenceOnly = invoiceConfirmationItem({ ...row, stockReview: disabled }, 'business');
    expect(preferenceOnly).toMatchObject({ track_stock: false, ocr_stock_multiplier: 7 });
    expect(preferenceOnly).not.toHaveProperty('stock_action');
    expect(preferenceOnly).not.toHaveProperty('line_stock_multiplier');
  });
});

describe('Manual invoice product binding', () => {
  it('prepares only checked fields by ID/version, retaining manual sale and original invoice identity', () => {
    const row = bindInvoiceRow(sourceRow(), product, ['code', 'cost_price', 'cost_price_tax'], 'business');
    expect(row).toMatchObject({ id: '12', version: 3, code: 'INV-9', name: 'Manual product', alias: 'Manual alias', sale_price: 990, quantity: 6, invoice_code: 'INV-9' });
    expect(invoiceConfirmationItem(row, 'business')).toEqual({
      kind: 'manual_match', product_id: '12', expected_version: 3,
      line: { alias: 'Manual alias', alias_reviewed: true, name: 'Manual product', cost_price: 900, quantity: 6, invoice_code: 'INV-9' },
      changes: { code: 'INV-9', cost_price: 900, cost_price_tax: 1071 },
    });
    expect(product).toMatchObject({ barcode: '000123', has_stock: false, stock: 77, offer_price: 950, provider_id: 'old-provider' });
  });
  it('preserves a nullable catalog code and updates a sale price only when explicitly selected', () => {
    const row = bindInvoiceRow({ ...sourceRow(), sale_price: 1020 }, product, ['sale_price'], 'business');
    expect(row.code).toBe(''); expect(row.invoice_code).toBe('INV-9');
    expect(invoiceConfirmationItem(row, 'business')).toMatchObject({ product_id: '12', expected_version: 3, changes: { sale_price: 1020 } });
  });
  it('rejects missing version, foreign business, invalid money and unassigned sale', () => {
    for (const candidate of [{ ...product, version: undefined }, { ...product, business_id: 'other' }, { ...product, cost_price: Number.NaN }, { ...product, sale_price: 2147483648 }]) {
      expect(canBindInvoiceProduct(candidate, 'business')).toBe(false);
      expect(() => bindInvoiceRow(sourceRow(), candidate, ['code'], 'business')).toThrow();
    }
    expect(() => bindInvoiceRow({ ...sourceRow(), sale_price: Number.NaN }, product, ['sale_price'], 'business')).toThrow();
  });
  it('refuses a changed target, version or business at payload creation', () => {
    const row = bindInvoiceRow(sourceRow(), product, ['code'], 'business');
    expect(() => invoiceConfirmationItem({ ...row, id: '13' }, 'business')).toThrow();
    expect(() => invoiceConfirmationItem({ ...row, version: 4 }, 'business')).toThrow();
    expect(() => invoiceConfirmationItem(row, 'other')).toThrow();
  });
  it('blocks two invoice rows from updating the same product even if their codes differ', () => {
    const first = bindInvoiceRow(sourceRow(), product, ['code'], 'business');
    const second = bindInvoiceRow({ ...sourceRow(), code: 'ANOTHER' }, product, ['code'], 'business');
    const rows = validateInvoiceRows([first, second]);
    expect(rows.every(row => !row.isValid && row.errors.some(error => error.includes('dos veces')))).toBe(true);
    expect(validateInvoiceRows(rows.slice(0, 1))[0].isValid).toBe(true);
  });
  it('defaults sale to a rounded 30 percent markup, preserves explicit zero and rejects fractional CLP', () => {
    const row = sourceRow(); expect(row.sale_price).toBe(1390);
    expect(invoiceConfirmationItem(row, 'business')).toMatchObject({ product: { sale_price: 1390 } });
    expect(invoiceConfirmationItem({ ...row, sale_price: 0 }, 'business')).toMatchObject({ product: { sale_price: 0 } });
    expect(() => invoiceConfirmationItem({ ...row, sale_price: 990.5 }, 'business')).toThrow();
  });
});


describe('Editable OCR aliases', () => {
  it('defaults alias to the normalized extracted name, ignoring a provider-supplied alias', () => {
    const [row] = mapExtractedItemsToRows([{ code: 'NEW', name: '  Abbreviated invoice label  ', alias: 'Do not trust OCR alias', quantity: 0, cost_price: 0, cost_price_tax: 0 }], []);
    expect(row).toMatchObject({ name: 'Abbreviated invoice label', alias: 'Abbreviated invoice label', alias_reviewed: true });
    expect(invoiceAliasNeedsReview(row)).toBe(false);
    const reviewed = reviewInvoiceAlias(row, '  Commercial label  ');
    expect(reviewed).toMatchObject({ name: row.name, alias: 'Commercial label', alias_reviewed: true, quantity: 0 });
    expect(invoiceAliasNeedsReview(reviewed)).toBe(false);
    expect(row.alias).toBe('Abbreviated invoice label');
    expect(() => reviewInvoiceAlias(row, ' ')).toThrow();
    expect(() => reviewInvoiceAlias(row, 'x'.repeat(256))).toThrow();
  });
  it('accepts 255 Unicode codepoints and rejects 256 consistently for reviewed, automatic and manual aliases', () => {
    const alias = '🙂'.repeat(255);
    const reviewed = reviewInvoiceAlias(sourceRow(), alias);
    expect(reviewed.alias).toBe(alias);
    expect(invoiceAliasNeedsReview(reviewed)).toBe(false);
    expect(() => reviewInvoiceAlias(sourceRow(), '🙂'.repeat(256))).toThrow();
    const [automatic] = mapExtractedItemsToRows([{ code: 'SUP', name: 'Original', quantity: 1, cost_price: 0, cost_price_tax: 0 }], [{ ...product, code: 'SUP', alias }]);
    expect(automatic.alias_reviewed).toBe(true);
    expect(bindInvoiceRow(sourceRow(), { ...product, alias }, ['code'], 'business').alias_reviewed).toBe(true);
    expect(bindInvoiceRow(sourceRow(), { ...product, alias: '🙂'.repeat(256) }, ['code'], 'business').alias_reviewed).toBe(false);
  });
  it('preserves an existing alias in automatic and manual matches unless alias is explicitly selected', () => {
    const [row] = mapExtractedItemsToRows([{ code: 'SUP', name: 'Invoice original', quantity: 1, cost_price: 1, cost_price_tax: 2 }], [{ ...product, code: 'SUP' }]);
    expect(row).toMatchObject({ alias: 'Manual alias', alias_reviewed: true, name: 'Invoice original' });
    const prepared = reviewInvoiceAlias(sourceRow(), 'Fresh human alias');
    expect(bindInvoiceRow(prepared, product, ['code'], 'business').alias).toBe('Manual alias');
    const explicit = bindInvoiceRow(prepared, product, ['code', 'alias'], 'business');
    expect(invoiceConfirmationItem(explicit, 'business')).toMatchObject({ product_id: product.id, expected_version: product.version, changes: { code: 'INV-9', alias: 'Fresh human alias' } });
  });
  it('allows binding a missing-alias target, then requires explicit review and includes its exact version in the update', () => {
    const row = bindInvoiceRow(sourceRow(), { ...product, alias: null }, ['cost_price'], 'business');
    expect(row).toMatchObject({ id: product.id, alias: null, alias_reviewed: false, isValid: false });
    expect(() => invoiceConfirmationItem(row, 'business')).toThrow();
    const reviewed = reviewInvoiceAlias(row, 'Original name chosen by user');
    expect(invoiceConfirmationItem(reviewed, 'business')).toMatchObject({ product_id: product.id, expected_version: product.version, changes: { cost_price: 900, alias: 'Original name chosen by user' } });
  });
  it('rejects every invalid command before a caller can start saving an invoice, preserving aliases when duplicate rows are removed', () => {
    const first = { ...reviewInvoiceAlias(sourceRow(), 'Reviewed'), sale_price: 0, has_stock: false };
    const duplicate = { ...first };
    expect(() => prepareInvoiceConfirmation([first, duplicate], 'business', invoice)).toThrow();
    expect(prepareInvoiceConfirmation([first], 'business', invoice).items[0]).toMatchObject({ product: { name: first.name, alias: 'Reviewed', sale_price: 0 } });
    const stale = { ...first, code: 'OTHER', id: '12', version: undefined };
    expect(() => prepareInvoiceConfirmation([first, stale], 'business', invoice)).toThrow();
    expect(first.alias).toBe('Reviewed');
  });
});

// Defaults are local assistance, not fabricated OCR amounts.
describe('OCR default boundaries', () => {
  it('applies 30 percent over extracted gross cost for automatic catalog matches while preserving alias and availability', () => {
    const [row] = mapExtractedItemsToRows([{ code: 'SUP', name: 'Invoice name', quantity: 1, cost_price: 100, cost_price_tax: 119 }], [{ ...product, code: 'SUP' }]);
    expect(row).toMatchObject({ alias: 'Manual alias', alias_reviewed: true, stockReview: { tracking: false }, sale_price: 150 });
    const payload = invoiceConfirmationItem(row, 'business');
    expect(payload).toMatchObject({ product_id: product.id, product: { sale_price: 150, alias: 'Manual alias' } });
    expect(payload).not.toHaveProperty('product.has_stock');
  });
  it('leaves missing, nonfinite and overflowing costs invalid without assigning a sale price', () => {
    for (const gross of [undefined, null, Number.NaN, Infinity, -1, 2147483647]) {
      const [row] = mapExtractedItemsToRows([{ code: 'NEW', name: 'New', quantity: 1, cost_price: null, cost_price_tax: gross }], []);
      expect(row.isValid).toBe(false);
      expect(Number.isFinite(row.sale_price)).toBe(false);
      expect(() => invoiceConfirmationItem(row, 'business')).toThrow();
    }
  });
  it('requires repair for blank or overlong generated aliases without truncating the name', () => {
    for (const name of [' ', '🙂'.repeat(256)]) {
      const [row] = mapExtractedItemsToRows([{ code: 'NEW', name, quantity: 1, cost_price: 0, cost_price_tax: 0 }], []);
      expect(row.name).toBe(name.trim());
      expect(invoiceAliasNeedsReview(row)).toBe(true);
      expect(row.isValid).toBe(false);
    }
  });
});

describe('Local OCR sale price changes', () => {
  it.each([1547, 2147483647])('keeps an unselected catalog sale %s intact when editing only costs', sale_price => {
    const row = bindInvoiceRow(sourceRow(), { ...product, sale_price }, ['cost_price'], 'business');
    const edited = { cost_price: 901 };
    const intent = invoiceRowEditPrice(row, edited);
    const updated = { ...row, ...edited, ...intent };
    expect(intent).toMatchObject({ sale_price, manual_match: { fields: ['cost_price'] } });
    expect(validateInvoiceRows([updated])[0].isValid).toBe(true);
    expect(invoiceConfirmationItem(updated, 'business')).toMatchObject({ product_id: product.id, expected_version: product.version, changes: { cost_price: 901 } });
    expect(row.sale_price).toBe(sale_price);
    expect(row.manual_match?.fields).toEqual(['cost_price']);
  });
  it('rounds an explicitly edited sale and includes that exact field in the reviewed payload', () => {
    const row = bindInvoiceRow(sourceRow(), { ...product, sale_price: 1547 }, ['cost_price'], 'business');
    const edited = { ...row, sale_price: 1445 };
    const intent = invoiceRowEditPrice(row, edited);
    const updated = { ...edited, ...intent };
    expect(intent).toMatchObject({ sale_price: 1450, manual_match: { fields: ['cost_price', 'sale_price'] } });
    expect(invoiceConfirmationItem(updated, 'business')).toMatchObject({ product_id: product.id, expected_version: product.version, changes: { cost_price: 900, sale_price: 1450 } });
    expect(edited.sale_price).toBe(1445);
    expect(row.sale_price).toBe(1547);
    expect(row.manual_match?.fields).toEqual(['cost_price']);
  });
  it('replaces the editable price, recomputes comparison and preserves catalog identity and availability', () => {
    const row = bindInvoiceRow(sourceRow(), product, ['cost_price'], 'business');
    const changed = reviewInvoiceSalePrice(row, 1200);
    expect(changed).toMatchObject({ id: product.id, version: product.version, sale_price: 1200, stockReview: { tracking: false }, alias: product.alias, quantity: 6, priceDiff: { diff: 210, percent: 21, isIncrease: true } });
    expect(invoiceConfirmationItem(changed, 'business')).toMatchObject({ product_id: product.id, expected_version: product.version, changes: { cost_price: 900, sale_price: 1200 } });
    expect(row.sale_price).toBe(990);
  });
  it('preserves a real zero and rejects blank-equivalent nonfinite, negative, fractional and overflowing prices', () => {
    const row = sourceRow();
    expect(reviewInvoiceSalePrice(row, 0).sale_price).toBe(0);
    for (const price of [Number.NaN, Infinity, -1, 0.1, 2147483648]) {
      expect(() => reviewInvoiceSalePrice(row, price)).toThrow();
    }
    expect(row.sale_price).toBe(1390);
  });
});

describe('Compound OCR confirmation', () => {
  it('distinguishes an absent catalog proposal from explicit clears, zero price and activity', () => {
    const source = sourceRow();
    const options = { barcode: '00042', provider_id: null, offer_price: 0, is_offer_enabled: true, is_active: false } as const;
    expect(invoiceConfirmationItem(source, 'business')).not.toHaveProperty('product.provider_id');
    expect(invoiceConfirmationItem({ ...source, ...options }, 'business')).toMatchObject({ kind: 'create', product: options });

    const bound = bindInvoiceRow({ ...source, ...options }, product,
      ['barcode', 'provider_id', 'offer_price', 'is_offer_enabled', 'is_active'], 'business');
    expect(invoiceConfirmationItem(bound, 'business')).toMatchObject({ kind: 'manual_match', changes: options });
    expect(invoiceConfirmationItem(bound, 'business')).not.toHaveProperty('changes.measurement_unit');
    expect(() => bindInvoiceRow(source, product, ['barcode'], 'business')).toThrow();
    expect(() => bindInvoiceRow({ ...source, ...options }, product, ['offer_price'], 'business')).toThrow();
  });

  it('requires a reviewed replacement balance for a changed unit with active stock tracking', () => {
    const bound = bindInvoiceRow({ ...sourceRow(), measurement_unit: 'g' }, { ...product, track_stock: true },
      ['measurement_unit'], 'business');
    expect(() => invoiceConfirmationItem(bound, 'business')).toThrow('business:invoice_stock_unit_replace');
    const stockReview = { ...observeInvoiceStock({ track_stock: true, stock: product.stock }), mode: 'replace' as const, quantity: '0' };
    expect(invoiceConfirmationItem({ ...bound, stockReview }, 'business')).toMatchObject({
      stock_action: { mode: 'replace', quantity: 0 }, changes: { measurement_unit: 'g' },
    });
    expect(invoiceConfirmationItem({ ...bound, stockReview: setInvoiceStockTracking(stockReview, false) }, 'business')).toMatchObject({
      track_stock: false, changes: { measurement_unit: 'g' },
    });
  });

  it('keeps the order of interleaved rows, the extracted code, and the reviewed product revision', () => {
    const created = { ...sourceRow(), code: ' CREATED ', invoice_code: '', quantity: 1.25 };
    const [automatic] = mapExtractedItemsToRows([{ code: 'AUTO', name: ' Imported ', quantity: 4, cost_price: 110, cost_price_tax: 131 }], [{ ...product, id: '31', code: 'AUTO', version: 8 }]);
    const manual = bindInvoiceRow(sourceRow(), product, ['cost_price'], 'business');
    const fields = prepareInvoiceConfirmation([manual, created, automatic], 'business', invoice);
    expect(fields.invoice).toEqual({ provider_id: '9', code: 'Folio', total_amount: 119 });
    expect(fields.items.map((item) => item.kind)).toEqual(['manual_match', 'create', 'update']);
    expect(fields.items[1]).toMatchObject({ line: { invoice_code: null, quantity: 1.25 }, product: { code: 'CREATED' } });
    expect(fields.items[2]).toMatchObject({
      product_id: '31', expected_version: 8,
      line: { name: 'Imported', alias: 'Manual alias', cost_price: 110 },
      product: { name: 'Imported', alias: 'Manual alias', cost_price: 110 },
    });
  });

  it('requires a real civil date and positive CLP when linked, and preserves a valid leap-day date', () => {
    for (const draft of [
      { ...invoice, total: -1 }, { ...invoice, total: 119.1 }, { ...invoice, total: 2147483648 },
      { ...invoice, issueDate: '2026-02-29' }, { ...invoice, issueDate: '2026-11-17T00:00:00Z' },
      { ...invoice, categoryId: '3' }, { ...invoice, categoryId: '3', issueDate: '2024-02-29', total: 0 },
    ]) {
      expect(() => prepareInvoiceConfirmation([sourceRow()], 'business', draft)).toThrow();
    }
    expect(prepareInvoiceConfirmation([sourceRow()], 'business', {
      ...invoice, categoryId: '3', issueDate: '2024-02-29',
    }).invoice).toMatchObject({ cash_category_id: '3', issue_date: '2024-02-29' });
  });

  it('enforces 1–500 items, normalized submitted codes, and unique target identities', () => {
    const rows = Array.from({ length: 500 }, (_, index) => ({ ...sourceRow(), code: `NEW-${index}` }));
    expect(prepareInvoiceConfirmation(rows, 'business', invoice).items).toHaveLength(500);
    expect(() => prepareInvoiceConfirmation([], 'business', invoice)).toThrow();
    expect(() => prepareInvoiceConfirmation([...rows, sourceRow()], 'business', invoice)).toThrow();
    expect(() => prepareInvoiceConfirmation([rows[0], { ...rows[0], code: ' new-0 ' }], 'business', invoice)).toThrow();
    const manual = bindInvoiceRow(sourceRow(), product, ['cost_price'], 'business');
    expect(() => prepareInvoiceConfirmation([manual, manual], 'business', invoice)).toThrow();
  });

  it('reconciles a latest manual target only on explicit acceptance and retains reviewed edits', () => {
    const row = bindInvoiceRow(sourceRow(), product, ['cost_price'], 'business');
    const refreshed = updateInvoiceProductRevision(row, { ...product, version: 10, name: 'Latest product', alias: 'Latest alias', cost_price: 700 }, 'business');
    expect(row.version).toBe(3);
    expect(invoiceConfirmationItem(refreshed, 'business')).toMatchObject({
      expected_version: 10,
      changes: { cost_price: 900 },
      line: { name: 'Latest product', alias: 'Latest alias', invoice_code: 'INV-9', cost_price: 900 },
    });
  });
});
