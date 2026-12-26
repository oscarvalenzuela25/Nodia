import { availableRefunds, type Allocation } from '../aftercare/refund-allocation.js';
import type { RefundReceiptDto } from '../dto/refund.dto.js';
import type { QuoteDto } from '../dto/guest-cart.dto.js';
import type { OrderDetailDto, OrderListDto, OrderListQueryDto, OrderSummaryDto, OrderTimelineEventDto } from '../dto/order-read.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { orderPage } from './order-read-page.js';
import { availableOrderActions } from './fulfillment.js';
import { fulfillmentPaidSql, orderFactsJoins, orderStateSql, paymentStateSql, returnStateSql } from './order-read-state.js';

const columns = `
  o.id AS "orderId",o.order_number::text AS "orderNumber",o.version::text AS version,
  to_char(o.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt",
  ${orderStateSql} AS "orderState",${paymentStateSql} AS "paymentState",
  f.state AS "fulfillmentState",${returnStateSql} AS "returnState",o.total_minor::text AS "totalMinor",o.currency`;
const joins = (table: 'page' | 'ecommerce_orders' = 'ecommerce_orders') => `
  FROM ${table} o
  JOIN ecommerce_fulfillments f ON (f.business_id,f.store_id,f.order_id)
    =(o.business_id,o.store_id,o.id)
  ${orderFactsJoins}
  WHERE o.business_id=$1 AND o.store_id=$2`;

export async function verifySearchIndex(scope: EcommerceStoreTransaction, tag: Buffer) {
  // Each EXISTS is an index range probe, including on a large store with uniform keys.
  const [row] = await scope.manager.query<{ stale: boolean }[]>(`
    SELECT EXISTS (SELECT FROM ecommerce_orders WHERE business_id=$1 AND store_id=$2
      AND (contact_email_digest IS NULL OR contact_email_key IS NULL))
    OR EXISTS (SELECT FROM ecommerce_orders WHERE business_id=$1 AND store_id=$2 AND contact_email_key < $3)
    OR EXISTS (SELECT FROM ecommerce_orders WHERE business_id=$1 AND store_id=$2 AND contact_email_key > $3)
    AS stale`, [scope.businessId, scope.store.id, tag]);
  if (row.stale) throw ecommerceError(503, 'ORDER_SEARCH_UNAVAILABLE', 'busy');
}

export async function listOrders(scope: EcommerceStoreTransaction, query: OrderListQueryDto,
  emailDigest?: Buffer): Promise<OrderListDto> {
  const { businessId, store } = scope;
  const { limit, encode, after } = orderPage(query, businessId, store.id, emailDigest);
  const params: (string | number | Buffer)[] = [businessId, store.id];
  const bind = (value: string | number | Buffer) => '$' + params.push(value);
  const conditions: string[] = [];
  if (after) conditions.push(`(o.created_at,o.id) < (${bind(after.time)}::timestamptz,${bind(after.id)}::uuid)`);
  if (query.from) conditions.push('o.created_at >= ' + bind(query.from));
  if (query.to) conditions.push('o.created_at < ' + bind(query.to));
  if (query.orderNumber) conditions.push('o.order_number = ' + bind(query.orderNumber));
  if (emailDigest) conditions.push('o.contact_email_digest = ' + bind(emailDigest));
  if (query.fulfillmentState) conditions.push('f.state = ' + bind(query.fulfillmentState));
  if (query.paymentState) conditions.push(paymentStateSql + ' = ' + bind(query.paymentState));
  if (query.orderState) {
    const param = bind(query.orderState);
    // Attention may be inferred from inconsistent facts, other states always match the indexed status.
    if (query.orderState !== 'attention_required') conditions.push('o.status = ' + param);
    conditions.push(orderStateSql + ' = ' + param);
  }
  // Slice the indexed order stream before joining expensive payment facts. A derived
  // predicate must run before LIMIT, so filtered views use the full query below.
  const slice = !query.fulfillmentState && !query.orderState && !query.paymentState;
  const criteria = conditions.map(condition => ' AND ' + condition).join('');
  const top = bind(limit + 1);
  const rows = await scope.manager.query<OrderSummaryDto[]>(`
    ${slice ? `WITH page AS MATERIALIZED (
      SELECT o.business_id,o.store_id,o.id,o.order_number,o.version,o.created_at,o.total_minor,o.currency,o.cart_id,o.status
      FROM ecommerce_orders o WHERE o.business_id=$1 AND o.store_id=$2 ${criteria}
      ORDER BY o.created_at DESC,o.id DESC LIMIT ${top}
    )` : ''}
    SELECT /* ecommerce_order_list */ ${columns}
    ${joins(slice ? 'page' : 'ecommerce_orders')}
    ${slice ? '' : criteria}
    ORDER BY o.created_at DESC,o.id DESC LIMIT ${top}`, params);
  const last = rows[limit - 1];
  return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? encode(last.createdAt, last.orderId) : null };
}

