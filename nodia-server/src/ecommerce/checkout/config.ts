import type { EntityManager } from 'typeorm';
import type { DeliveryLocationDto, DeliveryLocationsResponseDto } from '../dto/checkout-config.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { validateDeliveryConfig, validateTaxConfig, type DeliveryConfig, type TaxConfig } from './quote-rules.js';

export type CheckoutConfigKind = 'delivery' | 'tax';
type Draft = DeliveryConfig | TaxConfig;
export interface CheckoutConfigState {
  version: string;
  draft: Draft | null;
  publishedRevisionId: string | null;
}

export interface PublishedCheckoutConfig {
  delivery: DeliveryConfig;
  deliveryRevisionId: string;
  tax: TaxConfig;
  taxRevisionId: string;
}

// Both revisions must belong to the same store and statement snapshot. Draft edits
// never change an already published configuration or imply permission to take orders.
export async function readCheckoutConfig(
  tx: EntityManager, scope: { businessId: string; storeId: string },
): Promise<PublishedCheckoutConfig | null> {
  const [row] = await tx.query<{
    delivery: unknown; tax: unknown; deliveryRevisionId: string; taxRevisionId: string;
  }[]>(`
    WITH current_revisions AS (
      SELECT r.* FROM ecommerce_checkout_configs c
      JOIN ecommerce_checkout_config_revisions r ON r.business_id=c.business_id
        AND r.store_id=c.store_id AND r.kind=c.kind AND r.id=c.published_revision_id
      WHERE c.business_id=$1 AND c.store_id=$2
    )
    SELECT d.snapshot AS delivery,d.id AS "deliveryRevisionId",t.snapshot AS tax,t.id AS "taxRevisionId"
    FROM current_revisions d JOIN current_revisions t USING (business_id,store_id)
    JOIN ecommerce_stores s ON s.business_id=d.business_id AND s.id=d.store_id
    JOIN ecommerce_inventory_locations loc ON loc.business_id=d.business_id AND loc.id=d.location_id
    WHERE d.kind='delivery' AND t.kind='tax' AND loc.is_active
      AND s.time_zone=d.snapshot->>'timeZone'
      AND s.base_currency=d.snapshot->>'currency' AND s.base_currency=t.snapshot->>'currency'`,
  [scope.businessId, scope.storeId]);
  if (!row) return null;
  return { ...row, delivery: validateDeliveryConfig(row.delivery), tax: validateTaxConfig(row.tax) };
}

export async function readConfigState(
  scope: EcommerceStoreTransaction, kind: CheckoutConfigKind,
): Promise<CheckoutConfigState> {
  const [row] = await scope.manager.query<CheckoutConfigState[]>(`
    SELECT version::text,draft,published_revision_id AS "publishedRevisionId"
    FROM ecommerce_checkout_configs WHERE business_id=$1 AND store_id=$2 AND kind=$3`,
  [scope.businessId, scope.store.id, kind]);
  return row ?? { version: '0', draft: null, publishedRevisionId: null };
}

export async function readDeliveryLocations(scope: EcommerceStoreTransaction): Promise<DeliveryLocationsResponseDto> {
  const items = await scope.manager.query<DeliveryLocationDto[]>(`
    SELECT id,code,name,is_active AS "isActive" FROM ecommerce_inventory_locations
    WHERE business_id=$1 AND is_active`, [scope.businessId]);
  return { items };
}

function invalidScope(field: string): never {
  throw ecommerceError(400, 'CHECKOUT_CONFIG_SCOPE', 'checkout_config_scope', {
    [field]: 'business:ecommerce.checkout_config_scope',
  });
}

// Recheck the references on publication even if the draft was valid on save.
// EcommerceAuthority already holds the business and store locks for these writes.
export async function validateConfigScope(scope: EcommerceStoreTransaction, draft: Draft) {
  if (draft.currency !== scope.store.base_currency) invalidScope('currency');
  if ('locationId' in draft) {
    if (draft.timeZone !== scope.store.time_zone) invalidScope('timeZone');
    const [location] = await scope.manager.query<{ id: string }[]>(`
      SELECT id FROM ecommerce_inventory_locations WHERE business_id=$1 AND id=$2 AND is_active FOR SHARE`,
    [scope.businessId, draft.locationId]);
    if (!location) invalidScope('locationId');
  }
  const ids = new Set('zones' in draft
    ? draft.zones.flatMap(zone => zone.excludedVariantIds)
    : draft.classes.flatMap(group => group.variantIds));
  if (!ids.size) return;
  const available = await scope.manager.query<{ id: string }[]>(`
    SELECT id FROM ecommerce_variants WHERE business_id=$1 AND store_id=$2 AND id=ANY($3::uuid[])`,
  [scope.businessId, scope.store.id, [...ids]]);
  if (available.length !== ids.size) invalidScope('zones' in draft ? 'zones' : 'classes');
}

export async function saveConfigState(
  scope: EcommerceStoreTransaction, kind: CheckoutConfigKind, draft: Draft,
  current: CheckoutConfigState, publish: boolean,
): Promise<CheckoutConfigState> {
  const version = (BigInt(current.version) + 1n).toString();
  const values = [
    scope.businessId, scope.store.id, kind, version, 'locationId' in draft ? draft.locationId : null,
    JSON.stringify(draft), scope.actorId,
  ];
  let publishedRevisionId = current.publishedRevisionId;
  if (publish) {
    const [revision] = await scope.manager.query<{ id: string }[]>(`
      INSERT INTO ecommerce_checkout_config_revisions
        (business_id,store_id,kind,version,location_id,snapshot,published_by)
      VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id`, values);
    publishedRevisionId = revision.id;
  }
  const [saved] = await scope.manager.query<CheckoutConfigState[]>(`
    INSERT INTO ecommerce_checkout_configs
      (business_id,store_id,kind,version,location_id,draft,updated_by,published_revision_id)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8)
    ON CONFLICT (business_id,store_id,kind) DO UPDATE
    SET draft=EXCLUDED.draft,version=EXCLUDED.version,location_id=EXCLUDED.location_id,
        published_revision_id=EXCLUDED.published_revision_id,updated_by=EXCLUDED.updated_by,
        updated_at=clock_timestamp()
    WHERE ecommerce_checkout_configs.version=$9
    RETURNING version::text,draft,published_revision_id AS "publishedRevisionId"`,
  [...values, publishedRevisionId, current.version]);
  if (!saved) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
  return saved;
}
