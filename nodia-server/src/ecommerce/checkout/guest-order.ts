import type { EntityManager } from 'typeorm';
import type { QuoteDto } from '../dto/guest-cart.dto.js';
import type { GuestOrderDto } from '../dto/guest-order.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { orderFactsJoins, orderStateSql, paymentStateSql, returnStateSql } from '../orders/order-read-state.js';
import { authorizedOrder, observationParams, originalGuest } from './attempt-access-repository.js';

interface OrderFacts {
  returnState: GuestOrderDto['returnState'];
  orderNumber: string;
  createdAt: Date;
  orderState: GuestOrderDto['orderState'];
  paymentState: GuestOrderDto['paymentState'];
  fulfillmentState: GuestOrderDto['fulfillmentState'];
  carrier: string | null;
  trackingCode: string | null;
  trackingUrl: string | null;
  events: GuestOrderDto['events'];
  recordedAt: Date | null;
  summary: QuoteDto;
}

// One statement observes the same commit for authorization, stock and payment.
// Only a recorded charge can establish payment. A late capture may lack stock.
export async function readGuestOrder(tx: EntityManager, scope: CatalogScope, orderId: string,
  cookie?: string): Promise<GuestOrderDto> {
  const rows = await tx.query<OrderFacts[]>(`
    WITH t AS MATERIALIZED (SELECT clock_timestamp() AS instant)
    SELECT o.order_number::text AS "orderNumber",o.created_at AS "createdAt",
      o.snapshot->'summary' AS summary,(${orderStateSql}) AS "orderState",(${paymentStateSql}) AS "paymentState",
      ${returnStateSql} AS "returnState",p.recorded_at AS "recordedAt",f.state AS "fulfillmentState",f.carrier,
      f.tracking_code AS "trackingCode",f.tracking_url AS "trackingUrl",
      (SELECT coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'occurredAt',e.occurred_at) ORDER BY e.version),'[]')
       FROM ecommerce_order_events e WHERE (e.business_id,e.store_id,e.order_id)=(o.business_id,o.store_id,o.id)) AS events
    FROM ecommerce_orders o CROSS JOIN t
    ${orderFactsJoins}
    JOIN ecommerce_fulfillments f ON (f.business_id,f.store_id,f.order_id)=(o.business_id,o.store_id,o.id)
    ${originalGuest}
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 AND ${authorizedOrder}
    LIMIT 2`, observationParams(scope, orderId, cookie));
  const [row] = rows;
  if (!row) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  // F1 creates one attempt per order. Never pick an arbitrary payment if that changes.
  if (rows.length !== 1) throw ecommerceError(503, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');

  const { lines, totals, delivery } = row.summary;
  const { startsAt, endsAt, timeZone } = delivery.promise;
  const { currency, subtotalMinor, discountMinor, shippingMinor, netMinor, taxMinor, totalMinor } = totals;
  const events: GuestOrderDto['events'] = [{ kind: 'created', occurredAt: row.createdAt.toISOString() }];
  if (row.recordedAt) events.push({ kind: 'payment_recorded', occurredAt: row.recordedAt.toISOString() });
  // A payment can be recorded after cancellation was requested.
  events.push(...row.events);
  events.sort((left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt));
  const { orderState, paymentState, fulfillmentState, carrier, trackingCode, trackingUrl } = row;
  return {
    orderId, orderNumber: row.orderNumber, orderState, paymentState,
    fulfillmentState, returnState: row.returnState,
    lines: lines.map(({ variantId, title, quantity, unitEffectiveMinor, totalMinor: amount }) =>
      ({ variantId, title, quantity, unitEffectiveMinor, totalMinor: amount })),
    totals: { currency, subtotalMinor, discountMinor, shippingMinor, netMinor, taxMinor, totalMinor },
    deliverySummary: {
      kind: delivery.kind, promise: { startsAt, endsAt, timeZone },
      ...(delivery.kind === 'shipping' && carrier && trackingCode && {
        carrier, trackingCode, ...(trackingUrl && { trackingUrl }),
      }),
      ...(delivery.kind === 'pickup' && delivery.instructions && { instructions: delivery.instructions }),
    },
    events,
  };
}
