import type { EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';
import { closeCheckoutHold } from '../inventory/inventory.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';

interface CancellationFacts {
  orderStatus: string;
  status: string;
  active: boolean;
  conflict: boolean;
  job: string;
  exposed: boolean;
  captured: boolean;
}

type Attempt = CancellationFacts & {
  attemptId: string;
  cartId: string;
  reservationId: string;
};

export function canCancelLocally(facts: CancellationFacts) {
  return facts.orderStatus === 'pending_payment' && facts.status === 'queued' &&
    (facts.job === 'ready' || facts.job === 'leased') && facts.active &&
    !facts.conflict && !facts.exposed && !facts.captured;
}

// The caller holds the inventory scope, cart, order and attempt locks, in that order.
// Lock the creation job before deciding whether it is still possible to prevent dispatch.
export async function cancelOrder(tx: EntityManager, scope: InventoryScope, orderId: string) {
  const rows = await tx.query<Attempt[]>(`
    SELECT a.id AS "attemptId",a.cart_id AS "cartId",a.reservation_id AS "reservationId",
      o.status AS "orderStatus",a.status,a.conflict,j.status AS job,
      c.status='checkout_locked' AND c.active_attempt_id IS NOT DISTINCT FROM a.id AS active,
      j.dispatched_at IS NOT NULL OR a.launch_issued_at IS NOT NULL OR a.sealed_token IS NOT NULL
        OR EXISTS (SELECT FROM ecommerce_fintoc_dispatches d WHERE d.attempt_id=a.id)
        OR EXISTS (SELECT FROM ecommerce_fintoc_checks f WHERE f.attempt_id=a.id) AS exposed,
      EXISTS (SELECT FROM ecommerce_fintoc_captures p WHERE p.attempt_id=a.id) AS captured
    FROM ecommerce_orders o
    JOIN ecommerce_payment_attempts a ON (a.business_id,a.store_id,a.order_id,a.cart_id)
      =(o.business_id,o.store_id,o.id,o.cart_id)
    JOIN ecommerce_carts c ON (c.business_id,c.store_id,c.id)=(o.business_id,o.store_id,o.cart_id)
    JOIN ecommerce_payment_outbox j ON (j.business_id,j.store_id,j.attempt_id)
      =(a.business_id,a.store_id,a.id)
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3
    LIMIT 2 FOR UPDATE OF j`, [scope.businessId, scope.storeId, orderId]);
  if (rows.length !== 1) throw ecommerceError(409, 'ORDER_CONFLICT', 'checkout_unavailable');
  const [attempt] = rows;
  const { attemptId, cartId, reservationId } = attempt;
  // Fence any outstanding lease even when inconsistent evidence requires review.
  if (attempt.job === 'ready' || attempt.job === 'leased') {
    await tx.query(`
      WITH stopped AS (
        UPDATE ecommerce_payment_outbox SET status='cancelled',lease_until=NULL,finished_at=clock_timestamp()
        WHERE attempt_id=$1 AND status IN ('ready','leased') AND dispatched_at IS NULL RETURNING id,generation
      )
      UPDATE ecommerce_payment_job_attempts t SET result='cancelled',finished_at=clock_timestamp()
      FROM stopped j WHERE t.outbox_id=j.id AND t.generation=j.generation AND t.finished_at IS NULL`, [attemptId]);
  }
  if (canCancelLocally(attempt)) {
    const hold = await closeCheckoutHold(tx, scope, reservationId, 'order_cancelled');
    if (hold.state === 'converted') throw ecommerceError(409, 'ORDER_CONFLICT', 'checkout_unavailable');
    await tx.query(`UPDATE ecommerce_payment_attempts SET status='expired',version=version+1,
      next_observation_at=NULL WHERE id=$1`, [attemptId]);
    await tx.query(`UPDATE ecommerce_carts SET active_attempt_id=NULL,last_attempt_id=$2,version=version+1,
      status=CASE WHEN expires_at>clock_timestamp() THEN 'open' ELSE 'expired' END
      WHERE id=$1 AND active_attempt_id=$2`, [cartId, attemptId]);
    return 'cancelled' as const;
  }

  if (attempt.captured) {
    // Review is a durable request, never authority to refund or put debited stock back on sale.
    await tx.query(`INSERT INTO ecommerce_fintoc_effects(effect_id,kind)
      SELECT effect_id,'refund_review' FROM ecommerce_fintoc_captures WHERE attempt_id=$1
      ON CONFLICT DO NOTHING`, [attemptId]);
  } else if (attempt.active) {
    // In-flight creations enqueue their check on return. A terminal check waiting for settlement
    // must not be replaced, and a provider cooldown or a prior review must remain in effect.
    await tx.query(`UPDATE ecommerce_fintoc_checks SET due_at=least(deadline,greatest(clock_timestamp(),retry_after))
      WHERE attempt_id=$1 AND review IS NULL AND lease_until IS NULL AND due_at IS NOT NULL`, [attemptId]);
    await tx.query(`UPDATE ecommerce_payment_attempts SET status='uncertain',version=version+1,
      next_observation_at=clock_timestamp()
      WHERE id=$1 AND status IN ('queued','ready','launched','uncertain') AND NOT conflict`, [attemptId]);
  }
  return 'cancellation_pending' as const;
}
