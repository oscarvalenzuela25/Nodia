import { createHash } from 'node:crypto';
import { isUUID } from 'class-validator';
import { maxStockQuantity } from '../../common/utils/stock-quantity.js';
import { ecommerceError } from '../ecommerce-errors.js';

export type InventoryScope = { businessId: string; storeId: string };
export type InventoryLine = { productId: string; variantId: string; quantityMillis: string };
export type ReservationCommand = {
  orderId: string;
  checkoutAttemptId: string;
  reservationId: string;
  expiresAt: string;
  purpose?: 'initial' | 'late_payment';
  lines: InventoryLine[];
};

export function fail(code: string, status = 409): never {
  throw ecommerceError(status, code, 'inventory_error');
}

export function validateIds(...ids: string[]) {
  if (ids.some(id => !isUUID(id) || id.toLowerCase() !== id)) fail('INVALID_INVENTORY_ID', 400);
}

export function sortedProducts(ids: string[]) {
  if (!ids.length || ids.length > 100 || new Set(ids).size !== ids.length ||
    ids.some(id => typeof id !== 'string' || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n))
    fail('INVALID_INVENTORY_PRODUCTS', 400);
  return [...ids].sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
}

export function wholeMillis(value: string) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}000$/.test(value) || Number(value) > maxStockQuantity * 1000)
    fail('INVALID_INVENTORY_QUANTITY', 400);
  return Number(value);
}

export function normalizeReservation(command: ReservationCommand) {
  validateIds(command.orderId, command.checkoutAttemptId, command.reservationId);
  const { expiresAt, purpose = 'initial' } = command;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(expiresAt) ||
    !Number.isFinite(Date.parse(expiresAt)) ||
    new Date(expiresAt).toISOString() !== expiresAt.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z') ||
    !['initial', 'late_payment'].includes(purpose)) fail('INVALID_INVENTORY_RESERVATION', 400);
  const ids = sortedProducts(command.lines.map(line => line.productId));
  const byId = new Map(command.lines.map(line => [line.productId, line]));
  const lines = ids.map(productId => {
    const { variantId, quantityMillis } = byId.get(productId)!;
    validateIds(variantId);
    wholeMillis(quantityMillis);
    return { productId, variantId, quantityMillis };
  });
  return {
    orderId: command.orderId, checkoutAttemptId: command.checkoutAttemptId, reservationId: command.reservationId,
    expiresAt: new Date(expiresAt).toISOString(), purpose, lines,
  };
}

export function inventoryDigest(values: unknown[]) {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}
