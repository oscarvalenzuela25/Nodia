import { randomUUID } from 'node:crypto';
import { maxStockQuantity } from '../../common/utils/stock-quantity.js';
import type {
  EcommerceReturnCreateDto, EcommerceReturnReceiveDto, EcommerceReturnResolveDto,
  ReturnLineReceiptDto, ReturnReceiptDto,
} from '../dto/returns.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { restock } from '../inventory/inventory.js';
import { balance, lockedPositions, lockProducts } from '../inventory/inventory-position.js';
import {
  assertAvailable, assertEligible, invalidTransition, occurrence, planDecisions, returnState,
} from './returns-policy.js';

export type ReturnCommand =
  | { action: 'create'; body: EcommerceReturnCreateDto }
  | { action: 'receive'; returnId: string; body: EcommerceReturnReceiveDto }
  | { action: 'resolve'; returnId: string; body: EcommerceReturnResolveDto };

type Order = { status: string; fulfillment: string; converted: boolean; earliest: Date; now: Date };
type Header = { state: ReturnReceiptDto['state']; locationId: string; earliest: Date; now: Date };
type Line = ReturnLineReceiptDto & { productId: string };

const counters = `l.id AS "returnLineId",l.order_line_id AS "orderLineId",l.quantity,l.received,l.restocked,
  l.written_off AS "writtenOff",l.inspection_pending AS "inspectionPending",l.rejected`;

async function create(scope: EcommerceStoreTransaction, orderId: string, body: EcommerceReturnCreateDto) {
  const { manager: tx, businessId, store } = scope;
  const keys = [businessId, store.id, orderId];
  const [order] = await tx.query<Order[]>(`
    SELECT o.status,f.state AS fulfillment,clock_timestamp() AS now,
      greatest(o.created_at,(SELECT max(e.occurred_at) FROM ecommerce_order_events e
        WHERE e.order_id=o.id AND e.kind IN ('dispatched','collected','cancellation_pending'))) AS earliest,
      EXISTS(SELECT FROM ecommerce_inventory_reservations r
        WHERE (r.business_id,r.store_id,r.order_id,r.location_id)=(o.business_id,o.store_id,o.id,o.location_id)
          AND r.state='converted') AS converted
    FROM ecommerce_orders o JOIN ecommerce_fulfillments f
      ON (f.business_id,f.store_id,f.order_id)=(o.business_id,o.store_id,o.id)
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3`, keys);
  if (!order) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  assertEligible(order, body.reasonKind);
  const at = occurrence(body.requestedAt, order.earliest, order.now);

  // A received unit remains consumed after closure. Only explicitly rejected, unreceived units are released.
  const sold = await tx.query<{ id: string; remaining: number }[]>(`
    SELECT l.id,(l.quantity_millis/1000-coalesce(sum(r.quantity-r.rejected),0))::int AS remaining
    FROM ecommerce_order_lines l
    LEFT JOIN ecommerce_return_lines r ON (r.business_id,r.store_id,r.order_id,r.order_line_id)
      =(l.business_id,l.store_id,l.order_id,l.id)
    WHERE l.business_id=$1 AND l.store_id=$2 AND l.order_id=$3 AND EXISTS(
      SELECT FROM ecommerce_inventory_movements m
      WHERE (m.business_id,m.store_id,m.origin_id,m.product_id)=(l.business_id,l.store_id,l.order_id,l.product_id)
        AND m.kind='checkout_capture' AND m.origin_type='order' AND m.delta_millis=-l.quantity_millis)
    GROUP BY l.id`, keys);
  assertAvailable(body.lines, new Map(sold.map(row => [row.id, row.remaining])));

  // Keep the owner reference to the sealed, immutable order. No additional copy of contact data.
  const [{ id }] = await tx.query<{ id: string }[]>(`
    INSERT INTO ecommerce_returns(business_id,store_id,order_id,order_version,actor_id,actor_role,
      reason_kind,reason,requested_at,snapshot)
    SELECT business_id,store_id,id,version,$4,$5,$6,$7,$8,
      jsonb_build_object('sessionId',session_id,'orderNumber',order_number::text,
        'locationId',location_id,'policyRevisionIds',snapshot->'acceptedPolicyRevisionIds')
    FROM ecommerce_orders WHERE business_id=$1 AND store_id=$2 AND id=$3 RETURNING id`,
  [...keys, scope.actorId, scope.role, body.reasonKind, body.reason, at]);
  const lines = await tx.query<ReturnLineReceiptDto[]>(`
    WITH inserted AS (
      INSERT INTO ecommerce_return_lines(business_id,store_id,order_id,return_id,order_line_id,quantity)
      SELECT $1,$2,$3,$4,"orderLineId",quantity FROM jsonb_to_recordset($5) AS x("orderLineId" uuid,quantity int)
      RETURNING *
    ) SELECT ${counters} FROM inserted l ORDER BY l.id`, [...keys, id, JSON.stringify(body.lines)]);
  return { returnId: id, state: 'open', lines } as const;
}

