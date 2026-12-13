import { Injectable, NotFoundException } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { EcommerceAuthority, type EcommerceTransaction } from '../ecommerce-authority.service.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';

export const ecommerceStoreReceiptOperations = [
  'save_draft',
  'publish_store_content',
  'create_category',
  'update_category',
  'change_category_status',
  'assign_product_categories',
  'update_store',
  'transition_store',
  'activate_reference_store',
  'update_staff',
  'register_domain',
  'verify_domain',
  'set_canonical_domain',
  'revoke_domain',
  'renew_domain_challenge',
  'create_listing',
  'prepare_catalog_import',
  'confirm_catalog_import',
  'update_listing',
  'reserve_listing_media',
  'save_listing_media',
  'publish_listing',
  'withdraw_listing',
  'archive_listing',
] as const;

type StoreOperation = (typeof ecommerceStoreReceiptOperations)[number];
type ReceiptScope =
  | { storeId: null; operation: 'create_store' }
  | { storeId: string; operation: StoreOperation };

@Injectable()
export class ReadEcommerceReceiptUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  execute(
    actor: ActorReference,
    businessId: string,
    requestKey: string,
    { storeId, operation }: ReceiptScope,
  ) {
    const requestId = ecommerceRequestKey(requestKey);
    const read = async (
      { manager, businessId, actorId }: EcommerceTransaction,
      authorizedStoreId: string | null,
    ) => {
      const [receipt]: { result: Record<string, unknown> }[] = await manager.query(
        `SELECT result FROM ecommerce_admin_receipts
         WHERE business_id=$1 AND actor_id=$2 AND operation=$3 AND request_key=$4
           AND ($5::uuid IS NULL OR store_id=$5)`,
        [businessId, actorId, operation, requestId, authorizedStoreId],
      );
      return {
        receipt: receipt ? { requestKey: requestId, operation, result: receipt.result } : null,
      };
    };

    if (operation === 'publish_listing' || operation === 'withdraw_listing') {
      return this.authority.readStore(actor, businessId, storeId, 'catalog:publish', scope => read(scope, scope.store.id));
    }
    if (operation === 'publish_store_content') {
      return this.authority.readContent(actor, businessId, storeId, scope => read(scope, scope.store.id));
    }
    if (operation === 'create_listing' || operation === 'update_listing' || operation === 'archive_listing' ||
        operation === 'reserve_listing_media' || operation === 'save_listing_media' ||
        operation === 'prepare_catalog_import' || operation === 'confirm_catalog_import') {
      return this.authority.readStore(actor, businessId, storeId, 'catalog:write', scope => read(scope, scope.store.id));
    }
    if (operation === 'update_store') {
      return this.authority.readStore(actor, businessId, storeId, 'store:manage', async scope => {
        const { receipt } = await read(scope, scope.store.id);
        const store = receipt?.result.store;
        if (!receipt || !store || typeof store !== 'object' || Array.isArray(store)) return { receipt: null };
        return { receipt: { ...receipt, result: { ...receipt.result, store: { ...store, capabilities: scope.capabilities } } } };
      });
    }
    return this.authority.read(actor, businessId, async scope => {
      if (storeId !== null) {
        const [store]: { id: string }[] = await scope.manager.query(
          'SELECT id FROM ecommerce_stores WHERE business_id=$1 AND id=$2',
          [scope.businessId, storeId],
        );
        if (!store) throw new NotFoundException('business:resource_not_found');
      }
      return read(scope, storeId);
    });
  }
}
