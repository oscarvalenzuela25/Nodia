import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { lockOrderScope } from '../orders/order-lock.js';
import { recordAftercare } from '../aftercare/order-effects.js';
import { confirmRefund, quoteRefund, scheduleObservation } from '../aftercare/refund-admission.js';
import { applyReturn, type ReturnCommand } from '../aftercare/returns.js';
import { FintocTestConnections } from '../checkout/fintoc/fintoc-sessions.js';
import type { EcommerceConfirmRefundDto, EcommerceQuoteRefundDto, EcommerceReconcileRefundDto } from '../dto/refund.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';

type Access = { actor: ActorReference; storeId: string; requestKey: string };
type Outcome<T> = { orderId: string; version: string; result: T; changes: Record<string, unknown> };

@Injectable()
export class AftercareUseCase {
  constructor(private readonly authority: EcommerceAuthority, private readonly connections: FintocTestConnections) {}

  private run<T>({ actor, storeId, requestKey }: Access, businessId: string,
    capability: 'returns:manage' | 'refunds:manage' | 'refunds:reconcile', operation: string, command: unknown,
    execute: (scope: EcommerceStoreTransaction) => Promise<Outcome<T>>, restock = false) {
    return this.authority.writeAftercare(actor, businessId, storeId, capability, scope => {
      if (restock && !scope.capabilities.includes('inventory:restock'))
        throw ecommerceError(403, 'STORE_CAPABILITY_REQUIRED', 'store_capability_required');
      return runEcommerceCommand<T>(scope, { storeId, requestKey, operation, command }, async () => {
        const { orderId, version, result, changes } = await execute(scope);
        await writeEcommerceAudit(scope.manager, { businessId, storeId, actorId: scope.actorId,
          action: operation, resourceType: 'order', resourceId: orderId, version, changes });
        return { storeId, result };
      });
    });
  }

  physical(access: Access, orderId: string, command: ReturnCommand) {
    const { businessId, expectedVersion } = command.body;
    const operation = { create: 'return_opened', receive: 'return_received', resolve: 'return_resolved' } as const;
    const kind = operation[command.action];
    return this.run(access, businessId, 'returns:manage', kind, { orderId, ...command }, async scope => {
      const target = { businessId, storeId: scope.store.id };
      const order = await lockOrderScope(scope.manager, target, orderId);
      assertEcommerceVersion(order.version, expectedVersion);
      const receipt = await applyReturn(scope, orderId, command);
      const { returnId } = receipt;
      if (command.action === 'resolve' && command.body.decision === 'reject_remaining') {
        const excess = await scope.manager.query<{ id: string }[]>(`
          SELECT l.id FROM ecommerce_return_lines l WHERE l.return_id=$1 AND l.order_id=$2
            AND l.quantity-l.rejected < (
              SELECT sum((item->>'quantity')::int) FROM ecommerce_refund_quotes q
              JOIN ecommerce_refunds r ON r.quote_id=q.id AND r.status<>'failed'
              CROSS JOIN LATERAL jsonb_array_elements(q.breakdown->'lines') item
              WHERE q.return_id=l.return_id AND q.order_id=l.order_id AND item->>'orderLineId'=l.order_line_id::text
            )`, [returnId, orderId]);
        if (excess.length) throw ecommerceError(409, 'REFUND_LIMIT_EXCEEDED', 'refund_limit_exceeded');
      }
      const { version } = await recordAftercare(scope.manager, target, orderId, kind, { returnId }, scope);
      return { orderId, version, result: { ...receipt, version }, changes: { returnId, state: receipt.state } };
    }, command.action !== 'create' && command.body.lines.some(line => line.disposition === 'restock'));
  }

  quote(access: Access, orderId: string, body: EcommerceQuoteRefundDto) {
    return this.run(access, body.businessId, 'refunds:manage', 'refund_quote', { orderId, body }, async scope => {
      const result = await quoteRefund(scope, this.connections, orderId, body);
      return { orderId, version: result.orderVersion, result, changes: { refundQuoteId: result.refundQuoteId } };
    });
  }

  confirm(access: Access, orderId: string, body: EcommerceConfirmRefundDto) {
    return this.run(access, body.businessId, 'refunds:manage', 'refund_requested', { orderId, body }, async scope => {
      const result = await confirmRefund(scope, this.connections, orderId, body);
      return { orderId, version: result.orderVersion, result, changes: { refundId: result.refundId } };
    });
  }

  reconcile(access: Access, refundId: string, body: EcommerceReconcileRefundDto) {
    return this.run(access, body.businessId, 'refunds:reconcile', 'refund_observe', { refundId, body }, async scope => {
      const outcome = await scheduleObservation(scope, refundId, body);
      return { ...outcome, changes: { refundId, observationId: outcome.result.observationId } };
    });
  }
}
