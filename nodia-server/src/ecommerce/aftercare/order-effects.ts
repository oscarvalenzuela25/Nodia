import type { EntityManager } from 'typeorm';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';

type Change = 'return_opened' | 'return_received' | 'return_resolved' | 'refund_requested' |
  'refund_pending' | 'refund_confirmed' | 'refund_uncertain' | 'refund_failed';

// Hold the same locks as checkout. A paid cancellation requires two independent
// proofs: a full verified refund and a final disposition for every original debit.
export async function recordAftercare(tx: EntityManager, scope: InventoryScope, orderId: string, kind: Change,
  details: { refundId: string } | { returnId: string }, actor?: Pick<EcommerceStoreTransaction, 'actorId' | 'role'>) {
  const keys = [scope.businessId, scope.storeId, orderId];
  const [order] = await tx.query<{ version: string; orderState: string }[]>(`
    WITH updated AS (
      UPDATE ecommerce_orders SET version=version+1 WHERE business_id=$1 AND store_id=$2 AND id=$3
      RETURNING version,status
    ) SELECT version::text,status AS "orderState" FROM updated`, keys);
  await tx.query(`INSERT INTO ecommerce_order_events
    (business_id,store_id,order_id,version,kind,actor_id,actor_role,occurred_at,details)
    VALUES ($1,$2,$3,$4,$5,$6,$7,clock_timestamp(),$8)`,
  [...keys, order.version, kind, actor?.actorId ?? null, actor?.role ?? 'system', JSON.stringify(details)]);
  if (order.orderState !== 'cancellation_pending' || !['refund_confirmed', 'return_resolved'].includes(kind)) return order;
  // The F1-14 trigger creates the separate cancellation event and notice.
  const [closed] = await tx.query<typeof order[]>(`
    WITH done AS (
      UPDATE ecommerce_orders o SET status='cancelled',version=version+1
      WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 AND o.status='cancellation_pending'
        AND o.total_minor=(SELECT sum(amount) FROM ecommerce_refund_ledger
          WHERE (business_id,store_id,order_id)=(o.business_id,o.store_id,o.id))
        AND NOT EXISTS (SELECT FROM ecommerce_returns
          WHERE (business_id,store_id,order_id)=(o.business_id,o.store_id,o.id) AND state<>'closed')
        AND NOT EXISTS (
          SELECT FROM ecommerce_order_lines l WHERE l.order_id=o.id AND
            EXISTS(SELECT FROM ecommerce_inventory_movements m WHERE m.origin_id=o.id
              AND m.business_id=o.business_id AND m.store_id=o.store_id AND m.kind='checkout_capture'
              AND m.product_id=l.product_id)
            AND l.quantity_millis<>1000*(SELECT coalesce(sum(restocked+written_off),0)
              FROM ecommerce_return_lines r WHERE (r.business_id,r.store_id,r.order_id,r.order_line_id)
              =(o.business_id,o.store_id,o.id,l.id))
        ) RETURNING version,status
    ) SELECT version::text,status AS "orderState" FROM done`, keys);
  return closed ?? order;
}
