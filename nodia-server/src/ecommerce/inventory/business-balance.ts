import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { stockQuantityMillis } from '../../common/utils/stock-quantity.js';
import type { Product } from '../../product/entities/product.entity.js';

type Sku = Pick<Product,
  'id' | 'business_id' | 'stock' | 'measurement_unit' | 'track_stock' | 'allow_zero_stock_sales' | 'is_active'
>;

interface BalanceChange {
  businessId: string;
  productId: string;
  before: number;
  after: number;
  candidate?: Sku;
}

type Origin =
  | { kind: 'pos_sale'; actorId: string; saleId: string; requestId: string }
  | { kind: 'manual_adjust' | 'ocr_adjust'; actorId: string };

interface Position {
  business_id: string;
  product_id: string;
  location_id: string;
  measurement_unit: string;
  enrollment_state: 'enabled' | 'shadow' | 'suspended';
  balance_millis: string;
  held_millis: string;
}

/** Native writers already hold all Product locks. Read commitments in a later statement. */
async function readPositions(manager: EntityManager, changes: readonly BalanceChange[]): Promise<Position[]> {
  if (!manager.queryRunner?.isTransactionActive) throw new Error('Inventory requires an active transaction');
  // Historical Negocios schemas predate Ecommerce. Never mask an incomplete inventory migration.
  const [schema]: { isolation: string }[] = await manager.query(`
    SELECT current_setting('transaction_isolation') AS isolation
    WHERE to_regclass('ecommerce_inventory_positions') IS NOT NULL
       OR to_regclass('ecommerce_inventory_reservations') IS NOT NULL
       OR to_regclass('ecommerce_inventory_locations') IS NOT NULL`);
  if (!schema) return [];
  if (schema.isolation !== 'read committed') throw new Error('Inventory requires READ COMMITTED');

  const keys = changes.map(({ businessId, productId }) => ({ business_id: businessId, product_id: productId }));
  return manager.query(`
    WITH observed AS MATERIALIZED (SELECT clock_timestamp() AS at),
    positions AS MATERIALIZED (
      SELECT pos.business_id, pos.location_id, pos.product_id, pos.measurement_unit,
             pos.enrollment_state, (sku.stock * 1000)::bigint AS balance_millis
      FROM jsonb_to_recordset($1::jsonb) AS requested(business_id uuid, product_id bigint)
      JOIN ecommerce_inventory_positions pos USING (business_id, product_id)
      JOIN products sku ON sku.id=pos.product_id AND sku.business_id=pos.business_id
    ), held AS (
      SELECT line.business_id, line.location_id, line.product_id, sum(line.quantity_millis) AS amount
      FROM positions
      JOIN ecommerce_inventory_reservation_lines line USING (business_id, location_id, product_id)
      JOIN ecommerce_inventory_reservations r ON r.id=line.reservation_id
        AND r.business_id=line.business_id AND r.location_id=line.location_id AND r.store_id=line.store_id
      WHERE r.state='held' AND r.expires_at > (SELECT at FROM observed)
      GROUP BY line.business_id, line.location_id, line.product_id
    )
    SELECT positions.*, coalesce(held.amount,0)::text AS held_millis
    FROM positions LEFT JOIN held USING (business_id, location_id, product_id)
    ORDER BY positions.product_id`, [JSON.stringify(keys)]);
}

export function planBusinessBalance(change: BalanceChange, position: Position, kind: Origin['kind']) {
  const { candidate } = change;
  const before = stockQuantityMillis(change.before);
  const after = stockQuantityMillis(change.after);
  if (BigInt(before) !== BigInt(position.balance_millis))
    throw new ConflictException(kind === 'pos_sale' ? 'business:sale_product_changed' : 'product:version_conflict');

  const held = BigInt(position.held_millis);
  const suspend = candidate !== undefined &&
    (!candidate.is_active || !candidate.track_stock || candidate.allow_zero_stock_sales);
  if (BigInt(after) < held || (suspend && held > 0n))
    throw new ConflictException(kind === 'pos_sale' ? 'business:sale_stock_reserved' : 'product:stock_reserved');
  if (candidate && candidate.business_id !== position.business_id)
    throw new ConflictException('product:business_locked');
  if (candidate && candidate.measurement_unit !== position.measurement_unit)
    throw new ConflictException('product:inventory_unit_mismatch');

  return { before, after, suspend: suspend && position.enrollment_state !== 'suspended' };
}

