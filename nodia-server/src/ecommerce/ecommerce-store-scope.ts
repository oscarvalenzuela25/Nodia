import { NotFoundException } from '@nestjs/common';
import type { EcommerceTransaction } from './ecommerce-authority.service.js';
import { ecommerceError } from './ecommerce-errors.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';

export async function requireEcommerceStore(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
  lock = false,
) {
  const store = await manager.getRepository(EcommerceStore).findOne({
    where: { id: storeId, business_id: businessId },
    ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
  });
  if (!store) throw new NotFoundException('business:resource_not_found');
  return store;
}

export function assertEcommerceStoreConfigured(store: EcommerceStore): void {
  if (store.default_locale === null) {
    throw ecommerceError(409, 'STORE_NOT_CONFIGURED', 'store_not_configured');
  }
}

export function assertEcommerceVersion(version: string, expectedVersion: string): void {
  if (version !== expectedVersion) {
    throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
  }
}
