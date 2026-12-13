import { HttpException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { convert, expire, reserve } from '../../inventory/inventory.js';
import type { InventoryLine, InventoryScope } from '../../inventory/inventory-policy.js';
import { paymentPolicy } from '../attempt-pilot.js';
import { maxCartLines } from '../quote-rules.js';

type Settlement = { reservationId: string; orderId: string; attemptId: string; effectId: string };
type Capture = { kind: 'captured'; reservationId: string; movementIds: string[] };
type Review = { kind: 'review'; reason: 'PAID_WITHOUT_STOCK' | 'INVENTORY_MISMATCH' };
type MatchedLine = InventoryLine & { matched: boolean; reservationId: string };

function inventoryFailure(error: unknown) {
  if (!(error instanceof HttpException)) return;
  const response = error.getResponse();
  if (typeof response === 'object' && 'code' in response && typeof response.code === 'string') return response.code;
}

// Match the complete immutable order to its hold, including extra or missing lines on either side.
// A replay after late capture must address the converted replacement, not the expired initial hold.
async function frozenLines(tx: EntityManager, scope: InventoryScope, input: Settlement) {
  return tx.query<MatchedLine[]>(`
    WITH ordered AS (
      SELECT o.location_id,l.listing_id,l.product_id,l.variant_id,l.quantity_millis
      FROM ecommerce_orders o JOIN ecommerce_order_lines l
        ON l.business_id=o.business_id AND l.store_id=o.store_id AND l.order_id=o.id
      WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3
    ), held AS (
      SELECT l.reservation_id,l.location_id,l.listing_id,l.product_id,l.variant_id,l.quantity_millis
      FROM ecommerce_inventory_reservations r
      LEFT JOIN ecommerce_inventory_reservations late ON late.business_id=r.business_id AND late.store_id=r.store_id
        AND late.checkout_attempt_id=r.checkout_attempt_id AND late.purpose='late_payment'
      JOIN ecommerce_inventory_reservation_lines l ON l.business_id=r.business_id AND l.store_id=r.store_id
        AND l.reservation_id=coalesce(late.id,r.id)
      WHERE r.business_id=$1 AND r.store_id=$2 AND r.order_id=$3 AND r.checkout_attempt_id=$4 AND r.id=$5
        AND r.purpose='initial' AND (late.id IS NULL OR
          (r.state='expired' AND late.id=$6 AND late.order_id=r.order_id AND late.state='converted'))
    )
    SELECT product_id AS "productId",variant_id AS "variantId",quantity_millis AS "quantityMillis",
      held.reservation_id AS "reservationId",ordered.product_id IS NOT NULL AND held.product_id IS NOT NULL AS matched
    FROM ordered FULL JOIN held USING(location_id,listing_id,product_id,variant_id,quantity_millis)
    ORDER BY product_id LIMIT $7`,
  [scope.businessId, scope.storeId, input.orderId, input.attemptId, input.reservationId, input.effectId, maxCartLines + 1]);
}

// The caller holds the scope, cart, order and attempt locks. Nested transactions use PostgreSQL savepoints.
// An expected inventory failure can then preserve the verified charge without committing a partial allocation.
export async function settleInventory(tx: EntityManager, scope: InventoryScope, input: Settlement): Promise<Capture | Review> {
  if (!tx.queryRunner?.isTransactionActive) throw new Error('inventory:transaction_required');
  const { reservationId, orderId, attemptId, effectId } = input;
  const lines = await frozenLines(tx, scope, input);
  if (!lines.length || lines.length > maxCartLines || lines.some(line => !line.matched))
    return { kind: 'review', reason: 'INVENTORY_MISMATCH' };

  async function capture(manager: EntityManager, id: string): Promise<Capture> {
    const { movementIds } = await convert(manager, scope, { reservationId: id, orderId, effectId });
    return { kind: 'captured', reservationId: id, movementIds };
  }

  try {
    try {
      return await tx.transaction(manager => capture(manager, lines[0].reservationId));
    } catch (error) {
      if (inventoryFailure(error) !== 'RESERVATION_EXPIRED' || lines[0].reservationId !== reservationId) throw error;
    }
    await expire(tx, scope, reservationId);
    return await tx.transaction(async manager => {
      const [{ expires }] = await manager.query<{ expires: Date }[]>(
        'SELECT clock_timestamp()+make_interval(secs=>$1) AS expires', [paymentPolicy.holdSeconds]);
      // The stable capture effect also identifies the one late hold for this attempt.
      await reserve(manager, scope, {
        orderId, checkoutAttemptId: attemptId, reservationId: effectId, purpose: 'late_payment',
        expiresAt: expires.toISOString(), lines,
      });
      return capture(manager, effectId);
    });
  } catch (error) {
    const code = inventoryFailure(error);
    if (code === 'INVENTORY_INSUFFICIENT') return { kind: 'review', reason: 'PAID_WITHOUT_STOCK' };
    if (code && ['INVENTORY_NOT_FOUND', 'INVENTORY_NOT_ELIGIBLE', 'INVENTORY_UNIT_MISMATCH',
      'INVENTORY_RECONCILIATION_REQUIRED', 'RESERVATION_CLOSED'].includes(code))
      return { kind: 'review', reason: 'INVENTORY_MISMATCH' };
    throw error;
  }
}
