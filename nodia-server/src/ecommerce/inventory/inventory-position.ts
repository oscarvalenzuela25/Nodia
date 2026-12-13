import type { EntityManager } from 'typeorm';
import { stockQuantityMillis, stockQuantityTransformer } from '../../common/utils/stock-quantity.js';
import { visibleSku } from '../storefront/storefront-catalog-sql.js';
import { fail, sortedProducts, validateIds, type InventoryScope } from './inventory-policy.js';

export type LockedPosition = {
  productId: string;
  unit: string;
  stock: string;
  eligible: boolean;
  published: boolean;
  locationId: string | null;
  state: 'enabled' | 'shadow' | 'suspended' | null;
  positionUnit: string | null;
  retained: string;
  now: string;
};

export async function lockInventoryScope(tx: EntityManager, scope: InventoryScope) {
  validateIds(scope.businessId, scope.storeId);
  if (!tx.queryRunner?.isTransactionActive) throw new Error('inventory:transaction_required');
  const [business] = await tx.query<{ active: boolean; isolation: string }[]>(`
    SELECT is_active AS active, current_setting('transaction_isolation') AS isolation
    FROM businesses WHERE id=$1 FOR SHARE`, [scope.businessId]);
  if (!business) fail('INVENTORY_NOT_FOUND', 404);
  if (business.isolation !== 'read committed') throw new Error('inventory:read_committed_required');
  const [store] = await tx.query<{ state: string }[]>(`
    SELECT state FROM ecommerce_stores WHERE business_id=$1 AND id=$2 FOR SHARE`,
  [scope.businessId, scope.storeId]);
  if (!store) fail('INVENTORY_NOT_FOUND', 404);
  return business.active && store.state === 'active';
}

export async function lockProducts(tx: EntityManager, businessId: string, productIds: string[]) {
  const ids = sortedProducts(productIds);
  const products = await tx.query<{ id: string }[]>(`
    SELECT id FROM products WHERE business_id=$1 AND id=ANY($2::bigint[]) ORDER BY id FOR UPDATE`,
  [businessId, ids]);
  if (products.length !== ids.length) fail('INVENTORY_NOT_FOUND', 404);
}

// A statement that waited for Product cannot see a concurrent hold in its original snapshot.
export async function lockedPositions(tx: EntityManager, businessId: string, ids: string[]) {
  return tx.query<LockedPosition[]>(`
    WITH observed AS MATERIALIZED (SELECT clock_timestamp() AS instant),
    commitments AS (
      SELECT l.location_id,l.product_id,sum(l.quantity_millis) AS retained
      FROM ecommerce_inventory_reservation_lines l
      JOIN ecommerce_inventory_reservations r ON r.id=l.reservation_id
      CROSS JOIN observed
      WHERE l.business_id=$1 AND l.product_id=ANY($2::bigint[])
        AND r.state='held' AND r.expires_at>observed.instant
      GROUP BY l.location_id,l.product_id
    )
    SELECT sku.id AS "productId",sku.stock::text,sku.measurement_unit AS unit,
      (sku.is_active AND sku.track_stock AND NOT sku.allow_zero_stock_sales AND sku.stock>=0) AS eligible,
      (${visibleSku}) AS published,
      pos.location_id AS "locationId",pos.measurement_unit AS "positionUnit",
      CASE WHEN loc.is_active THEN pos.enrollment_state END AS state,
      coalesce(c.retained,0)::text AS retained, observed.instant::text AS now
    FROM products sku CROSS JOIN observed
    LEFT JOIN ecommerce_inventory_positions pos ON pos.business_id=sku.business_id AND pos.product_id=sku.id
    LEFT JOIN ecommerce_inventory_locations loc ON loc.business_id=sku.business_id AND loc.id=pos.location_id
    LEFT JOIN commitments c ON c.location_id=pos.location_id AND c.product_id=sku.id
    WHERE sku.business_id=$1 AND sku.id=ANY($2::bigint[]) ORDER BY sku.id`, [businessId, ids]);
}

export function balance(row: LockedPosition) {
  return stockQuantityMillis(stockQuantityTransformer.from(row.stock));
}

export function assertTracked(row: LockedPosition) {
  if (!row.eligible) fail('INVENTORY_NOT_ELIGIBLE');
  if (row.positionUnit !== null && row.positionUnit !== row.unit) fail('INVENTORY_UNIT_MISMATCH');
}

