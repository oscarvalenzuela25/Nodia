import type { EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';

export type ReferencePreviewStatus = 'inactive' | 'unpublished' | 'published';

export interface ReferencePreviewState {
  businessId: string;
  state: ReferencePreviewStatus;
  revision: string | null;
}

type NonPublishedScope = {
  businessId: string;
  state: 'inactive' | 'unpublished';
  revision: null;
};

export type PublishedReferenceScope = {
  businessId: string;
  state: 'published';
  revision: string;
  storeId: string;
  currency: string;
};

type ReferenceScope = NonPublishedScope | PublishedReferenceScope;

interface ReferenceScopeRow {
  businessId: string;
  storeId: string | null;
  selectionVersion: string;
  contentRevision: string | null;
  catalogRevision: string | null;
  currency: string | null;
}

export function referencePreviewUnavailable() {
  return ecommerceError(503, 'REFERENCE_PREVIEW_UNAVAILABLE', 'storefront_unavailable');
}

/** Caller holds a live authorization check and a consistent database snapshot. */
export async function findReferencePreviewScope(manager: EntityManager, actorId: string): Promise<ReferenceScope | null> {
  const [scope] = await manager.query<ReferenceScopeRow[]>(`
    SELECT reference.business_id AS "businessId", reference.active_store_id AS "storeId",
      reference.version::text AS "selectionVersion", publication.revision::text AS "contentRevision",
      catalog.catalog_revision::text AS "catalogRevision", store.base_currency AS currency
    FROM ecommerce_reference_businesses reference
    JOIN businesses business ON business.id=reference.business_id
    LEFT JOIN ecommerce_stores store ON store.business_id=reference.business_id AND store.id=reference.active_store_id
    LEFT JOIN ecommerce_storefront_publications publication ON publication.business_id=store.business_id
      AND publication.store_id=store.id
    LEFT JOIN ecommerce_store_catalog_state catalog ON catalog.business_id=store.business_id AND catalog.store_id=store.id
    WHERE reference.id=1 AND reference.owner_id=$1 AND business.owner_id=$1
  `, [actorId]);
  if (!scope) return null;
  const { businessId, storeId, selectionVersion, contentRevision, catalogRevision, currency } = scope;
  if (storeId === null) return { businessId, state: 'inactive', revision: null };
  if (contentRevision === null) return { businessId, state: 'unpublished', revision: null };
  if (catalogRevision === null || currency === null) throw referencePreviewUnavailable();
  return {
    businessId, storeId, currency, state: 'published',
    revision: `${selectionVersion}:${contentRevision}:${catalogRevision}`,
  };
}

export async function readReferencePreviewState(manager: EntityManager, actorId: string): Promise<ReferencePreviewState | null> {
  const scope = await findReferencePreviewScope(manager, actorId);
  return scope && { businessId: scope.businessId, state: scope.state, revision: scope.revision };
}

export async function readReferencePreviewContent(manager: EntityManager, scope: PublishedReferenceScope): Promise<unknown> {
  const [publication] = await manager.query<{ projection: unknown }[]>(`
    SELECT projection FROM ecommerce_storefront_publications WHERE business_id=$1 AND store_id=$2
  `, [scope.businessId, scope.storeId]);
  return publication?.projection;
}
