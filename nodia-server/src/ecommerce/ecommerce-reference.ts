import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { EcommerceReferenceStateDto } from './dto/ecommerce-store.dto.js';
import { writeEcommerceAudit } from './ecommerce-audit.js';
import type { EcommerceTransaction } from './ecommerce-authority.service.js';
import { ecommerceError } from './ecommerce-errors.js';

export interface EcommerceReference {
  ownerId: string;
  businessOwnerId: string;
  activeStoreId: string | null;
  version: string;
}

export async function readEcommerceReference(manager: EntityManager, businessId: string): Promise<EcommerceReference | null> {
  // Earlier schemas continue to support the ordinary business and store workflows.
  const [relation]: { available: boolean }[] = await manager.query(
    "SELECT to_regclass('ecommerce_reference_businesses') IS NOT NULL AS available",
  );
  if (!relation.available) return null;

  const [reference]: EcommerceReference[] = await manager.query(
    `SELECT reference.owner_id::text AS "ownerId", business.owner_id::text AS "businessOwnerId",
       reference.active_store_id::text AS "activeStoreId", reference.version::text AS version
     FROM ecommerce_reference_businesses reference
     JOIN businesses business ON business.id=reference.business_id
     WHERE reference.business_id=$1`,
    [businessId],
  );
  return reference ?? null;
}

export function isEcommerceReferenceMarketOnly(): boolean {
  return process.env.ECOMMERCE_REFERENCE_MARKET_ONLY === 'true';
}

export function isEcommerceReferenceOwner(
  reference: EcommerceReference | null, actorId: string, isSuperAdmin: boolean,
): boolean {
  return reference !== null && isSuperAdmin && actorId === reference.ownerId && actorId === reference.businessOwnerId;
}

export function assertEcommerceMarketAccess(
  reference: EcommerceReference | null, actorId: string, isSuperAdmin: boolean,
): void {
  if ((reference || isEcommerceReferenceMarketOnly()) && !isEcommerceReferenceOwner(reference, actorId, isSuperAdmin)) {
    throw new NotFoundException('business:resource_not_found');
  }
}

export function ecommerceReferenceState(reference: EcommerceReference): EcommerceReferenceStateDto {
  return { active: reference.activeStoreId !== null, version: reference.version };
}

export function assertPublicEcommerceStoreAllowed(scope: EcommerceTransaction): void {
  if (scope.reference) throw ecommerceError(409, 'REFERENCE_PRIVATE_ONLY', 'reference_private_only');
}

export async function setEcommerceReferenceActivation(
  scope: EcommerceTransaction, reference: EcommerceReference, storeId: string, active: boolean,
): Promise<EcommerceReferenceStateDto> {
  const activeStoreId = active ? storeId : null;
  if (activeStoreId === reference.activeStoreId) return ecommerceReferenceState(reference);

  const [selection]: { version: string }[] = await scope.manager.query(
    `WITH changed AS (
       UPDATE ecommerce_reference_businesses SET active_store_id=$2,version=version+1
       WHERE business_id=$1 AND version=$3 RETURNING version
     ) SELECT version::text AS version FROM changed`,
    [scope.businessId, activeStoreId, reference.version],
  );
  if (!selection) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');

  await writeEcommerceAudit(scope.manager, {
    businessId: scope.businessId, storeId, actorId: scope.actorId,
    action: active ? 'activate_reference_store' : 'deactivate_reference_store',
    resourceType: 'store', resourceId: storeId, version: selection.version, changes: { active },
  });
  return { active, version: selection.version };
}
