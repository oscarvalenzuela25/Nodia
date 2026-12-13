import type { EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';
import { lockInventoryScope } from '../inventory/inventory-position.js';

export async function lockOrderScope(tx: EntityManager, scope: InventoryScope, orderId: string) {
  await lockInventoryScope(tx, scope);
  const keys = [scope.businessId, scope.storeId, orderId];
  const [cart] = await tx.query<{ id: string }[]>(`
    SELECT c.id FROM ecommerce_orders o JOIN ecommerce_carts c
      ON (c.business_id,c.store_id,c.id)=(o.business_id,o.store_id,o.cart_id)
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 FOR UPDATE OF c`, keys);
  if (!cart) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  const [order] = await tx.query<{ version: string; status: string }[]>(
    'SELECT version::text,status FROM ecommerce_orders WHERE id=$1 FOR UPDATE', [orderId]);
  await tx.query('SELECT id FROM ecommerce_payment_attempts WHERE business_id=$1 AND store_id=$2 AND order_id=$3 FOR UPDATE', keys);
  return order;
}
