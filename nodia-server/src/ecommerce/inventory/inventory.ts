import type { EntityManager } from 'typeorm';
import { currentListing, listingPublication, listingVariants } from '../storefront/storefront-catalog-sql.js';
import { applyEffect, moveStock } from './inventory-effects.js';
import {
  fail, normalizeReservation, validateIds, wholeMillis, type InventoryLine, type InventoryScope, type ReservationCommand,
} from './inventory-policy.js';
import {
  assertTracked, balance, lockedPositions, lockInventoryScope, lockProducts, type LockedPosition,
} from './inventory-position.js';

export { enroll, setEnrollment } from './inventory-position.js';

type State = 'held' | 'converted' | 'released' | 'expired';
type Hold = { id: string; state: State; orderId: string; expired: boolean };
type Close = { reservationId: string; effectId: string };
type Capture = Close & { orderId: string };
type Restock = {
  orderId: string; orderLineId: string; receiptDispositionId: string;
  productId: string; quantityMillis: string; effectId: string;
};

function checkPosition(row: LockedPosition) {
  assertTracked(row);
  if (row.state !== 'enabled') fail('INVENTORY_NOT_ELIGIBLE');
}

function lineData(lines: InventoryLine[]) {
  return JSON.stringify(lines.map(line => ({
    product_id: line.productId, variant_id: line.variantId, qty: line.quantityMillis,
  })));
}

async function reservationLines(tx: EntityManager, scope: InventoryScope, id: string) {
  const lines = await tx.query<InventoryLine[]>(`
    SELECT product_id AS "productId",variant_id AS "variantId",quantity_millis AS "quantityMillis"
    FROM ecommerce_inventory_reservation_lines
    WHERE business_id=$1 AND store_id=$2 AND reservation_id=$3 ORDER BY product_id`,
  [scope.businessId, scope.storeId, id]);
  if (!lines.length) fail('INVENTORY_NOT_FOUND', 404);
  return lines;
}