type Enrollment = { locationId: string; code: string; name: string; productIds: string[] };

export async function enroll(tx: EntityManager, scope: InventoryScope, input: Enrollment) {
  const { businessId } = scope;
  const { locationId, code, name, productIds } = input;
  validateIds(locationId);
  if (typeof code !== 'string' || typeof name !== 'string' || !code.trim() || !name.trim() || code.length > 40 || name.length > 160) fail('INVALID_LOCATION', 400);
  await lockInventoryScope(tx, scope);
  await lockProducts(tx, businessId, productIds);
  const rows = await lockedPositions(tx, businessId, productIds);
  for (const row of rows) {
    assertTracked(row);
    if (row.locationId && row.locationId !== locationId) fail('INVENTORY_NOT_ELIGIBLE');
  }
  const args = [businessId, locationId, code, name];
  await tx.query(`
    INSERT INTO ecommerce_inventory_locations(business_id,id,code,name) VALUES($1,$2,$3,$4)
    ON CONFLICT DO NOTHING`, args);
  const [location] = await tx.query<{ id: string }[]>(`
    SELECT id FROM ecommerce_inventory_locations
    WHERE business_id=$1 AND id=$2 AND code=$3 AND name=$4 AND is_active`, args);
  if (!location) fail('INVENTORY_LOCATION_CONFLICT');
  const opened = await tx.query<{ productId: string }[]>(`
    WITH added AS (
      INSERT INTO ecommerce_inventory_positions(business_id,location_id,product_id,measurement_unit,opening_millis)
      SELECT business_id,$2,id,measurement_unit,stock*1000 FROM products WHERE business_id=$1 AND id=ANY($3::bigint[])
      ON CONFLICT (business_id,product_id) DO NOTHING RETURNING *
    )
    INSERT INTO ecommerce_inventory_movements
      (business_id,location_id,product_id,kind,before_millis,delta_millis,after_millis,origin_type,origin_id,effect_id)
    SELECT a.business_id,a.location_id,a.product_id,'opening',0,a.opening_millis,a.opening_millis,'location',a.location_id,gen_random_uuid()
    FROM added a
    RETURNING product_id AS "productId"`, [businessId, locationId, productIds]);
  return { locationId, opened: opened.map(row => row.productId) };
}

export async function setEnrollment(tx: EntityManager, scope: InventoryScope,
  input: { productIds: string[]; state: 'enabled' | 'suspended' }) {
  const { productIds, state } = input;
  if (!['enabled', 'suspended'].includes(state)) fail('INVALID_ENROLLMENT', 400);
  await lockInventoryScope(tx, scope);
  await lockProducts(tx, scope.businessId, productIds);
  const rows = await lockedPositions(tx, scope.businessId, productIds);
  for (const row of rows) {
    if (!row.state) fail('INVENTORY_NOT_ELIGIBLE');
    if (state === 'enabled') assertTracked(row);
    if (state === 'suspended' && Number(row.retained)) fail('INVENTORY_RESERVED_QUANTITY_CONFLICT');
  }
  // Activation is an explicit, reconciled operation. Never enable as a side effect of backfill.
  const [mismatch] = await tx.query<{ product_id: string }[]>(`
    SELECT p.product_id FROM ecommerce_inventory_positions p
    JOIN products sku ON sku.business_id=p.business_id AND sku.id=p.product_id
    LEFT JOIN ecommerce_inventory_movements m ON m.business_id=p.business_id
      AND m.location_id=p.location_id AND m.product_id=p.product_id
    WHERE p.business_id=$1 AND p.product_id=ANY($2::bigint[])
    GROUP BY p.product_id,sku.stock
    HAVING count(*) FILTER (WHERE m.kind='opening' AND m.delta_millis=p.opening_millis)<>1 OR sum(m.delta_millis)<>sku.stock*1000
    LIMIT 1`, [scope.businessId, productIds]);
  if (mismatch && state === 'enabled') fail('INVENTORY_RECONCILIATION_REQUIRED');
  await tx.query(`
    UPDATE ecommerce_inventory_positions SET enrollment_state=$3
    WHERE business_id=$1 AND product_id=ANY($2::bigint[]) AND enrollment_state<>$3`,
  [scope.businessId, productIds, state]);
}