interface DetailRow extends OrderSummaryDto {
  lines: (QuoteDto['lines'][number] & { orderLineId: string })[];
  returns: OrderDetailDto['returns'] | null;
  refunds: (RefundReceiptDto & { allocation?: Allocation | null })[] | null;
  totals: QuoteDto['totals'];
  kind: OrderDetailDto['delivery']['kind'];
  promise: QuoteDto['delivery']['promise'];
  locationId: string;
  deliveryOptionId: string;
  pickupPointId: string | null;
  carrier: string | null;
  trackingCode: string | null;
  trackingUrl: string | null;
  connectionId: string;
  generation: number;
  sealed: Buffer | null;
  attemptId: string;
  captured: string | null;
  paid: boolean;
  converted: boolean;
}

export async function loadOrder(scope: EcommerceStoreTransaction, orderId: string, privateRead: boolean) {
  const canManageRefunds = scope.capabilities.includes('refunds:manage');
  const canReadRefunds = canManageRefunds || scope.capabilities.includes('refunds:reconcile');
  const rows = await scope.manager.query<DetailRow[]>(`
    SELECT ${columns},(SELECT jsonb_agg(item || jsonb_build_object('orderLineId',l.id) ORDER BY pos)
      FROM jsonb_array_elements(o.snapshot#>'{summary,lines}') WITH ORDINALITY AS original(item,pos)
      JOIN ecommerce_order_lines l ON l.order_id=o.id AND l.variant_id::text=item->>'variantId') AS lines,
      ${scope.capabilities.includes('returns:manage') ? `(SELECT coalesce(jsonb_agg(jsonb_build_object(
        'returnId',r.id,'state',r.state,'lines',(SELECT jsonb_agg(jsonb_build_object(
          'returnLineId',l.id,'orderLineId',l.order_line_id,'quantity',l.quantity,'received',l.received,
          'restocked',l.restocked,'writtenOff',l.written_off,'inspectionPending',l.inspection_pending,
          'rejected',l.rejected) ORDER BY l.id) FROM ecommerce_return_lines l WHERE l.return_id=r.id))
        ORDER BY r.order_version),'[]') FROM ecommerce_returns r
        WHERE (r.business_id,r.store_id,r.order_id)=(o.business_id,o.store_id,o.id))` : 'NULL'} AS returns,
      ${canReadRefunds ? `(SELECT coalesce(jsonb_agg(jsonb_build_object('refundId',r.id,'version',r.version::text,
          'amount',r.amount::text,'currency',r.currency,'status',r.status
          ${canManageRefunds ? `,'allocation',CASE WHEN r.status<>'failed' THEN jsonb_build_object(
            'amount',r.amount::text,'breakdown',q.breakdown,'returnId',q.return_id) END` : ''})
          ORDER BY r.created_at,r.id),'[]')
          FROM ecommerce_refunds r
          ${canManageRefunds ? `JOIN ecommerce_refund_quotes q ON (q.business_id,q.store_id,q.order_id,q.id)
            =(r.business_id,r.store_id,r.order_id,r.quote_id)` : ''}
          WHERE (r.business_id,r.store_id,r.order_id)=(o.business_id,o.store_id,o.id))` : 'NULL'} AS refunds,
      o.snapshot#>'{summary,totals}' AS totals,
      ${fulfillmentPaidSql} AS paid,fx.converted,
      f.kind,f.promise,f.location_id AS "locationId",f.delivery_option_id AS "deliveryOptionId",
      f.pickup_point_id AS "pickupPointId",f.carrier,f.tracking_code AS "trackingCode",f.tracking_url AS "trackingUrl",
      ${privateRead ? 'o.sealed_customer' : 'NULL'} AS sealed,
      a.id AS "attemptId",a.connection_id AS "connectionId",a.credential_generation AS generation,
      to_char(p.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS captured
    ${joins()} AND o.id=$3 LIMIT 2`, [scope.businessId, scope.store.id, orderId]);
  if (!rows.length) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  if (rows.length !== 1) throw ecommerceError(503, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
  return rows[0];
}

export async function orderTimeline(scope: EcommerceStoreTransaction, row: DetailRow, privateRead: boolean) {
  const events = await scope.manager.query<OrderTimelineEventDto[]>(`
    SELECT kind, version::text AS version,actor_role AS "actorRole",
      to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "occurredAt",
      to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "recordedAt"
      ${privateRead ? `,actor_id::text AS "actorId",jsonb_strip_nulls(jsonb_build_object(
        'reason',details->>'reason','evidenceReference',details->>'evidenceReference',
        'verificationKind',details->>'verificationKind')) AS details` : ''}
    FROM ecommerce_order_events
    WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND version<=$4 ORDER BY version`,
  [scope.businessId, scope.store.id, row.orderId, row.version]);
  const timeline: OrderTimelineEventDto[] = [
    { kind: 'created', occurredAt: row.createdAt, recordedAt: row.createdAt },
  ];
  if (row.captured) timeline.push({ kind: 'payment_recorded', occurredAt: row.captured, recordedAt: row.captured });
  for (const { actorId, details, ...event } of events) {
    timeline.push({ ...event, ...(actorId && { actorId }), ...(details && Object.keys(details).length && { details }) });
  }
  return timeline.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
}

export function orderDetail(row: DetailRow, timeline: OrderTimelineEventDto[], capabilities: readonly string[]): OrderDetailDto {
  const { orderId, orderNumber, version, createdAt, orderState, paymentState, fulfillmentState,
    returnState, totalMinor, currency, kind, locationId, deliveryOptionId, pickupPointId, carrier, trackingCode, trackingUrl } = row;
  const { startsAt, endsAt, timeZone } = row.promise;
  const { subtotalMinor, discountMinor, shippingMinor, netMinor, taxMinor } = row.totals;
  const refunds = row.refunds?.map(({ refundId, version, amount, currency, status }) =>
    ({ refundId, version, amount, currency, status }));
  const refundAvailability = row.refunds && capabilities.includes('refunds:manage')
    ? availableRefunds(row.lines, shippingMinor, row.refunds.flatMap(refund => refund.allocation ? [refund.allocation] : []), row.returns ?? [])
    : undefined;
  return {
    orderId, orderNumber, version, createdAt, orderState, paymentState, fulfillmentState, returnState, totalMinor, currency,
    actions: availableOrderActions(row, capabilities),
    ...(row.returns && { returns: row.returns, inventoryDebited: row.converted }),
    ...(refunds && { refunds }), ...(refundAvailability && { refundAvailability }),
    lines: row.lines.map(({ orderLineId, variantId, title, quantity, unitEffectiveMinor, discountMinor, totalMinor }) =>
      ({ orderLineId, variantId, title, quantity, unitEffectiveMinor, discountMinor, totalMinor })),
    totals: { subtotalMinor, discountMinor, shippingMinor, netMinor, taxMinor, totalMinor, currency },
    delivery: { kind, locationId, deliveryOptionId, promise: { startsAt, endsAt, timeZone },
      ...(pickupPointId && { pickupPointId }), ...(carrier && { carrier }), ...(trackingCode && { trackingCode }),
      ...(trackingUrl && { trackingUrl }) },
    timeline,
    links: capabilities.includes('payments:read') ? { attemptId: row.attemptId } : {},
  };
}
