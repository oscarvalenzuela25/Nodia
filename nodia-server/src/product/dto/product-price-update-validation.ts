import { ValidateBy } from 'class-validator';
import {
  normalizeProductPriceUpdateDivisor,
  normalizeProductPriceUpdateRule,
} from '../product-price-update-rule.js';

export function IsProductPriceUpdateRule(): PropertyDecorator {
  return ValidateBy({
    name: 'isProductPriceUpdateRule',
    validator: {
      validate(value: unknown) {
        try {
          normalizeProductPriceUpdateRule(value);
          return true;
        } catch {
          return false;
        }
      },
      defaultMessage: () => 'product:invalid_price_update_rule',
    },
  });
}

export function IsProductPriceUpdateDivisor(): PropertyDecorator {
  return ValidateBy({
    name: 'isProductPriceUpdateDivisor',
    validator: {
      validate(value: unknown) {
        try {
          normalizeProductPriceUpdateDivisor(value);
          return true;
        } catch {
          return false;
        }
      },
      defaultMessage: () => 'product:invalid_price_update_divisor',
    },
  });
}
