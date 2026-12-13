import type { CheckoutTerms } from './cart-pilot.js';
import { HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { isEmail, isUUID, validateSync } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { ShippingAddressDto, type EcommerceCreateQuoteDto, type QuoteDto } from '../dto/guest-cart.dto.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { CheckoutConflict, ecommerceError } from '../ecommerce-errors.js';
import { cartView, type Cart, type CheckedLine } from './cart-catalog.js';
import { prepareQuote, type Context } from './cart-repository.js';
import { readCheckoutConfig } from './config.js';
import { commandHash, openAddress } from './guest-session.js';
import { refreshDeliveryOption } from './quote-rules.js';

export type OrderInput = {
  quoteId: string;
  cartVersion: string;
  contact: { name: string; email: string; phone?: string };
  acceptedPolicyRevisionIds: QuoteDto['policyRevisionIds'];
};

type Review =
  | { changed: true; quote?: QuoteDto }
  | { changed: false; lines: CheckedLine[]; summary: QuoteDto; customer: object; snapshot: object; locationId: string };

type StoredQuote = {
  snapshot: { summary: QuoteDto; source: ReturnType<typeof prepareQuote>['source'] };
  cartVersion: string;
  expiresAt: Date;
  policyRevisionIds: QuoteDto['policyRevisionIds'];
  deliveryRevisionId: string;
  taxRevisionId: string;
  fingerprint: string;
  sealed: Buffer | null;
};

function invalid(field: string): never {
  throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', { [field]: 'business:ecommerce.invalid_input' });
}

function normalize(value: string, field: string, limit: number) {
  if (typeof value !== 'string' || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)) invalid(field);
  const text = value.normalize('NFC').trim();
  if (!text || [...text].length > limit) invalid(field);
  return text;
}

export function normalizeOrderInput(input: OrderInput): OrderInput {
  const name = normalize(input.contact.name, 'contact.name', 120).replace(/\s+/gu, ' ');
  const email = normalize(input.contact.email, 'contact.email', 254);
  if (!isEmail(email)) invalid('contact.email');
  const at = email.lastIndexOf('@');
  const contact: OrderInput['contact'] = { name, email: email.slice(0, at) + email.slice(at).toLowerCase() };
  if (input.contact.phone !== undefined) {
    const text = normalize(input.contact.phone, 'contact.phone', 32);
    const phone = parsePhoneNumberFromString(text, { defaultCountry: 'CL', extract: false });
    if (!phone?.isValid() || phone.ext) invalid('contact.phone');
    contact.phone = phone.number;
  }
  const { delivery, tax, terms } = input.acceptedPolicyRevisionIds;
  return {
    quoteId: input.quoteId.toLowerCase(), cartVersion: input.cartVersion, contact,
    acceptedPolicyRevisionIds: { delivery: delivery.toLowerCase(), tax: tax.toLowerCase(), terms: terms.toLowerCase() },
  };
}

function unavailable(): never {
  throw ecommerceError(409, 'QUOTE_EXPIRED', 'quote_expired');
}

async function lockQuote({ tx, scope, guest }: Context, cart: Cart, quoteId: string) {
  const [row] = await tx.query<StoredQuote[]>(`
    SELECT q.snapshot,q.cart_version::text AS "cartVersion",q.expires_at AS "expiresAt",
      q.policy_revision_ids AS "policyRevisionIds",q.delivery_revision_id AS "deliveryRevisionId",
      q.tax_revision_id AS "taxRevisionId",q.fingerprint,q.sealed_address AS sealed
    FROM ecommerce_checkout_quotes q JOIN ecommerce_carts c
      ON c.business_id=q.business_id AND c.store_id=q.store_id AND c.id=q.cart_id
    WHERE q.business_id=$1 AND q.store_id=$2 AND c.session_id=$3 AND c.id=$4 AND q.id=$5
      AND q.status='open' AND c.status='open' FOR UPDATE OF q`,
  [scope.businessId, scope.storeId, guest.id, cart.cartId, quoteId]);
  if (!row?.snapshot?.summary || !row.snapshot.source) unavailable();
  const { summary, source } = row.snapshot;
  const { fingerprint, ...presented } = summary;
  if (row.fingerprint !== fingerprint || ecommerceDigest({ presented, source }) !== fingerprint
      || summary.quoteId !== quoteId || summary.cartVersion !== row.cartVersion
      || summary.expiresAt !== row.expiresAt.toISOString()
      || source.businessId !== scope.businessId || source.storeId !== scope.storeId || source.cartId !== cart.cartId
      || summary.policyRevisionIds?.delivery !== row.deliveryRevisionId
      || summary.policyRevisionIds.tax !== row.taxRevisionId
      || ecommerceDigest(summary.policyRevisionIds) !== ecommerceDigest(row.policyRevisionIds)) unavailable();
  return row;
}

