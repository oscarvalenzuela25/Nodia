import { Injectable, NotFoundException } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';

export const ecommerceStoreReceiptOperations = [
  'save_draft',
  'create_category',
  'update_category',
  'change_category_status',
  'assign_product_categories',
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
    return this.authority.read(actor, businessId, async scope => {
      const { manager, businessId, actorId } = scope;
      if (storeId !== null) {
        const [store]: { id: string }[] = await manager.query(
          'SELECT id FROM ecommerce_stores WHERE business_id=$1 AND id=$2',
          [businessId, storeId],
        );
        if (!store) throw new NotFoundException('business:resource_not_found');
      }
      const [receipt]: { result: Record<string, unknown> }[] = await manager.query(
        `SELECT result FROM ecommerce_admin_receipts
         WHERE business_id=$1 AND actor_id=$2 AND operation=$3 AND request_key=$4
           AND ($5::uuid IS NULL OR store_id=$5)`,
        [businessId, actorId, operation, requestId, storeId],
      );
      return {
        receipt: receipt ? { requestKey: requestId, operation, result: receipt.result } : null,
      };
    });
  }
}
