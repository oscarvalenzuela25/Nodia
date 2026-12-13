import { Injectable } from '@nestjs/common';
import { AttemptPilot, validConnection } from '../checkout/attempt-pilot.js';
import { AttemptScope } from '../checkout/attempt-scope.js';
import { CartPilot, resolveCheckoutTerms } from '../checkout/cart-pilot.js';
import { currentCart } from '../checkout/cart-repository.js';
import { consumeBudget, lockGuest, requireCsrf, type GuestHeaders } from '../checkout/guest-session.js';
import { saveOrder } from '../checkout/order-repository.js';
import { normalizeOrderInput, reviewOrder, type OrderInput } from '../checkout/order-review.js';
import type { AttemptReceiptDto } from '../dto/create-attempt.dto.js';
import { ecommerceDigest, ecommerceRequestKey } from '../ecommerce-command.js';
import { CheckoutConflict, ecommerceError } from '../ecommerce-errors.js';

@Injectable()
export class CreateAttemptUseCase {
  constructor(private readonly authority: AttemptScope, private readonly carts: CartPilot,
    private readonly pilot: AttemptPilot) {}

  async execute(headers: GuestHeaders, body: OrderInput): Promise<AttemptReceiptDto> {
    const result = await this.authority.execute(headers, 'create', async ({ tx, scope, active }) => {
      const guest = await lockGuest(tx, scope, headers.cookie, false);
      requireCsrf(guest, headers.csrf);
      await consumeBudget(tx, 'session:' + guest.id, 120);
      const key = ecommerceRequestKey(headers.requestKey);
      const input = normalizeOrderInput(body);
      const digest = ecommerceDigest({ input, sessionId: guest.id, key });
      const [existing] = await tx.query<{ digest: string; result: AttemptReceiptDto }[]>(`
        SELECT command_digest AS digest,result FROM ecommerce_checkout_receipts
        WHERE business_id=$1 AND store_id=$2 AND session_id=$3 AND request_key=$4`,
      [scope.businessId, scope.storeId, guest.id, key]);
      if (existing) {
        if (existing.digest !== digest) throw ecommerceError(409, 'IDEMPOTENCY_KEY_REUSED', 'idempotency_key_reused');
        return existing.result;
      }
      const connection = this.pilot.connection(scope);
      if (!active || !this.carts.enabled || !this.carts.termsRevisionId || scope.currency !== 'CLP'
          || !validConnection(connection)) throw ecommerceError(409, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
      const context = { tx, scope, guest };
      const cart = await currentCart(context);
      if (!cart || cart.status === 'converted') throw ecommerceError(409, 'CART_EXPIRED', 'cart_expired');
      if (cart.status !== 'open') throw new CheckoutConflict({ code: 'CART_LOCKED',
        activeAttemptId: cart.activeAttemptId, lastAttemptId: cart.lastAttemptId,
      });
      const [blocked] = await tx.query<{ id: string }[]>(`
        SELECT id FROM ecommerce_payment_attempts WHERE business_id=$1 AND store_id=$2 AND cart_id=$3
          AND (conflict OR status IN ('uncertain','attention_required','confirmed')) LIMIT 1`,
      [scope.businessId, scope.storeId, cart.cartId]);
      if (blocked) throw new CheckoutConflict({
        code: 'CART_LOCKED', activeAttemptId: cart.activeAttemptId, lastAttemptId: blocked.id,
      });
      const review = await reviewOrder(context, cart, input, await resolveCheckoutTerms(this.carts, context), date => this.carts.businessNow(date));
      if (review.changed) return review;
      return saveOrder(context, cart, review, connection, { key, digest });
    });
    // A replacement quote must commit even though the client must explicitly accept it again.
    if ('changed' in result) throw new CheckoutConflict({ code: 'QUOTE_CHANGED',
      ...(result.quote && { quote: result.quote }),
    });
    return result;
  }
}
