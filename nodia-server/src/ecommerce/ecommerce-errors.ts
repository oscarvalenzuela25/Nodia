import type { QuoteDto } from './dto/guest-cart.dto.js';
import { HttpException } from '@nestjs/common';

export function ecommerceError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  return new HttpException(
    { code, error: code, message: `business:ecommerce.${message}`, ...(fields && { fields }) },
    status,
  );
}

// Only these server-constructed projections may cross the redacting HTTP filter.
type Conflict = { code: 'CART_LOCKED'; activeAttemptId: string | null; lastAttemptId: string | null }
  | { code: 'INVENTORY_UNAVAILABLE'; variantIds: string[] }
  | { code: 'QUOTE_CHANGED'; quote?: QuoteDto };

export class CheckoutConflict extends HttpException {
  readonly projection: object;

  constructor(data: Conflict) {
    const { code } = data;
    const projection = data.code === 'CART_LOCKED'
      ? { activeAttemptId: data.activeAttemptId, lastAttemptId: data.lastAttemptId }
      : data.code === 'INVENTORY_UNAVAILABLE' ? { variantIds: data.variantIds }
        : data.quote ? { quote: data.quote } : {};
    super({ code, error: code, message: 'business:ecommerce.' + code.toLowerCase(), ...projection }, 409);
    this.projection = projection;
  }
}
