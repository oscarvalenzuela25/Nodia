import type { EntityManager } from 'typeorm';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import {
  inventoryPageLimit, type AvailabilityItemDto, type InventoryItemDto,
  type InventoryPageDto, type InventoryQueryDto,
} from '../dto/ecommerce-inventory.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import {
  currentListing, listingPublication, listingVariants, visibleSku,
} from '../storefront/storefront-catalog-sql.js';

type Scope = { businessId: string; storeId: string };
type Page = Pick<InventoryQueryDto, 'limit' | 'cursor' | 'status'>;

// A currently published variant wins over draft changes for the same SKU.
// A hidden or foreign variant never qualifies for the public lookup.
const published = `
  SELECT variant.product_id, variant.variant_id, true AS published
  FROM ecommerce_public_variants variant
  JOIN ecommerce_public_listings candidate ON ${listingVariants}
  ${currentListing}
  ${listingPublication}
  WHERE variant.business_id=$1 AND variant.store_id=$2`;
const privateSelection = `
  SELECT DISTINCT ON (product_id) product_id, variant_id, published
  FROM (
    ${published}
    UNION ALL
    SELECT draft.product_id, draft.id, false
    FROM ecommerce_variants draft
    WHERE draft.business_id=$1 AND draft.store_id=$2 AND draft.is_active
  ) choices
  WHERE product_id > $3::bigint AND ($4::bigint[] IS NULL OR product_id = ANY($4))
  ORDER BY product_id, published DESC, variant_id`;

// All the reservations of this position count, regardless of the originating
// store. Materialize one instant for the whole batch, including empty pages.
const projection = `
  SELECT chosen.variant_id AS "variantId", sku.id::text AS "productId",
    sku.name, sku.code, sku.measurement_unit AS "measurementUnit",
    pos.location_id AS "locationId",
    amounts.balance::text AS "recordedBalanceMillis",
    amounts.held::text AS "heldMillis",
    (amounts.balance - amounts.held)::text AS "availableMillis",
    issue.reason AS "reasonCode"
  FROM chosen JOIN products sku ON sku.business_id=$1 AND sku.id=chosen.product_id
  LEFT JOIN ecommerce_inventory_positions pos ON pos.business_id=sku.business_id AND pos.product_id=sku.id
  LEFT JOIN ecommerce_inventory_locations location ON location.business_id=pos.business_id AND location.id=pos.location_id
  LEFT JOIN LATERAL (
    SELECT (sku.stock * 1000)::bigint AS balance,
      COALESCE(sum(line.quantity_millis), 0)::bigint AS held
    FROM ecommerce_inventory_reservation_lines line
    JOIN ecommerce_inventory_reservations reservation
      ON reservation.business_id=line.business_id AND reservation.location_id=line.location_id
      AND reservation.store_id=line.store_id AND reservation.id=line.reservation_id
    WHERE line.business_id=pos.business_id AND line.location_id=pos.location_id AND line.product_id=pos.product_id
      AND reservation.state='held' AND reservation.expires_at > observation.instant
  ) amounts ON pos.location_id IS NOT NULL AND sku.track_stock AND sku.stock IS NOT NULL
  CROSS JOIN LATERAL (SELECT CASE
    WHEN pos.location_id IS NULL THEN 'NOT_ENROLLED'
    WHEN pos.enrollment_state='shadow' THEN 'SHADOW'
    WHEN pos.enrollment_state IS DISTINCT FROM 'enabled' THEN 'SUSPENDED'
    WHEN location.is_active IS NOT TRUE THEN 'LOCATION_INACTIVE'
    WHEN pos.measurement_unit<>sku.measurement_unit THEN 'UNIT_MISMATCH'
    WHEN amounts.balance IS NULL THEN 'TRACKING_REQUIRED'
    WHEN sku.allow_zero_stock_sales THEN 'ZERO_STOCK_ALLOWED'
    WHEN NOT sku.is_active THEN 'SKU_INACTIVE'
    WHEN NOT chosen.published OR (${visibleSku}) IS NOT TRUE THEN 'NOT_PUBLISHED'
    WHEN amounts.balance < amounts.held THEN 'BALANCE_CONFLICT'
    WHEN amounts.balance - amounts.held < 1000 THEN 'INSUFFICIENT'
  END AS reason) issue`;

type InventoryRow = Omit<InventoryItemDto, 'isSellable' | 'reasonCode'> & {
  reasonCode: NonNullable<InventoryItemDto['reasonCode']> | null;
};

async function query(
  manager: EntityManager,
  scope: Scope,
  selection: 'public' | 'private',
  ids: readonly string[] | null,
  page: Page,
) {
  const limit = page.limit ?? 20;
  const isPublic = selection === 'public';
  const [batch] = await manager.query<{ observedAt: Date; rows: InventoryRow[] }[]>(`
    WITH observation AS MATERIALIZED (SELECT clock_timestamp() AS instant),
      chosen AS (${isPublic ? published + ' AND variant.variant_id=ANY($3::uuid[])' : privateSelection})
    SELECT observation.instant AS "observedAt",
      COALESCE((SELECT json_agg(row_data) FROM (
        ${projection}
        WHERE ${isPublic ? visibleSku : "($5::text='all' OR ($5='sellable')=(issue.reason IS NULL))"}
        ORDER BY sku.id
        ${isPublic ? '' : 'LIMIT $6'}
      ) row_data), '[]'::json) AS rows
    FROM observation`, isPublic
      ? [scope.businessId, scope.storeId, ids]
      : [scope.businessId, scope.storeId, page.cursor ?? '0', ids, page.status ?? 'all', limit + 1]);
  return {
    observedAt: batch.observedAt.toISOString(),
    rows: batch.rows.slice(0, limit),
    nextCursor: batch.rows.length > limit ? batch.rows[limit - 1].productId : null,
  };
}

function item({ reasonCode, ...row }: InventoryRow): InventoryItemDto {
  return reasonCode === null ? { ...row, isSellable: true } : { ...row, isSellable: false, reasonCode };
}

export async function readInventoryPage(manager: EntityManager, scope: Scope, page: Page): Promise<InventoryPageDto> {
  const { rows, ...info } = await query(manager, scope, 'private', null, page);
  return { businessId: scope.businessId, storeId: scope.storeId, ...info, items: rows.map(item) };
}

export async function readAvailability(manager: EntityManager, scope: Scope, productIds: readonly string[]) {
  if (productIds.length > inventoryPageLimit || !productIds.every(isCatalogId)) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  }
  const { observedAt, rows } = await query(manager, scope, 'private', productIds, { limit: inventoryPageLimit });
  return { observedAt, items: rows.map(item) };
}

export function publicAvailability({ variantId, reasonCode }: Pick<InventoryRow, 'variantId' | 'reasonCode'>): AvailabilityItemDto {
  if (reasonCode === null) return { variantId, availability: 'in_stock' };
  if (reasonCode === 'INSUFFICIENT') return { variantId, availability: 'out_of_stock' };
  if (reasonCode === 'NOT_ENROLLED' || reasonCode === 'TRACKING_REQUIRED' || reasonCode === 'SHADOW') {
    return { variantId, availability: 'unknown' };
  }
  return { variantId, availability: 'unavailable' };
}

export async function readStorefrontAvailability(manager: EntityManager, scope: Scope, variantIds: string[]) {
  const { observedAt, rows } = await query(manager, scope, 'public', variantIds, { limit: inventoryPageLimit });
  return { observedAt, items: rows.map(publicAvailability) };
}
