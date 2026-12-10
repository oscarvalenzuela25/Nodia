import { describe, expect, it } from 'vitest';
import { projectEcommerceSku, type EcommerceSkuRow } from './ecommerce-catalog-price.js';

const sku: EcommerceSkuRow = {
  id: '9007199254740993',
  name: 'SKU sintético',
  code: '0010',
  measurement_unit: 'unit',
  is_active: true,
  is_publish: true,
  track_stock: true,
  allow_zero_stock_sales: false,
  sale_price: 5000,
  is_offer_enabled: false,
  offer_price: null,
  linkedVariantId: null,
};

describe('projectEcommerceSku', () => {
  it('keeps the exact SKU identifier and publishes the explicit zero offer', () => {
    expect(projectEcommerceSku({ ...sku, is_offer_enabled: true, offer_price: 0 }, 'CLP')).toMatchObject({
      id: '9007199254740993',
      code: '0010',
      publicationEligible: true,
      price: { amountMinor: '0', currency: 'CLP' },
      priceSource: 'offer',
      reasonCodes: [],
    });
  });

  it('maintains distinct reasons for invalid offers and a SKU outside publication', () => {
    expect(projectEcommerceSku({ ...sku, is_active: false, is_publish: false, is_offer_enabled: true }, 'CLP'))
      .toMatchObject({
        publicationEligible: false,
        price: null,
        priceSource: null,
        reasonCodes: ['SKU_INACTIVE', 'SKU_NOT_MARKED_FOR_PUBLICATION', 'INVALID_OFFER_PRICE'],
      });
  });

  it('leaves the price unknown until the store currency is qualified', () => {
    for (const currency of [null, 'USD']) {
      expect(projectEcommerceSku(sku, currency)).toMatchObject({
        publicationEligible: false,
        price: null,
        priceSource: null,
        reasonCodes: ['UNQUALIFIED_CURRENCY'],
      });
    }
  });
});
