import { maxStockQuantity } from '../common/utils/stock-quantity.js';

export const invalidOcrStockMultiplier = 'product:invalid_ocr_stock_multiplier';

export function isOcrStockMultiplier(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value !== 1;
}

function decimalParts(value: number) {
  const [significand, exponent = '0'] = String(value).split('e');
  const [whole, fraction = ''] = significand.split('.');
  return { digits: BigInt(whole + fraction), exponent: Number(exponent) - fraction.length };
}

/** Multiply the decimal values exactly before enforcing the stock scale and range. */
export function multiplyOcrStockQuantity(quantity: number, multiplier: number): number | null {
  if (!Number.isFinite(quantity) || quantity < 0 || !isOcrStockMultiplier(multiplier)) return null;
  const base = decimalParts(quantity);
  const factor = decimalParts(multiplier);
  const digits = base.digits * factor.digits;
  const exponent = base.exponent + factor.exponent + 3;
  const scale = 10n ** BigInt(Math.abs(exponent));
  if (exponent < 0 && digits % scale !== 0n) return null;
  const millis = exponent < 0 ? digits / scale : digits * scale;
  return millis <= BigInt(maxStockQuantity) * 1000n ? Number(millis) / 1000 : null;
}