function recoverDelivery({ guest }: Context, row: StoredQuote): EcommerceCreateQuoteDto['delivery'] {
  const { summary: { delivery }, source } = row.snapshot;
  if (delivery.kind === 'pickup') {
    if (row.sealed || source.addressCommitment !== null || !delivery.pickupPointId || !isUUID(delivery.pickupPointId))
      unavailable();
    return { kind: 'pickup', pickupPointId: delivery.pickupPointId };
  }
  if (delivery.kind !== 'shipping' || !row.sealed) unavailable();
  let raw: unknown;
  try {
    raw = openAddress(guest, row.fingerprint, row.sealed);
  } catch {
    unavailable();
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || commandHash(guest, raw) !== source.addressCommitment)
    unavailable();
  const address = plainToInstance(ShippingAddressDto, raw);
  if (address.countryCode !== 'CL' || validateSync(address, { whitelist: true, forbidNonWhitelisted: true }).length)
    unavailable();
  return { kind: 'shipping', address };
}

function inventoryUnavailable(variantIds: string[]): never {
  throw new CheckoutConflict({ code: 'INVENTORY_UNAVAILABLE', variantIds });
}

// The caller holds the business, store, session and cart locks and commits a
// replacement quote before reporting QUOTE_CHANGED. No order exists on that path.
export async function reviewOrder(ctx: Context, cart: Cart, input: OrderInput, terms: CheckoutTerms,
  businessNow: (date: Date) => Date): Promise<Review> {
  const { tx, scope, guest } = ctx;
  if (!tx.queryRunner?.isTransactionActive) throw new Error('checkout:transaction_required');
  const row = await lockQuote(ctx, cart, input.quoteId);
  const { summary, source } = row.snapshot;
  const delivery = recoverDelivery(ctx, row);
  // A shared lock followed by an upgrade during reserve would deadlock two buyers.
  const { dto, checked: lines } = await cartView(tx, scope, cart, undefined, 'reserve');
  const config = await readCheckoutConfig(tx, scope);
  const [{ now }] = await tx.query<{ now: Date }[]>('SELECT clock_timestamp() AS now');
  if (now >= cart.expiresAt || now >= guest.expiresAt) throw ecommerceError(409, 'CART_EXPIRED', 'cart_expired');
  const affected = dto.lines.filter(line => line.availability !== 'available');
  if (affected.length) inventoryUnavailable(affected.map(line => line.variantId));
  if (!config || !lines.length) return { changed: true };
  const civilNow = businessNow(now);
  const address = delivery.kind === 'shipping' ? delivery.address : undefined;
  let prepared: ReturnType<typeof prepareQuote>;
  try {
    prepared = prepareQuote(ctx, cart, { delivery, deliveryOptionId: refreshDeliveryOption },
      lines, config, terms, now, civilNow);
  } catch (error) {
    if (error instanceof HttpException && error.getStatus() === 409) return { changed: true };
    throw error;
  }
  const { source: current, details } = prepared;
  // A stock-only Product version change or unrelated catalog edit does not
  // invalidate an otherwise identical offer. Retain both observations for audit.
  const sameProducts = source.lines.length === lines.length && source.lines.every((previous, i) =>
    previous.productId === lines[i].productId && previous.variantId === lines[i].variantId
    && previous.priceSource === lines[i].priceSource);
  if (now >= row.expiresAt || input.cartVersion !== cart.version || summary.cartVersion !== cart.version
    || ecommerceDigest(input.acceptedPolicyRevisionIds) !== ecommerceDigest(summary.policyRevisionIds)
    || !sameProducts || source.locationId !== current.locationId
    || ecommerceDigest({ ...summary, ...details }) !== ecommerceDigest(summary)) {
    return { changed: true, quote: await prepared.save() };
  }
  return {
    changed: false, lines, summary, locationId: current.locationId,
    customer: { contact: input.contact, ...(address && { address: {
      ...address, street: address.street.normalize('NFC'), houseNumber: address.houseNumber.normalize('NFC'),
      addressExtra: address.addressExtra?.normalize('NFC'),
    } }) },
    snapshot: {
      source, summary, current, acceptedPolicyRevisionIds: input.acceptedPolicyRevisionIds,
      fiscalModel: config.tax.fiscalModel, validationRef: config.tax.validationRef,
    },
  };
}
