import { HttpException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CartPilot, resolveCheckoutTerms } from '../checkout/cart-pilot.js';
import { cartView, requiredLines, type Cart } from '../checkout/cart-catalog.js';
import { currentCart, receipt, recoverQuote, saveQuote, startCart, type Context } from '../checkout/cart-repository.js';
import { readCheckoutConfig } from '../checkout/config.js';
import { consumeBudget, csrfToken, lockGuest, requireCsrf, type GuestHeaders } from '../checkout/guest-session.js';
import { deliveryOptions } from '../checkout/quote-rules.js';
import type { CartResponseDto, EcommerceCreateQuoteDto, DeliveryChoicesDto, EcommerceDeliveryOptionsDto, QuoteDto } from '../dto/guest-cart.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { CheckoutConflict, ecommerceError } from '../ecommerce-errors.js';
import { lockInventoryScope } from '../inventory/inventory-position.js';
import { CatalogScopeRepository } from '../storefront/catalog-scope.repository.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

type Action =
  | { kind: 'read' }
  | { kind: 'start' }
  | { kind: 'edit'; variantId: string; quantity: number | null }
  | { kind: 'options'; input: EcommerceDeliveryOptionsDto }
  | { kind: 'quote'; input: EcommerceCreateQuoteDto };

export interface GuestResult {
  body: CartResponseDto | DeliveryChoicesDto | QuoteDto;
  created?: boolean;
  newSecret?: string;
  csrf?: string;
}

function disabled(): never {
  throw ecommerceError(409, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
}

function missing(): never {
  throw ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
}

export function expectedVersion(value?: string) {
  if (!value) throw ecommerceError(428, 'PRECONDITION_REQUIRED', 'cart_version_required');
  if (!/^"[1-9]\d{0,18}"$/.test(value)) throw ecommerceError(412, 'VERSION_CONFLICT', 'cart_changed');
  return value.slice(1, -1);
}

function editable(cart: Cart | undefined, expected: string): Cart {
  if (!cart) throw ecommerceError(409, 'CART_EXPIRED', 'cart_expired');
  if (cart.status !== 'open') throw new CheckoutConflict({ code: 'CART_LOCKED',
    activeAttemptId: cart.activeAttemptId, lastAttemptId: cart.lastAttemptId,
  });
  if (cart.version !== expected) throw ecommerceError(412, 'VERSION_CONFLICT', 'cart_changed');
  return cart;
}

@Injectable()
export class GuestCartUseCase {
  constructor(private readonly db: DataSource, private readonly scopes: CatalogScopeRepository,
    private readonly pilot: CartPilot) {}

  async execute(headers: GuestHeaders, action: Action): Promise<GuestResult> {
    const host = normalizeStorefrontHost(headers.host);
    if (!host) missing();
    const read = action.kind === 'read';
    if ((!read || headers.origin !== undefined) && headers.origin !== 'https://' + host)
      throw ecommerceError(403, 'ORIGIN_INVALID', 'guest_denied');
    try {
      const initial = await this.scopes.find(host);
      if (!initial || initial.host !== host) missing();
      if (!this.pilot.enabled || !this.pilot.termsRevisionId || !this.pilot.termsFor(initial)) {
        if (read) return { body: { cart: null } };
        disabled();
      }
      await consumeBudget(this.db, 'host:' + host, 1200);
      return await this.db.transaction('READ COMMITTED', async tx => {
        await tx.query("SET LOCAL lock_timeout='3s'");
        const active = await lockInventoryScope(tx, initial);
        // Re-resolve canonical host and publication under the business/store barrier.
        const scope = await this.scopes.find(host, tx);
        if (!scope || scope.host !== host || scope.storeId !== initial.storeId ||
            scope.businessId !== initial.businessId) missing();
        const guest = await lockGuest(tx, scope, headers.cookie, read);
        if (!read) requireCsrf(guest, headers.csrf);
        await consumeBudget(tx, 'session:' + guest.id, 120);
        const ctx = { tx, scope, guest };
        if (read) {
          const cart = await currentCart(ctx);
          const dto = cart && (await cartView(tx, scope, cart)).dto;
          if (cart?.status === 'open') await this.observed(ctx, cart);
          return { body: { cart: dto ?? null },
            csrf: csrfToken(guest), ...(guest.fresh && { newSecret: guest.secret }) };
        }
        if (action.kind === 'start') {
          const record = await receipt(ctx, 'cart', ecommerceRequestKey(headers.requestKey), {});
          if (record.previous?.cart) return { body: { cart: record.previous.cart } };
          if (!active || scope.currency !== 'CLP') disabled();
          const previous = await currentCart(ctx);
          const created = !previous || previous.status === 'converted';
          const current = created ? await startCart(ctx) : previous;
          const { dto: cart } = await cartView(tx, scope, current);
          if (current.status === 'open') await this.observed(ctx, current);
          await record.save(cart.cartId, { cart });
          return { body: { cart }, created };
        }
        if (action.kind === 'quote') {
          const record = await receipt(ctx, 'quote', ecommerceRequestKey(headers.requestKey), action.input);
          if (record.previous?.quoteId) return { body: await recoverQuote(ctx, record.previous.quoteId) };
          if (!active || scope.currency !== 'CLP') disabled();
          const cart = editable(await currentCart(ctx), action.input.cartVersion);
          const { lines, config, now, civilNow } = await this.prepare(ctx, cart);
          const quote = await saveQuote(ctx, cart, action.input, lines, config, await resolveCheckoutTerms(this.pilot, ctx), now, civilNow);
          await record.save(cart.cartId, { quoteId: quote.quoteId });
          return { body: quote };
        }
        if (!active || scope.currency !== 'CLP') disabled();
        if (action.kind === 'options') {
          const cart = editable(await currentCart(ctx), action.input.cartVersion);
          const { lines, config, civilNow } = await this.prepare(ctx, cart);
          return { body: deliveryOptions(config.delivery, lines, civilNow, action.input.destination,
            config.deliveryRevisionId) };
        }
        const cart = editable(await currentCart(ctx), expectedVersion(headers.ifMatch));
        const { dto } = await cartView(tx, scope, cart, action);
        await this.observed(ctx, cart);
        return { body: { cart: dto } };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw ecommerceError(503, 'CART_UNAVAILABLE', 'cart_unavailable');
    }
  }

  private async observed({ tx, guest }: Context, cart: Cart): Promise<Date> {
    const [{ now }] = await tx.query<{ now: Date }[]>('SELECT clock_timestamp() AS now');
    if (now >= cart.expiresAt || now >= guest.expiresAt) throw ecommerceError(409, 'CART_EXPIRED', 'cart_expired');
    return now;
  }

  private async prepare(ctx: Context, cart: Cart) {
    const lines = requiredLines(await cartView(ctx.tx, ctx.scope, cart));
    const config = await readCheckoutConfig(ctx.tx, ctx.scope);
    if (!config) disabled();
    const now = await this.observed(ctx, cart);
    return { lines, config, now, civilNow: this.pilot.businessNow(now) };
  }
}
