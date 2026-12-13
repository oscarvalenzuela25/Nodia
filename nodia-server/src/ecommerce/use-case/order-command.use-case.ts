import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type { OrderCommandReceiptDto } from '../dto/order-command.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { lockOrderScope } from '../orders/order-lock.js';
import { cancelOrder } from '../orders/cancellation.js';
import { transition, type OrderAction, type OrderPosition } from '../orders/fulfillment.js';
import { fulfillmentPaidSql, orderFactsJoins, orderStateSql } from '../orders/order-read-state.js';

async function lockOrder(scope: EcommerceStoreTransaction, orderId: string) {
  const { manager, businessId, store } = scope;
  const ids = [businessId, store.id, orderId];
  await lockOrderScope(manager, { businessId, storeId: store.id }, orderId);
  const [position] = await manager.query<OrderPosition[]>(`
    SELECT o.version::text AS version,(${orderStateSql}) AS "orderState",
      f.state AS "fulfillmentState", f.kind, fx.converted,
      ${fulfillmentPaidSql} AS paid, clock_timestamp() AS now,
      greatest(o.created_at,p.recorded_at,(SELECT max(occurred_at) FROM ecommerce_order_events e
        WHERE e.order_id=o.id)) AS "lastEvent"
    FROM ecommerce_orders o ${orderFactsJoins}
    JOIN ecommerce_fulfillments f ON (f.business_id,f.store_id,f.order_id,f.location_id)
      =(o.business_id,o.store_id,o.id,o.location_id)
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 FOR UPDATE OF f`, ids);
  if (!position) throw ecommerceError(409, 'ORDER_CONFLICT', 'checkout_unavailable');
  return position;
}

@Injectable()
export class OrderCommandUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  execute(actor: ActorReference, storeId: string, orderId: string, requestKey: string, command: OrderAction) {
    const capability = command.action === 'cancel' ? 'orders:cancel' : 'orders:fulfill';
    const { businessId, expectedVersion } = command.body;
    const operation = 'order_' + command.action;
    return this.authority.writeOrder(actor, businessId, storeId, capability, scope =>
      runEcommerceCommand<OrderCommandReceiptDto>(scope, {
        storeId, requestKey, operation, command: { orderId, ...command.body },
      }, async () => {
        const { manager, actorId } = scope;
        const position = await lockOrder(scope, orderId);
        assertEcommerceVersion(position.version, expectedVersion);
        const next = transition(position, command);
        const orderState = command.action === 'cancel'
          ? await cancelOrder(manager, { businessId, storeId }, orderId)
          : next.state === 'delivered' || next.state === 'collected' ? 'closed' : 'confirmed';
        const tracking = command.action === 'dispatch' ? command.body : undefined;
        const ids = [businessId, storeId, orderId];
        await manager.query(`UPDATE ecommerce_fulfillments SET state=$4,updated_at=clock_timestamp(),
          carrier=coalesce($5,carrier),tracking_code=coalesce($6,tracking_code),tracking_url=coalesce($7,tracking_url)
          WHERE business_id=$1 AND store_id=$2 AND order_id=$3`,
        [...ids, next.state, tracking?.carrier, tracking?.trackingCode, tracking?.trackingUrl]);
        const [{ version }] = await manager.query<{ version: string }[]>(`
          WITH changed AS (
            UPDATE ecommerce_orders SET status=$4,version=version+1
            WHERE business_id=$1 AND store_id=$2 AND id=$3 RETURNING version
          ) SELECT version::text FROM changed`, [...ids, orderState]);
        const kind = command.action === 'cancel' ? orderState : next.state;
        await manager.query(`INSERT INTO ecommerce_order_events
          (business_id,store_id,order_id,version,kind,actor_id,actor_role,occurred_at,details)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [...ids, version, kind, actorId, scope.role, next.occurredAt, JSON.stringify(next.details)]);
        await writeEcommerceAudit(manager, {
          businessId, storeId, actorId, action: operation, resourceType: 'order', resourceId: orderId,
          version, changes: { orderState, fulfillmentState: next.state },
        });
        return { storeId, result: { orderId, version, orderState, fulfillmentState: next.state } };
      }));
  }
}
