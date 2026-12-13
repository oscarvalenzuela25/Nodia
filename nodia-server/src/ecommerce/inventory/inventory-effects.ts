import type { EntityManager } from 'typeorm';
import { fail, inventoryDigest, validateIds, type InventoryScope } from './inventory-policy.js';
import type { LockedPosition } from './inventory-position.js';

type Operation = 'reserve' | 'convert' | 'release' | 'expire' | 'restock' | 'repair_opening';

// Call only after locking the complete SKU set. Never commit a claim without its actual result.
export async function applyEffect<T extends object>(tx: EntityManager, scope: InventoryScope,
  operation: Operation, effectId: string, args: unknown[], execute: () => Promise<T>, disposition?: string) {
  validateIds(effectId);
  const digest = inventoryDigest([scope.businessId, scope.storeId, operation, ...args]);
  const keys = [scope.businessId, operation, effectId];
  const [previous] = await tx.query<{ store_id: string; command_digest: string; result: T }[]>(`
    SELECT store_id,command_digest,result FROM ecommerce_inventory_effects
    WHERE business_id=$1 AND operation=$2 AND effect_id=$3`, keys);
  if (previous) {
    if (previous.store_id !== scope.storeId) fail('INVENTORY_NOT_FOUND', 404);
    if (previous.command_digest !== digest) fail('IDEMPOTENCY_KEY_REUSED');
    return previous.result;
  }
  if (disposition) {
    const [duplicate] = await tx.query<{ effect_id: string }[]>(`
      SELECT effect_id FROM ecommerce_inventory_effects
      WHERE store_id=$1 AND receipt_disposition_id=$2`, [scope.storeId, disposition]);
    if (duplicate) fail('IDEMPOTENCY_KEY_REUSED');
  }
  const result = await execute();
  await tx.query(`
    INSERT INTO ecommerce_inventory_effects
      (business_id,operation,effect_id,store_id,command_digest,result,receipt_disposition_id)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
  [...keys, scope.storeId, digest, JSON.stringify(result), disposition ?? null]);
  return result;
}

export async function moveStock(tx: EntityManager, scope: InventoryScope,
  kind: 'checkout_capture' | 'restock', orderId: string, effectId: string,
  changes: { row: LockedPosition; delta: number }[]) {
  const movements = await tx.query<{ id: string }[]>(`
    WITH input AS (
      SELECT * FROM jsonb_to_recordset($6::jsonb) AS x(product_id bigint,location_id uuid,delta bigint)
    ), changed AS (
      UPDATE products p SET stock=round(p.stock+x.delta/1000::numeric,3),
        version=p.version+1,updated_at=clock_timestamp()
      FROM input x WHERE p.business_id=$1 AND p.id=x.product_id
      RETURNING p.id AS product_id,x.location_id,x.delta,(p.stock*1000)::bigint AS after
    )
    INSERT INTO ecommerce_inventory_movements
      (business_id,store_id,location_id,product_id,kind,delta_millis,before_millis,after_millis,origin_type,origin_id,effect_id)
    SELECT $1,$2,location_id,product_id,$3,delta,after-delta,after,'order',$4,$5
    FROM changed ORDER BY product_id RETURNING id`,
  [scope.businessId, scope.storeId, kind, orderId, effectId,
    JSON.stringify(changes.map(({ row, delta }) => ({ product_id: row.productId, location_id: row.locationId, delta })))]);
  if (movements.length !== changes.length) fail('INVENTORY_RECONCILIATION_REQUIRED');
  return movements.map(movement => movement.id);
}