export async function reserve(tx: EntityManager, scope: InventoryScope, input: ReservationCommand) {
  const command = normalizeReservation(input);
  const { lines, reservationId, checkoutAttemptId, orderId, purpose, expiresAt } = command;
  const active = await lockInventoryScope(tx, scope);
  const ids = lines.map(line => line.productId);
  await lockProducts(tx, scope.businessId, ids);
  return applyEffect(tx, scope, 'reserve', reservationId, [command], async () => {
    const initial = purpose === 'initial';
    if (initial && !active) fail('INVENTORY_NOT_ELIGIBLE');
    const rows = await lockedPositions(tx, scope.businessId, ids);
    const keys = [scope.businessId, scope.storeId];
    const now = rows[0].now;
    if (!initial) {
      // Reassignment uses the paid snapshot, never a new quote or a second capture.
      const [original] = await tx.query<{ id: string }[]>(`
        SELECT id FROM ecommerce_inventory_reservations
        WHERE business_id=$1 AND store_id=$2 AND checkout_attempt_id=$3 AND order_id=$4 AND purpose='initial'
          AND (state='expired' OR (state='held' AND expires_at<=$5)) FOR UPDATE`,
      [...keys, checkoutAttemptId, orderId, now]);
      if (!original || lineData(await reservationLines(tx, scope, original.id)) !== lineData(lines))
        fail('INVENTORY_NOT_ELIGIBLE');
    }
    const variants = await tx.query<{ product_id: string; listing_id: string }[]>(`
      SELECT v.product_id,v.listing_id FROM ecommerce_variants v
      JOIN jsonb_to_recordset($3::jsonb) x(product_id bigint,variant_id uuid)
        ON x.variant_id=v.id AND x.product_id=v.product_id
      WHERE v.business_id=$1 AND v.store_id=$2 AND (NOT $4::boolean OR EXISTS (
        SELECT FROM ecommerce_public_variants variant
        JOIN ecommerce_public_listings candidate ON ${listingVariants}
        ${currentListing}
        ${listingPublication}
        WHERE variant.business_id=v.business_id AND variant.store_id=v.store_id AND variant.variant_id=v.id
          AND variant.product_id=v.product_id AND variant.listing_id=v.listing_id
      )) ORDER BY v.product_id`, [...keys, lineData(lines), initial]);
    if (variants.length !== ids.length) fail('INVENTORY_NOT_FOUND', 404);
    for (const [index, row] of rows.entries()) {
      checkPosition(row);
      if ((initial && !row.published) || row.locationId !== rows[0].locationId) fail('INVENTORY_NOT_ELIGIBLE');
      if (balance(row) - Number(row.retained) < Number(lines[index].quantityMillis)) fail('INVENTORY_INSUFFICIENT');
    }
    const [hold] = await tx.query<{ id: string }[]>(`
      INSERT INTO ecommerce_inventory_reservations
        (business_id,store_id,id,location_id,checkout_attempt_id,order_id,purpose,expires_at,created_at)
      SELECT $1,$2,$3,$4,$5,$6,$7,$8::timestamptz,$9::timestamptz WHERE $8::timestamptz>$9::timestamptz
      ON CONFLICT DO NOTHING RETURNING id`,
    [...keys, reservationId, rows[0].locationId, checkoutAttemptId, orderId, purpose, expiresAt, now]);
    if (!hold) fail(Date.parse(expiresAt) <= Date.parse(now) ? 'RESERVATION_EXPIRED' : 'IDEMPOTENCY_KEY_REUSED');
    await tx.query(`
      INSERT INTO ecommerce_inventory_reservation_lines
        (business_id,store_id,reservation_id,location_id,listing_id,product_id,variant_id,quantity_millis)
      SELECT $1,$2,$3,$4,listing_id,product_id,variant_id,qty
      FROM jsonb_to_recordset($5::jsonb) x(listing_id uuid,product_id bigint,variant_id uuid,qty bigint)`,
    [...keys, reservationId, rows[0].locationId, JSON.stringify(lines.map((line, i) => ({
      listing_id: variants[i].listing_id, product_id: line.productId, variant_id: line.variantId, qty: line.quantityMillis,
    })))]);
    return { reservationId, state: 'held' as const, expiresAt };
  });
}

async function lockHold(tx: EntityManager, scope: InventoryScope, id: string) {
  validateIds(id);
  await lockInventoryScope(tx, scope);
  // Reservation lines are immutable. Discover keys without locking the header first.
  const lines = await reservationLines(tx, scope, id);
  const ids = lines.map(line => line.productId);
  await lockProducts(tx, scope.businessId, ids);
  const rows = await lockedPositions(tx, scope.businessId, ids);
  const now = rows[0].now;
  const [hold] = await tx.query<Hold[]>(`
    SELECT id,state,order_id AS "orderId",expires_at<=$4 AS expired
    FROM ecommerce_inventory_reservations WHERE business_id=$1 AND store_id=$2 AND id=$3 FOR UPDATE`,
  [scope.businessId, scope.storeId, id, now]);
  if (!hold) fail('INVENTORY_NOT_FOUND', 404);
  return { lines, rows, hold, now };
}

async function close(tx: EntityManager, scope: InventoryScope, reservationId: string,
  state: Exclude<State, 'held'>, now: string, reason: string) {
  await tx.query(`
    UPDATE ecommerce_inventory_reservations SET state=$4,closed_at=$5,resolution=$6
    WHERE business_id=$1 AND store_id=$2 AND id=$3 AND state='held'`,
  [scope.businessId, scope.storeId, reservationId, state, now, reason]);
}

