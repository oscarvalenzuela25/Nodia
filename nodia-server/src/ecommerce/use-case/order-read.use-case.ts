import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { AttemptPilot, contactEmailDigest, contactEmailKey, validConnection } from '../checkout/attempt-pilot.js';
import type { OrderListQueryDto } from '../dto/order-read.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { readCustomer } from '../orders/order-privacy.js';
import { listOrders, loadOrder, orderDetail, orderTimeline, verifySearchIndex } from '../orders/order-read.repository.js';

@Injectable()
export class OrderReadUseCase {
  constructor(private readonly authority: EcommerceAuthority, private readonly pilot: AttemptPilot) {}

  list(actor: ActorReference, storeId: string, query: OrderListQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'orders:read', async scope => {
      if (query.contactEmail === undefined) return listOrders(scope, query);
      if (!scope.capabilities.includes('orders:read_private'))
        throw ecommerceError(403, 'STORE_CAPABILITY_REQUIRED', 'store_capability_required');
      const target = { businessId: scope.businessId, storeId: scope.store.id };
      const connection = this.pilot.connection(target);
      if (!validConnection(connection)) throw ecommerceError(503, 'ORDER_SEARCH_UNAVAILABLE', 'busy');
      await verifySearchIndex(scope, contactEmailKey(connection, target));
      const result = await listOrders(scope, query, contactEmailDigest(connection, target, query.contactEmail));
      await writeEcommerceAudit(scope.manager, {
        ...target, actorId: scope.actorId, action: 'search_order_email', resourceType: 'store',
        resourceId: scope.store.id, version: scope.store.version, changes: { matched: result.items.length },
      });
      return result;
    });
  }

  detail(actor: ActorReference, storeId: string, orderId: string, businessId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'orders:read', async scope => {
      const privateRead = scope.capabilities.includes('orders:read_private');
      const row = await loadOrder(scope, orderId, privateRead);
      const timeline = await orderTimeline(scope, row, privateRead);
      const result = orderDetail(row, timeline, scope.capabilities);
      if (privateRead) {
        const target = { businessId: scope.businessId, storeId: scope.store.id };
        const customer = readCustomer(this.pilot.connection(target), target, row);
        if (customer) result.customer = customer;
        else result.customerStatus = 'unavailable';
        await writeEcommerceAudit(scope.manager, {
          ...target, actorId: scope.actorId, action: 'read_private_order', resourceType: 'order',
          resourceId: row.orderId, version: row.version, changes: { customerAvailable: !!customer },
        });
      }
      return result;
    });
  }
}
