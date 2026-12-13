import type { CheckoutTerms } from './cart-pilot.js';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CartDto, EcommerceCreateQuoteDto, QuoteDto } from '../dto/guest-cart.dto.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { type Cart, type CheckedLine } from './cart-catalog.js';
import { cartSeconds, quoteSeconds } from './cart-pilot.js';
import { type PublishedCheckoutConfig } from './config.js';
import { type Session, commandHash, sealAddress } from './guest-session.js';
import { calculateQuote, type refreshDeliveryOption } from './quote-rules.js';

const columns = `id AS "cartId",version::text,status,expires_at AS "expiresAt",
  active_attempt_id AS "activeAttemptId",last_attempt_id AS "lastAttemptId"`;

export type Context = { tx: EntityManager; scope: CatalogScope; guest: Session };
const keys = ({ scope, guest }: Context) => [scope.businessId, scope.storeId, guest.id];

export async function currentCart(context: Context) {
  const { tx } = context;
  type HistoryRow = Cart | (Omit<Cart, 'status'> & { status: 'expired' });
  const [cart] = await tx.query<HistoryRow[]>(`
    SELECT ${columns} FROM ecommerce_carts
    WHERE business_id=$1 AND store_id=$2 AND session_id=$3
    ORDER BY ecommerce_carts.version DESC LIMIT 1 FOR UPDATE`, keys(context));
  if (!cart || cart.status === 'expired') return;
  if (cart.status !== 'open') return cart;
  const [expired] = await tx.query<{ id: string }[]>(`
    WITH closed AS (
      UPDATE ecommerce_carts SET status='expired'
      WHERE business_id=$1 AND store_id=$2 AND session_id=$3 AND id=$4
        AND status='open' AND expires_at<=clock_timestamp() RETURNING id
    ) SELECT id FROM closed`, [...keys(context), cart.cartId]);
  return expired ? undefined : cart;
}

// Versions never restart within a guest session. A stale tab cannot edit a replacement cart.
export async function startCart(context: Context) {
  const [cart] = await context.tx.query<Cart[]>(`
    INSERT INTO ecommerce_carts(business_id,store_id,session_id,version,expires_at)
    VALUES ($1,$2,$3,
      coalesce((SELECT max(version) FROM ecommerce_carts WHERE session_id=$3),0)+1,
      least(clock_timestamp()+make_interval(secs=>$4),$5::timestamptz))
    RETURNING ${columns}`, [...keys(context), cartSeconds, context.guest.expiresAt]);
  return cart;
}

export async function receipt(ctx: Context, operation: 'cart' | 'quote', key: string, payload: object) {
  const digest = commandHash(ctx.guest, payload);
  const identity = [...keys(ctx), operation, key];
  const [row] = await ctx.tx.query<{ digest: string; result: { cart?: CartDto; quoteId?: string } }[]>(`
    SELECT digest,result FROM ecommerce_cart_receipts WHERE business_id=$1 AND store_id=$2
      AND session_id=$3 AND operation=$4 AND request_key=$5`, identity);
  if (row && row.digest !== digest) throw ecommerceError(409, 'IDEMPOTENCY_KEY_REUSED', 'idempotency_key_reused');
  return {
    previous: row?.result,
    save: (cartId: string, result: { cart: CartDto } | { quoteId: string }) => ctx.tx.query(`
      INSERT INTO ecommerce_cart_receipts(business_id,store_id,session_id,operation,request_key,cart_id,digest,result)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`, [...identity, cartId, digest, JSON.stringify(result)]),
  };
}

export async function recoverQuote(ctx: Context, id: string): Promise<QuoteDto> {
  const [quote] = await ctx.tx.query<{ snapshot: { summary: QuoteDto } }[]>(`
    SELECT q.snapshot FROM ecommerce_checkout_quotes q JOIN ecommerce_carts c
      ON c.business_id=q.business_id AND c.store_id=q.store_id AND c.id=q.cart_id
    WHERE q.business_id=$1 AND q.store_id=$2 AND c.session_id=$3 AND q.id=$4
      AND q.expires_at>clock_timestamp()`, [...keys(ctx), id]);
  if (!quote) throw ecommerceError(409, 'QUOTE_EXPIRED', 'quote_expired');
  return quote.snapshot.summary;
}

type QuoteSelection = {
  delivery: EcommerceCreateQuoteDto['delivery'];
  deliveryOptionId: string | typeof refreshDeliveryOption;
};

export function prepareQuote(ctx: Context, cart: Cart, input: QuoteSelection,
  lines: CheckedLine[], config: PublishedCheckoutConfig, terms: CheckoutTerms, at: Date, civilNow: Date) {
  const { tx, scope, guest } = ctx;
  const { delivery, tax, deliveryRevisionId, taxRevisionId } = config;
  const calculated = calculateQuote(delivery, tax, lines, civilNow, input.deliveryOptionId,
    input.delivery, deliveryRevisionId);
  const policyRevisionIds = { delivery: deliveryRevisionId, tax: taxRevisionId, terms: terms.termsRevisionId };
  const details = {
    policyRevisionIds, ...calculated, sellerName: terms.sellerName,
    termsText: terms.termsText, termsLocale: terms.termsLocale, supportEmail: terms.supportEmail,
    lines: calculated.lines.map((line, i) => ({
      ...line, title: lines[i].title, optionValues: lines[i].optionValues,
    })),
  };
  const address = input.delivery.kind === 'shipping' ? input.delivery.address : null;
  const source = {
    businessId: scope.businessId, storeId: scope.storeId, cartId: cart.cartId, catalogRevision: scope.catalogRevision,
    storeVersion: scope.storeVersion, contentRevision: scope.contentRevision, locationId: delivery.locationId,
    rounding: tax.rounding, priceMode: tax.priceMode,
    lines: lines.map(({ variantId, productId, publicationId, productVersion, priceSource, quantity }) =>
      ({ variantId, productId, publicationId, productVersion, priceSource, quantityMillis: String(quantity * 1000) })),
    addressCommitment: address && commandHash(guest, address),
  };
  return { source, details, save };

  async function save() {
    const quoteId = randomUUID();
    const expiry = new Date(Math.min(at.getTime() + quoteSeconds * 1000, cart.expiresAt.getTime()));
    const presented = { quoteId, cartVersion: cart.version, expiresAt: expiry.toISOString(), ...details };
    const fingerprint = ecommerceDigest({ presented, source });
    const summary = { ...presented, fingerprint };
    const sealed = address && sealAddress(guest, fingerprint, address);
    await tx.query(`
      INSERT INTO ecommerce_checkout_quotes
        (business_id,store_id,id,cart_id,cart_version,created_at,expires_at,policy_revision_ids,
          delivery_revision_id,tax_revision_id,fingerprint,snapshot,sealed_address)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12::jsonb,$13)`,
    [scope.businessId,scope.storeId,quoteId,cart.cartId,cart.version,at,expiry,JSON.stringify(presented.policyRevisionIds),
      deliveryRevisionId,taxRevisionId,fingerprint,JSON.stringify({ source, summary }),sealed]);
    return summary;
  }
}

export function saveQuote(ctx: Context, cart: Cart, input: EcommerceCreateQuoteDto,
  lines: CheckedLine[], config: PublishedCheckoutConfig, terms: CheckoutTerms, at: Date, civilNow: Date) {
  return prepareQuote(ctx, cart, input, lines, config, terms, at, civilNow).save();
}
