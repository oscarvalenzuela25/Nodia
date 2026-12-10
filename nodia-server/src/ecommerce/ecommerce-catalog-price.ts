import type { EcommerceSkuCandidateDto } from './dto/ecommerce-listing.dto.js';
import { catalogPrice } from '../product/product-catalog.js';
import type { Product } from '../product/entities/product.entity.js';

export type EcommerceSkuRow = Pick<Product,
  'id' | 'name' | 'code' | 'measurement_unit' | 'is_active' | 'is_publish' |
  'track_stock' | 'allow_zero_stock_sales' | 'sale_price' | 'is_offer_enabled' | 'offer_price'
> & { linkedVariantId: string | null };

export function projectEcommerceSku(row: EcommerceSkuRow, currency: string | null): EcommerceSkuCandidateDto {
  const { effective_price: amount, price_source: source } = catalogPrice(row);
  const price = currency === 'CLP' && amount !== null ? { amountMinor: amount, currency } : null;
  const reasonCodes: string[] = [];

  if (!row.is_active) reasonCodes.push('SKU_INACTIVE');
  if (!row.is_publish) reasonCodes.push('SKU_NOT_MARKED_FOR_PUBLICATION');
  if (currency !== 'CLP') reasonCodes.push('UNQUALIFIED_CURRENCY');
  if (amount === null) reasonCodes.push(row.is_offer_enabled ? 'INVALID_OFFER_PRICE' : 'INVALID_REGULAR_PRICE');

  return {
    id: row.id,
    name: row.name,
    code: row.code,
    measurementUnit: row.measurement_unit,
    active: row.is_active,
    publicationEligible: reasonCodes.length === 0,
    trackStock: row.track_stock,
    allowsZeroStock: row.allow_zero_stock_sales,
    linkedVariantId: row.linkedVariantId,
    price,
    priceSource: price === null ? null : source,
    reasonCodes,
  };
}