/**
 * Validate the complete native batch and record only enrolled deltas.
 * ProductService or SaleService persists each actual balance once in the same transaction.
 * For catalog changes, the returned IDs link movements to their native product_logs rows.
 */
export async function applyBusinessBalanceChanges(
  manager: EntityManager,
  origin: Origin,
  changes: readonly BalanceChange[],
): Promise<Map<string, string>> {
  const logIds = new Map<string, string>();
  if (!changes.length) return logIds;
  const byId = new Map(changes.map((item) => [item.productId, item]));
  if (byId.size !== changes.length) throw new Error('Duplicate native stock change');
  const positions = await readPositions(manager, changes);
  const effects = positions.flatMap((position) => {
    const change = byId.get(position.product_id)!;
    const { before, after, suspend } = planBusinessBalance(change, position, origin.kind);
    if (after === before && !suspend) return [];
    const id = origin.kind === 'pos_sale' ? origin.saleId : randomUUID();
    if (origin.kind !== 'pos_sale') logIds.set(change.productId, id);
    return [{
      business_id: position.business_id, location_id: position.location_id, product_id: position.product_id,
      before_millis: before, after_millis: after, suspend, origin_id: id,
      effect_id: origin.kind === 'pos_sale' ? origin.requestId : id,
    }];
  });
  if (effects.length) {
    await manager.query(`
      WITH effects AS MATERIALIZED (
        SELECT * FROM jsonb_to_recordset($1::jsonb) AS e(
          business_id uuid, location_id uuid, product_id bigint, before_millis bigint, after_millis bigint,
          suspend boolean, origin_id uuid, effect_id uuid)
      ), suspended AS (
        UPDATE ecommerce_inventory_positions pos SET enrollment_state='suspended'
        FROM effects e WHERE e.suspend AND pos.business_id=e.business_id
          AND pos.location_id=e.location_id AND pos.product_id=e.product_id
      )
      INSERT INTO ecommerce_inventory_movements
        (id,business_id,location_id,product_id,kind,delta_millis,before_millis,after_millis,
         origin_type,origin_id,effect_id,actor_id,occurred_at)
      SELECT gen_random_uuid(),business_id,location_id,product_id,$2,after_millis-before_millis,
             before_millis,after_millis,$3,origin_id,effect_id,$4,clock_timestamp()
      FROM effects WHERE before_millis <> after_millis`, [
      JSON.stringify(effects), origin.kind, origin.kind === 'pos_sale' ? 'sale' : 'product_log', origin.actorId,
    ]);
  }
  return logIds;
}

export function applyCatalogBalanceChanges(
  manager: EntityManager,
  actorId: string,
  kind: 'ocr_adjust' | 'manual_adjust',
  locked: ReadonlyMap<string, Sku>,
  stages: readonly { candidate: Sku; source?: string }[],
) {
  const changes = stages.flatMap(({ candidate, source }) => {
    // A newly created product has no position. Its first balance is recorded at enrollment.
    if (source === 'create') return [];
    const prior = locked.get(candidate.id);
    if (!prior) throw new Error('Catalog stock change without a locked product');
    if (prior.stock === candidate.stock && prior.business_id === candidate.business_id &&
        prior.measurement_unit === candidate.measurement_unit && prior.is_active === candidate.is_active &&
        prior.track_stock === candidate.track_stock && prior.allow_zero_stock_sales === candidate.allow_zero_stock_sales)
      return [];
    return [{
      businessId: prior.business_id, productId: prior.id, before: prior.stock, after: candidate.stock, candidate,
    }];
  });
  return applyBusinessBalanceChanges(manager, { actorId, kind }, changes);
}
