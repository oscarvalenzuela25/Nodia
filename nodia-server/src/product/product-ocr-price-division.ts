import { BadRequestException } from '@nestjs/common';
import {
  PRODUCT_PRICE_UPDATE_FIELDS,
  type ProductPriceUpdateField,
} from './product-price-update-rule.js';

export type OcrPriceDivision = {
  divisor: number;
  fields: ProductPriceUpdateField[];
};

export function normalizeOcrPriceDivision(
  value: unknown,
  message = 'product:invalid_ocr_price_division',
): OcrPriceDivision | null {
  if (value === null) return null;
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Object.keys(value).some((key) => key !== 'divisor' && key !== 'fields')
  )
    throw new BadRequestException(message);

  const { divisor, fields } = value as Record<string, unknown>;
  if (
    typeof divisor !== 'number' ||
    !Number.isFinite(divisor) ||
    divisor <= 0 ||
    divisor === 1 ||
    !Array.isArray(fields) ||
    fields.length === 0 ||
    fields.length > PRODUCT_PRICE_UPDATE_FIELDS.length
  )
    throw new BadRequestException(message);

  const selected = PRODUCT_PRICE_UPDATE_FIELDS.filter((field) => fields.includes(field));
  if (selected.length !== fields.length) throw new BadRequestException(message);
  return { divisor, fields: selected };
}
