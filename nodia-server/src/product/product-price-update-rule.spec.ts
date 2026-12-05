import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreateProductDto } from './dto/create-product.dto.js';
import { BulkUpdateProductDto } from './dto/bulk-update-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import {
  divideProductPriceUpdate,
  normalizeProductPriceUpdateDivisor,
  normalizeProductPriceUpdateIntent,
  normalizeProductPriceUpdateRule,
  type ProductPriceUpdateField,
} from './product-price-update-rule.js';

const target = '9007199254740993';
const rule = { target_product_id: target, fields: ['sale_price'] };
const intent = {
  ...rule,
  target_expected_version: 9,
  rule_scope: 'session',
  divisor_scope: 'permanent',
};

describe('product price update rules', () => {
  it('preserves the bigint identity and canonicalizes selected fields', () => {
    expect(normalizeProductPriceUpdateRule({ ...rule, fields: ['cost_price_tax', 'sale_price'] }))
      .toEqual({ target_product_id: target, fields: ['sale_price', 'cost_price_tax'] });
  });

  it.each([
    null, [],
    { ...rule, scope: 'permanent' },
    { ...rule, target_product_id: '0' },
    { ...rule, target_product_id: '001' },
    { ...rule, target_product_id: '9223372036854775808' },
    { ...rule, fields: [] },
    { ...rule, fields: ['cost_price', 'cost_price'] },
    { ...rule, fields: ['offer_price'] },
  ].map((value) => ({ value })))('rejects an invalid rule $value', ({ value }) => {
    expect(() => normalizeProductPriceUpdateRule(value)).toThrow('product:invalid_price_update_rule');
  });

  it('defaults an omitted divisor to one and preserves a positive fractional divisor', () => {
    expect(normalizeProductPriceUpdateDivisor(undefined)).toBe(1);
    expect(normalizeProductPriceUpdateDivisor(0.75)).toBe(0.75);
  });

  it.each([0, -1, null, '2', Number.NaN, Infinity])('rejects an invalid divisor %j', (value) => {
    expect(() => normalizeProductPriceUpdateDivisor(value)).toThrow('product:invalid_price_update_divisor');
  });

  it('validates independent persistence choices and the reviewed target revision', () => {
    expect(normalizeProductPriceUpdateIntent(intent)).toEqual({ ...intent, divisor: 1 });
    expect(normalizeProductPriceUpdateIntent({
      ...intent, divisor: 12, rule_scope: 'permanent', divisor_scope: 'session',
    })).toMatchObject({ divisor: 12, rule_scope: 'permanent', divisor_scope: 'session' });
    for (const patch of [{ target_expected_version: 0 }, { rule_scope: 'user' }, { expected_price: 120 }]) {
      expect(() => normalizeProductPriceUpdateIntent({ ...intent, ...patch }))
        .toThrow('product:invalid_price_update_rule');
    }
  });
});

describe('derived CLP prices', () => {
  it.each<[ProductPriceUpdateField, number, number, number]>([
    ['sale_price', 12000, 12, 1000],
    ['sale_price', 2889, 2, 1440],
    ['sale_price', 2890, 2, 1450],
    ['cost_price', 2997, 12, 250],
    ['cost_price_tax', 100, 0.8, 125],
    ['sale_price', 0, Number.MIN_VALUE, 0],
  ])('divides %s from %i by %d and persists %i', (field, price, divisor, expected) => {
    expect(divideProductPriceUpdate(field, price, divisor)).toBe(expected);
  });

  it('rejects quotients outside the catalog domain or above the sale rounding limit', () => {
    expect(() => divideProductPriceUpdate('cost_price', 12000, Number.MIN_VALUE))
      .toThrow('product:invalid_price');
    expect(() => divideProductPriceUpdate('sale_price', 2147483645, 1))
      .toThrow('product:invalid_price');
    expect(() => divideProductPriceUpdate('cost_price', -100, 2))
      .toThrow('product:invalid_price');
  });
});