export async function convert(tx: EntityManager, scope: InventoryScope, input: Capture) {
  const { reservationId, orderId, effectId } = input;
  validateIds(orderId);
  const { hold, rows, lines, now } = await lockHold(tx, scope, reservationId);
  return applyEffect(tx, scope, 'convert', effectId, [reservationId, orderId], async () => {
    if (hold.orderId !== orderId) fail('INVENTORY_NOT_FOUND', 404);
    if (hold.state === 'expired' || (hold.state === 'held' && hold.expired)) fail('RESERVATION_EXPIRED');
    if (hold.state !== 'held') fail('RESERVATION_CLOSED');
    const changes = rows.map((row, index) => {
      checkPosition(row);
      if (balance(row) < Number(row.retained)) fail('INVENTORY_RECONCILIATION_REQUIRED');
      return { row, delta: -Number(lines[index].quantityMillis) };
    });
    const movementIds = await moveStock(tx, scope, 'checkout_capture', orderId, effectId, changes);
    await close(tx, scope, reservationId, 'converted', now, 'checkout_capture');
    return { reservationId, orderId, state: 'converted' as const, movementIds };
  });
}

async function finish(tx: EntityManager, scope: InventoryScope, input: Close & { reason: string },
  operation: 'release' | 'expire' | 'checkout_close') {
  const { reservationId, effectId } = input;
  if (typeof input.reason !== 'string' || !/^[A-Za-z0-9_-]{1,50}$/.test(input.reason)) fail('INVALID_RELEASE_REASON', 400);
  const { hold, now } = await lockHold(tx, scope, reservationId);
  // Checkout can time out before the hold. Decide after the SKU locks, using the same expiry effect as Inventory.
  if (operation === 'checkout_close' && hold.state !== 'held') return { reservationId, state: hold.state };
  const expiry = operation === 'expire' || (operation === 'checkout_close' && hold.expired);
  const reason = expiry ? 'expired' : input.reason;
  return applyEffect(tx, scope, expiry ? 'expire' : 'release', effectId, [reservationId, reason], async () => {
    if (hold.state !== 'held') return { reservationId, state: hold.state };
    if (expiry && !hold.expired) fail('RESERVATION_STILL_ACTIVE');
    const state = hold.expired ? 'expired' : 'released';
    await close(tx, scope, reservationId, state, now, reason);
    return { reservationId, state };
  });
}

export function release(tx: EntityManager, scope: InventoryScope, input: Close & { reason: string }) {
  return finish(tx, scope, input, 'release');
}

export function expire(tx: EntityManager, scope: InventoryScope, reservationId: string) {
  return finish(tx, scope, { reservationId, reason: 'expired', effectId: reservationId }, 'expire');
}

export function closeCheckoutHold(tx: EntityManager, scope: InventoryScope, reservationId: string,
  reason: 'checkout_timeout' | 'payment_declined' | 'payment_expired' | 'order_cancelled') {
  return finish(tx, scope, { reservationId, reason, effectId: reservationId }, 'checkout_close');
}

export async function restock(tx: EntityManager, scope: InventoryScope, input: Restock) {
  const { orderId, orderLineId, receiptDispositionId, productId, effectId } = input;
  validateIds(orderId, orderLineId, receiptDispositionId);
  const delta = wholeMillis(input.quantityMillis);
  await lockInventoryScope(tx, scope);
  await lockProducts(tx, scope.businessId, [productId]);
  return applyEffect(tx, scope, 'restock', effectId, [orderId, orderLineId, receiptDispositionId, productId, delta], async () => {
    const [row] = await lockedPositions(tx, scope.businessId, [productId]);
    checkPosition(row);
    const [remaining] = await tx.query<{ millis: string }[]>(`
      SELECT -coalesce(sum(delta_millis),0) AS millis FROM ecommerce_inventory_movements
      WHERE business_id=$1 AND store_id=$2 AND product_id=$3 AND origin_type='order' AND origin_id=$4
        AND kind IN ('checkout_capture','restock')`, [scope.businessId, scope.storeId, productId, orderId]);
    if (Number(remaining.millis) < delta || balance(row) + delta > 2147483647000)
      fail('INVENTORY_RESERVED_QUANTITY_CONFLICT');
    const movementIds = await moveStock(tx, scope, 'restock', orderId, effectId, [{ row, delta }]);
    return { receiptDispositionId, movementIds };
  }, receiptDispositionId);
}
