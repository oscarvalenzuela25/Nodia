import { Logger } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { applyEffect } from './inventory-effects.js';
import { fail, sortedProducts, type InventoryScope } from './inventory-policy.js';
import { lockInventoryScope, lockProducts } from './inventory-position.js';

const logger = new Logger('InventoryReconciliation');

type Incident = {
  code: 'OPENING_MISSING' | 'BALANCE_MISMATCH' | 'ORPHAN_RESERVATION' | 'CAPTURE_MISMATCH';
  id: string;
};

// Explicit maintenance operation. Do not scan a store's history in the expiry loop.
export async function auditInventory(tx: EntityManager, scope: InventoryScope, productIds: string[]) {
  await lockInventoryScope(tx, scope);
  const ids = sortedProducts(productIds);
  const incidents = await tx.query<Incident[]>(`
    WITH positions AS (
      SELECT p.product_id,sku.stock*1000 AS balance,sum(m.delta_millis) AS net,
        count(*) FILTER (WHERE m.kind='opening' AND m.delta_millis=p.opening_millis) AS openings
      FROM ecommerce_inventory_positions p
      JOIN products sku ON sku.business_id=p.business_id AND sku.id=p.product_id
      LEFT JOIN ecommerce_inventory_movements m ON m.business_id=p.business_id
        AND m.location_id=p.location_id AND m.product_id=p.product_id
      WHERE p.business_id=$1 AND p.product_id=ANY($3::bigint[])
      GROUP BY p.product_id,sku.stock
    ), issues AS (
      SELECT CASE WHEN openings<>1 THEN 'OPENING_MISSING' ELSE 'BALANCE_MISMATCH' END AS code,
        product_id::text AS id FROM positions WHERE openings<>1 OR net IS DISTINCT FROM balance
      UNION ALL
      SELECT 'ORPHAN_RESERVATION',r.id::text
      FROM ecommerce_inventory_reservations r
      WHERE r.business_id=$1 AND r.store_id=$2 AND (
        NOT EXISTS (SELECT FROM ecommerce_inventory_reservation_lines l WHERE l.reservation_id=r.id)
        OR NOT EXISTS (SELECT FROM ecommerce_inventory_effects e WHERE e.business_id=r.business_id
          AND e.store_id=r.store_id AND e.operation='reserve' AND e.effect_id=r.id))
      UNION ALL
      SELECT 'CAPTURE_MISMATCH',r.id::text
      FROM ecommerce_inventory_reservations r
      JOIN ecommerce_inventory_reservation_lines l ON l.reservation_id=r.id
      WHERE r.business_id=$1 AND r.store_id=$2 AND r.state='converted' AND l.product_id=ANY($3::bigint[])
        AND NOT EXISTS (
          SELECT FROM ecommerce_inventory_movements m
          JOIN ecommerce_inventory_effects e ON e.business_id=m.business_id AND e.store_id=m.store_id
            AND e.operation='convert' AND e.effect_id=m.effect_id
          WHERE m.business_id=r.business_id AND m.store_id=r.store_id AND m.location_id=r.location_id
            AND m.product_id=l.product_id AND m.kind='checkout_capture' AND m.delta_millis=-l.quantity_millis
            AND m.origin_type='order' AND m.origin_id=r.order_id AND e.result->>'reservationId'=r.id::text)
    ) SELECT DISTINCT code,id FROM issues ORDER BY code,id LIMIT 100`, [scope.businessId, scope.storeId, ids]);
  if (incidents.length) logger.warn({ event: 'ecommerce_inventory_incidents', storeId: scope.storeId, incidents });
  return incidents;
}

// Only restore a missing journal entry if the recorded baseline and all subsequent deltas agree.
// Never infer a payment, change Product.stock or manufacture a reservation.
export async function repairOpening(tx: EntityManager, scope: InventoryScope,
  input: { productId: string; actorId: string; effectId: string }) {
  const { productId, actorId, effectId } = input;
  sortedProducts([actorId]);
  await lockInventoryScope(tx, scope);
  await lockProducts(tx, scope.businessId, [productId]);
  return applyEffect(tx, scope, 'repair_opening', effectId, [productId, actorId], async () => {
    const [movement] = await tx.query<{ id: string }[]>(`
      INSERT INTO ecommerce_inventory_movements
        (business_id,store_id,location_id,product_id,kind,delta_millis,before_millis,after_millis,
          origin_type,origin_id,effect_id,actor_id)
      SELECT p.business_id,$2,p.location_id,p.product_id,'opening',p.opening_millis,0,p.opening_millis,
        'opening_repair',p.location_id,$4,$5
      FROM ecommerce_inventory_positions p
      JOIN products sku ON sku.business_id=p.business_id AND sku.id=p.product_id
      LEFT JOIN ecommerce_inventory_movements m ON m.business_id=p.business_id
        AND m.location_id=p.location_id AND m.product_id=p.product_id
      WHERE p.business_id=$1 AND p.product_id=$3 AND sku.measurement_unit=p.measurement_unit
      GROUP BY p.business_id,p.location_id,p.product_id,sku.stock
      HAVING count(*) FILTER (WHERE m.kind='opening')=0
        AND p.opening_millis+coalesce(sum(m.delta_millis),0)=sku.stock*1000
      RETURNING id`, [scope.businessId, scope.storeId, productId, effectId, actorId]);
    if (!movement) fail('INVENTORY_RECONCILIATION_REQUIRED');
    return { productId, movementId: movement.id };
  });
}
