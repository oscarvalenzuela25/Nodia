import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';

export function organizationScope(scope: EcommerceStoreTransaction): [string, string] {
  return [scope.businessId, scope.store.id];
}

export function requireOrganizationWritable(scope: EcommerceStoreTransaction) {
  if (scope.store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
}

export async function recordOrganizationPublication(
  scope: EcommerceStoreTransaction,
  event: 'catalog.collection_changed' | 'catalog.attributes_changed',
  resourceId: string,
  version: string,
  payload: object,
): Promise<string> {
  const [{ revision }]: { revision: string }[] = await scope.manager.query(
    `SELECT ecommerce_record_catalog_change($1,$2,$3,$4,$5,$6::jsonb)::text AS revision`,
    [...organizationScope(scope), event, resourceId, resourceId + ':' + version,
      JSON.stringify({ ...payload, fullReset: true })],
  );
  return revision;
}
