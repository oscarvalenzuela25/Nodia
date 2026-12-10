import type { EntityManager } from 'typeorm';
import { ecommerceStaffCapabilities, type EcommerceStaffCapability } from './ecommerce-store-policy.js';

export async function hasEcommerceStoreAdministration(manager: EntityManager): Promise<boolean> {
  // F0 summary reads and creation also run during migration expansion and rollback.
  const [result]: { available: boolean }[] = await manager.query(
    "SELECT to_regclass('ecommerce_store_grants') IS NOT NULL AS available",
  );
  return result?.available === true;
}

export async function readEcommerceStoreGrants(
  manager: EntityManager,
  businessId: string,
  storeId: string,
  actorId: string,
): Promise<EcommerceStaffCapability[]> {
  const rows: { capability: string }[] = await manager.query(
    `SELECT grants.capability FROM ecommerce_store_grants grants
     JOIN business_collaborators collaborator
       ON collaborator.business_id=grants.business_id AND collaborator.user_id=grants.user_id
     WHERE grants.business_id=$1 AND grants.store_id=$2 AND grants.user_id=$3 AND collaborator.is_active`,
    [businessId, storeId, actorId],
  );
  return ecommerceStaffCapabilities.filter(capability => rows.some(row => row.capability === capability));
}
