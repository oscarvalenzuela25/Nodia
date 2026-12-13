import type { EntityManager } from 'typeorm';
import { catalogPrice } from '../../product/product-catalog.js';
import type { CartDto, CartLineDto } from '../dto/guest-cart.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { readAvailability } from '../inventory/read-availability.js';
import { variantValues } from '../storefront/catalog-query.js';
import {
  currentListing, listingPublication, listingVariants, variantSku, visibleSku,
} from '../storefront/storefront-catalog-sql.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { maxCartLines, maxCartUnits, type QuoteLine } from './quote-rules.js';

export type Cart = Pick<CartDto, 'cartId' | 'version' | 'status' | 'activeAttemptId' | 'lastAttemptId'> &
  { expiresAt: Date };
export type ItemEdit = { variantId: string; quantity: number | null };
type Entry = { variantId: string; quantity: number };
type Source = {
  variantId: string; productId: string; listingId: string; publicationId: string; productVersion: string;
  title: string; values: unknown; is_offer_enabled: boolean; sale_price: number; offer_price: number | null;
};
export type CheckedLine = QuoteLine & {
  publicationId: string; productVersion: string; priceSource: 'regular' | 'offer';
  title: string; optionValues: CartLineDto['optionValues'];
};

export function editEntries(entries: Entry[], edit: ItemEdit) {
  const next = entries.filter(entry => entry.variantId !== edit.variantId);
  if (edit.quantity === null) {
    if (next.length === entries.length) throw ecommerceError(404, 'CART_LINE_NOT_FOUND', 'cart_line_missing');
  } else {
    next.push({ variantId: edit.variantId, quantity: edit.quantity });
  }
  if (next.length > maxCartLines || next.reduce((sum, entry) => sum + entry.quantity, 0) > maxCartUnits)
    throw ecommerceError(409, 'CART_LIMIT', 'cart_limit_exceeded');
  return next.sort((a, b) => a.variantId < b.variantId ? -1 : a.variantId > b.variantId ? 1 : 0);
}

type ProductLock = 'read' | 'reserve';

async function published(tx: EntityManager, scope: CatalogScope, ids: string[], lock: ProductLock) {
  if (!ids.length) return [];
  // Lock in Product order. The availability query is a separate statement after any wait.
  return tx.query<Source[]>(`
    SELECT variant.variant_id AS "variantId",sku.id AS "productId",candidate.title,
      variant.listing_id AS "listingId", variant.publication_id AS "publicationId",
      sku.version::text AS "productVersion",sku.sale_price,sku.is_offer_enabled,sku.offer_price,
      frozen.value->'values' AS values
    FROM ecommerce_public_variants variant ${variantSku}
    JOIN ecommerce_public_listings candidate ON ${listingVariants}
    ${currentListing}
    ${listingPublication}
    JOIN LATERAL jsonb_array_elements(publication.snapshot->'variants') frozen(value)
      ON frozen.value->>'id'=variant.variant_id::text
    WHERE variant.business_id=$1 AND variant.store_id=$2 AND variant.variant_id=ANY($3::uuid[])
      AND ${visibleSku}
    ORDER BY sku.id FOR ${lock === 'reserve' ? 'UPDATE' : 'SHARE'} OF sku`, [scope.businessId, scope.storeId, ids]);
}

export async function cartView(tx: EntityManager, scope: CatalogScope, cart: Cart, edit?: ItemEdit,
  lock: ProductLock = 'read') {
  const keys = [scope.businessId, scope.storeId, cart.cartId];
  const saved = await tx.query<Entry[]>(`
    SELECT variant_id AS "variantId",quantity FROM ecommerce_cart_lines
    WHERE business_id=$1 AND store_id=$2 AND cart_id=$3 ORDER BY variant_id`, keys);
  const entries = edit ? editEntries(saved, edit) : saved;
  const sources = await published(tx, scope, entries.map(line => line.variantId), lock);
  const byId = new Map(sources.map(row => [row.variantId, row]));
  const inventory = sources.length ? (await readAvailability(tx, scope, sources.map(s => s.productId))).items : [];
  const stock = new Map(inventory.map(item => [item.variantId, item]));
  const checked: CheckedLine[] = [];
  let subtotal = 0n, discount = 0n, priced = true;
  const lines = entries.map((entry): CartLineDto => {
    const source = byId.get(entry.variantId);
    const item = stock.get(entry.variantId);
    const price = source && catalogPrice(source);
    const base = source && catalogPrice({ ...source, is_offer_enabled: false }).effective_price;
    if (!source || !price || !price.price_source || price.effective_price === null || base == null ||
        BigInt(price.effective_price) > BigInt(base)) {
      priced = false;
      return { ...entry, title: null, optionValues: [], unitBaseMinor: null, unitEffectiveMinor: null,
        availability: 'unavailable', reasonCode: source ? 'PRICE_INVALID' : 'NOT_PUBLISHED' };
    }
    const { productId, publicationId, productVersion, title } = source;
    const common = { ...entry, title, optionValues: variantValues(source.values),
      unitBaseMinor: base, unitEffectiveMinor: price.effective_price };
    subtotal += BigInt(base) * BigInt(entry.quantity);
    discount += (BigInt(base) - BigInt(price.effective_price)) * BigInt(entry.quantity);
    if (!item?.locationId || item.productId !== productId || item.availableMillis === null ||
      (!item.isSellable && item.reasonCode !== 'INSUFFICIENT'))
      return { ...common, availability: 'unavailable', reasonCode: item?.reasonCode ?? 'UNKNOWN' };
    if (BigInt(item.availableMillis) < BigInt(entry.quantity) * 1000n)
      return { ...common, availability: 'insufficient', reasonCode: 'INSUFFICIENT' };
    checked.push({ ...common, productId, locationId: item.locationId, publicationId, productVersion,
      priceSource: price.price_source });
    return { ...common, availability: 'available' };
  });
  if (edit) {
    const { variantId, quantity } = edit;
    if (quantity === null) {
      await tx.query(`DELETE FROM ecommerce_cart_lines
        WHERE business_id=$1 AND store_id=$2 AND cart_id=$3 AND variant_id=$4`, [...keys, variantId]);
    } else {
      const source = byId.get(variantId);
      if (!source) throw ecommerceError(404, 'VARIANT_NOT_FOUND', 'variant_missing');
      if (!checked.some(line => line.variantId === variantId)) throw stockConflict();
      await tx.query(`
        INSERT INTO ecommerce_cart_lines(business_id,store_id,cart_id,variant_id,quantity,listing_id,product_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (business_id,store_id,cart_id,variant_id) DO UPDATE SET quantity=excluded.quantity`,
      [...keys, variantId, quantity, source.listingId, source.productId]);
    }
    await tx.query('UPDATE ecommerce_carts SET version=version+1 WHERE business_id=$1 AND store_id=$2 AND id=$3', keys);
  }
  const dto: CartDto = {
    ...cart, version: edit ? String(BigInt(cart.version) + 1n) : cart.version, expiresAt: cart.expiresAt.toISOString(),
    currency: scope.currency, lines, subtotalMinor: priced ? String(subtotal) : null,
    discountMinor: priced ? String(discount) : null,
  };
  return { dto, checked };
}

function stockConflict() {
  return ecommerceError(409, 'INVENTORY_INSUFFICIENT', 'insufficient_inventory');
}

export function requiredLines({ dto, checked }: Awaited<ReturnType<typeof cartView>>) {
  if (!dto.lines.length) throw ecommerceError(409, 'INVALID_CART', 'invalid_cart');
  if (checked.length !== dto.lines.length) throw stockConflict();
  return checked;
}
