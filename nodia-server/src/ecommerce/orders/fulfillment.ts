import type {
  EcommerceCancelOrderDto, EcommerceCollectOrderDto, EcommerceDeliverOrderDto, EcommerceDispatchOrderDto, OrderCommandReceiptDto, EcommerceOrderVersionDto,
} from '../dto/order-command.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';

export type OrderAction =
  | { action: 'start' | 'ready_for_pickup'; body: EcommerceOrderVersionDto }
  | { action: 'dispatch'; body: EcommerceDispatchOrderDto }
  | { action: 'deliver'; body: EcommerceDeliverOrderDto }
  | { action: 'collect'; body: EcommerceCollectOrderDto }
  | { action: 'cancel'; body: EcommerceCancelOrderDto };

export type OrderPosition = Omit<OrderCommandReceiptDto, 'orderId'> & {
  kind: 'shipping' | 'pickup';
  paid: boolean;
  converted: boolean;
  lastEvent: Date;
  now: Date;
};

type FulfillmentAction = Exclude<OrderAction['action'], 'cancel'>;
type Position = Pick<OrderPosition, 'fulfillmentState' | 'orderState' | 'kind' | 'paid' | 'converted'>;

function handedOff({ fulfillmentState, orderState }: Position) {
  return ['dispatched', 'delivered', 'collected'].includes(fulfillmentState) || orderState === 'closed';
}

function canCancel(order: Position) {
  return !handedOff(order) && order.fulfillmentState !== 'cancelled'
    && order.orderState !== 'cancelled' && order.orderState !== 'cancellation_pending';
}

function nextFulfillment({ fulfillmentState, orderState, kind, paid, converted }: Position): FulfillmentAction | undefined {
  if (orderState !== 'confirmed' || !paid || !converted) return;
  if (fulfillmentState === 'unfulfilled') return 'start';
  if (fulfillmentState === 'preparing') return kind === 'shipping' ? 'dispatch' : 'ready_for_pickup';
  if (fulfillmentState === 'dispatched' && kind === 'shipping') return 'deliver';
  if (fulfillmentState === 'ready_for_pickup' && kind === 'pickup') return 'collect';
}

export function availableOrderActions(order: Position, capabilities: readonly string[]): OrderAction['action'][] {
  const actions: OrderAction['action'][] = [];
  const fulfillment = capabilities.includes('orders:fulfill') && nextFulfillment(order);
  if (fulfillment) actions.push(fulfillment);
  if (capabilities.includes('orders:cancel') && canCancel(order)) actions.push('cancel');
  return actions;
}

function invalid(): never {
  throw ecommerceError(409, 'INVALID_FULFILLMENT_TRANSITION', 'invalid_fulfillment_transition');
}

export function transition(order: OrderPosition, command: OrderAction) {
  const { now } = order;
  if (command.action === 'cancel') {
    if (handedOff(order))
      throw ecommerceError(409, 'FULFILLMENT_ALREADY_HANDOFF', 'fulfillment_already_handoff');
    if (!canCancel(order)) invalid();
    return { state: 'cancelled', occurredAt: now, details: { reason: command.body.reason } } as const;
  }
  if (command.action !== nextFulfillment(order)) invalid();
  switch (command.action) {
    case 'start':
      return { state: 'preparing', occurredAt: now, details: {} } as const;
    case 'dispatch': {
      const { trackingUrl, trackingCode } = command.body;
      if (trackingUrl !== undefined && trackingUrl !== 'https://tracking.example.test/track/' + trackingCode)
        throw ecommerceError(400, 'TRACKING_URL_INVALID', 'tracking_url_invalid');
      return { state: 'dispatched', occurredAt: now, details: {} } as const;
    }
    case 'ready_for_pickup':
      return { state: 'ready_for_pickup', occurredAt: now, details: {} } as const;
    case 'deliver':
    case 'collect': {
      const occurredAt = new Date(command.body.occurredAt);
      if (!Number.isFinite(occurredAt.getTime()) || occurredAt < order.lastEvent || occurredAt > now)
        throw ecommerceError(400, 'INVALID_OCCURRENCE', 'invalid_occurrence');
      if (command.action === 'collect') {
        const { kind: verificationKind, evidenceReference } = command.body.verification;
        return { state: 'collected', occurredAt, details: { verificationKind, evidenceReference } } as const;
      }
      return { state: 'delivered', occurredAt, details: { evidenceReference: command.body.evidenceReference } } as const;
    }
  }
}