async function applyInventory(scope: EcommerceStoreTransaction, orderId: string, locationId: string,
  receiving: boolean, decisions: ReturnType<typeof planDecisions<Line>>) {
  const { manager: tx, businessId, store } = scope;
  const products = decisions.filter(d => d.disposition === 'restock').map(d => d.line.productId);
  if (products.length) {
    if (!scope.capabilities.includes('inventory:restock'))
      throw ecommerceError(403, 'STORE_CAPABILITY_REQUIRED', 'store_capability_required');
    await lockProducts(tx, businessId, products);
  }
  const rows = products.length ? await lockedPositions(tx, businessId, products) : [];
  const positions = new Map(rows.map(row => [row.productId, row]));
  const records = [];
  for (const { line, quantity, disposition } of decisions) {
    const id = randomUUID();
    let blocked = false;
    if (disposition === 'restock') {
      const { productId, orderLineId } = line;
      const row = positions.get(productId);
      // Preserve a physical receipt for a retired SKU. Never hide transaction or ledger failures.
      blocked = !row || !row.eligible || row.state !== 'enabled' || row.locationId !== locationId
        || row.positionUnit !== row.unit || balance(row) + quantity * 1000 > maxStockQuantity * 1000;
      if (blocked && !receiving) {
        const message = row?.state === 'suspended' ? 'aftercare_restock_suspended' : 'inventory_error';
        throw ecommerceError(409, 'INVENTORY_NOT_ELIGIBLE', message);
      }
      if (!blocked) await restock(tx, { businessId, storeId: store.id }, {
        orderId, orderLineId, receiptDispositionId: id, productId, quantityMillis: String(quantity * 1000), effectId: id,
      });
    }
    records.push({ id, line: line.returnLineId, product: line.productId, quantity,
      disposition: blocked ? 'inspection_pending' : disposition, blocked });
  }
  return records;
}

// Caller owns the cart, order and attempt locks, revision check, idempotency receipt and event.
export async function applyReturn(scope: EcommerceStoreTransaction, orderId: string,
  command: ReturnCommand): Promise<ReturnReceiptDto> {
  if (command.action === 'create') return create(scope, orderId, command.body);
  const { manager: tx, businessId, store } = scope;
  const returnId = command.returnId.toLowerCase();
  const keys = [businessId, store.id, orderId, returnId];
  const [header] = await tx.query<Header[]>(`
    SELECT r.state,o.location_id AS "locationId",clock_timestamp() AS now,
      greatest(r.requested_at,(SELECT max(d.occurred_at) FROM ecommerce_receipt_dispositions d
        WHERE d.return_id=r.id)) AS earliest
    FROM ecommerce_returns r JOIN ecommerce_orders o ON (o.business_id,o.store_id,o.id)
      =(r.business_id,r.store_id,r.order_id)
    WHERE r.business_id=$1 AND r.store_id=$2 AND r.order_id=$3 AND r.id=$4 FOR UPDATE OF r`, keys);
  if (!header) throw ecommerceError(404, 'RETURN_NOT_FOUND', 'return_not_found');
  if (header.state === 'closed') invalidTransition();
  const lines = await tx.query<Line[]>(`
    SELECT ${counters},s.product_id AS "productId"
    FROM ecommerce_return_lines l JOIN ecommerce_order_lines s
      ON (s.business_id,s.store_id,s.order_id,s.id)=(l.business_id,l.store_id,l.order_id,l.order_line_id)
    WHERE l.business_id=$1 AND l.store_id=$2 AND l.order_id=$3 AND l.return_id=$4 ORDER BY l.id FOR UPDATE OF l`, keys);
  const operation = command.action === 'receive' ? 'receive' : command.body.decision;
  const reason = command.action === 'resolve' ? command.body.reason : null;
  const decisions = planDecisions(lines, operation, command.body.lines);
  const actor = [scope.actorId, scope.role, reason];
  if (operation === 'close') {
    await tx.query(`UPDATE ecommerce_returns SET state='closed',closed_at=clock_timestamp(),
      closed_by=$5,closure_role=$6,closure_reason=$7
      WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND id=$4`, [...keys, ...actor]);
  } else {
    const at = occurrence(command.action === 'receive' ? command.body.occurredAt : undefined, header.earliest, header.now);
    const records = await applyInventory(scope, orderId, header.locationId, operation === 'receive', decisions);
    await tx.query(`
      WITH d AS (
        INSERT INTO ecommerce_receipt_dispositions(business_id,store_id,order_id,return_id,actor_id,actor_role,
          reason,order_version,operation,occurred_at,id,return_line_id,quantity,disposition,
          inventory_blocked,observed_unit,effect_id)
        SELECT $1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10,x.id,x.line,x.quantity,x.disposition,x.blocked,
          p.measurement_unit,
          CASE WHEN x.disposition='restock' THEN x.id END
        FROM jsonb_to_recordset($11) AS x(id uuid,line uuid,product bigint,quantity int,disposition text,blocked boolean)
        LEFT JOIN products p ON p.business_id=$1 AND p.id=x.product
        RETURNING *
      )
      UPDATE ecommerce_return_lines l SET
        received=l.received+CASE WHEN d.operation='receive' THEN d.quantity ELSE 0 END,
        rejected=l.rejected+CASE WHEN d.disposition='rejected' THEN d.quantity ELSE 0 END,
        restocked=l.restocked+CASE WHEN d.disposition='restock' THEN d.quantity ELSE 0 END,
        written_off=l.written_off+CASE WHEN d.disposition='write_off' THEN d.quantity ELSE 0 END,
        inspection_pending=l.inspection_pending+CASE WHEN d.disposition='inspection_pending' THEN d.quantity
          WHEN d.operation='resolve_inspection' THEN -d.quantity ELSE 0 END
      FROM d WHERE l.id=d.return_line_id`,
    [...keys, ...actor, command.body.expectedVersion, operation, at, JSON.stringify(records)]);
  }
  const updated = await tx.query<ReturnLineReceiptDto[]>(`
    SELECT ${counters} FROM ecommerce_return_lines l
    WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND return_id=$4 ORDER BY l.id`, keys);
  const state = operation === 'close' ? 'closed' : returnState(updated);
  if (state !== 'closed' && state !== header.state)
    await tx.query(`UPDATE ecommerce_returns SET state=$5 WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND id=$4`,
      [...keys, state]);
  return { returnId, state, lines: updated };
}