describe('native product price rule requests', () => {
  const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const update = (value: unknown) => pipe.transform(value, { type: 'body', metatype: UpdateProductDto });

  it('preserves rule configuration on creation and permits explicit clearing in a patch', async () => {
    const created = await pipe.transform({
      business_id: 'c57dba66-9717-44b9-a9d1-0daf5378cad5',
      name: 'Cookie box',
      sale_price: 12000,
      cost_price: 8000,
      cost_price_tax: 9520,
      price_update_rule: rule,
      price_update_divisor: 12,
    }, { type: 'body', metatype: CreateProductDto });
    expect(created).toMatchObject({ price_update_rule: rule, price_update_divisor: 12 });
    expect(await update({ price_update_rule: null, price_update_target_expected_version: 5 }))
      .toMatchObject({ price_update_rule: null, price_update_target_expected_version: 5 });
  });

  it.each([
    { price_update_rule: { ...rule, unreviewed: true } },
    { price_update_rule: { ...rule, fields: ['barcode'] } },
    { price_update_divisor: null },
    { price_update_divisor: '12' },
    { price_update_target_expected_version: 0 },
  ])('rejects malformed native input %j', async (value) => {
    await expect(update(value)).rejects.toThrow();
  });

  it('changes and clears the stock factor on a single product, preserving an omitted preference', async () => {
    const ocr_stock_multiplier = 4;
    expect(await update({ expected_version: 7, ocr_stock_multiplier }))
      .toMatchObject({ expected_version: 7, ocr_stock_multiplier });
    expect(await update({ expected_version: 7, ocr_stock_multiplier: null }))
      .toMatchObject({ expected_version: 7, ocr_stock_multiplier: null });
    expect((await update({ expected_version: 7 })).ocr_stock_multiplier).toBeUndefined();
    await expect(pipe.transform({
      items: [{ id: target, expected_version: 7, ocr_stock_multiplier }],
    }, { type: 'body', metatype: BulkUpdateProductDto })).rejects.toThrow();
  });

  it.each([0, 1, -4, NaN, Infinity, '4'])('rejects invalid catalog stock factor %s', async (ocr_stock_multiplier) => {
    await expect(update({ expected_version: 7, ocr_stock_multiplier })).rejects.toMatchObject({
      response: { message: ['product:invalid_ocr_stock_multiplier'] },
    });
  });

  it('accepts a remembered OCR preference and its explicit clear only for a single product', async () => {
    const ocr_price_division = { divisor: 12, fields: ['cost_price', 'sale_price'] };
    expect(await update({ expected_version: 7, ocr_price_division }))
      .toMatchObject({ expected_version: 7, ocr_price_division });
    expect(await update({ expected_version: 7, ocr_price_division: null }))
      .toMatchObject({ expected_version: 7, ocr_price_division: null });
    expect((await update({ expected_version: 7 })).ocr_price_division).toBeUndefined();
    const bulk = pipe.transform({
      items: [{ id: target, expected_version: 7, ocr_price_division }],
    }, { type: 'body', metatype: BulkUpdateProductDto });
    await expect(bulk).rejects.toThrow();
  });

  it.each([
    { divisor: 1, fields: ['cost_price'] },
    { divisor: '12', fields: ['cost_price'] },
    { divisor: 12, fields: [] },
    { divisor: 12, fields: ['cost_price', 'cost_price'] },
    { divisor: 12, fields: ['offer_price'] },
    { divisor: 12, fields: ['cost_price'], target_product_id: target },
  ])('rejects invalid OCR preference %j in the single product DTO', async (ocr_price_division) => {
    const invalid = update({ expected_version: 7, ocr_price_division });
    await expect(invalid).rejects.toMatchObject({
      response: { message: ['product:invalid_ocr_price_division'] },
    });
  });
});
