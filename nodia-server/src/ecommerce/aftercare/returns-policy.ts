import type {
  EcommerceReturnCreateDto, EcommerceReturnResolveDto, ReturnDispositionDto, ReturnLineReceiptDto,
} from '../dto/returns.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';

export function invalidTransition(): never {
  throw ecommerceError(409, 'INVALID_RETURN_TRANSITION', 'invalid_return_transition');
}

export function occurrence(value: string | undefined, earliest: Date, now: Date) {
  const at = value === undefined ? now : new Date(value);
  if (!Number.isFinite(at.getTime()) || at < earliest || at > now)
    throw ecommerceError(400, 'INVALID_OCCURRENCE', 'invalid_occurrence');
  return at;
}

export function assertEligible(order: { status: string; fulfillment: string; converted: boolean },
  kind: EcommerceReturnCreateDto['reasonKind']) {
  const cancellation = order.status === 'cancellation_pending' && order.fulfillment === 'cancelled';
  const handoff = ['dispatched', 'delivered', 'collected'].includes(order.fulfillment);
  if (!order.converted || !(kind === 'cancellation' ? cancellation : handoff)) invalidTransition();
}

function limitExceeded(): never {
  throw ecommerceError(409, 'RETURN_LIMIT_EXCEEDED', 'return_limit_exceeded');
}

export function assertAvailable(lines: EcommerceReturnCreateDto['lines'], remaining: Map<string, number>) {
  if (!lines.length) invalidTransition();
  const seen = new Set<string>();
  for (const { orderLineId, quantity } of lines) {
    const id = orderLineId.toLowerCase();
    if (seen.has(id) || !Number.isInteger(quantity) || quantity <= 0 || quantity > (remaining.get(id) ?? 0))
      limitExceeded();
    seen.add(id);
  }
}

export type Operation = 'receive' | EcommerceReturnResolveDto['decision'];

function outstanding(line: ReturnLineReceiptDto) {
  return line.quantity - line.rejected - line.received;
}

export function returnState(lines: ReturnLineReceiptDto[]) {
  if (!lines.some(line => line.received > 0)) return 'open' as const;
  return lines.every(line => outstanding(line) === 0) ? 'received' as const : 'partially_received' as const;
}

export function planDecisions<T extends ReturnLineReceiptDto>(
  lines: T[], operation: Operation, input: ReturnDispositionDto[],
) {
  if (!lines.length || (operation === 'close') !== (input.length === 0)) invalidTransition();
  if (operation === 'close' && lines.some(line => outstanding(line) || line.inspectionPending))
    invalidTransition();
  const available = new Map(lines.map(line => [line.returnLineId, line]));
  return input.map(({ returnLineId, quantity, disposition }) => {
    const id = returnLineId.toLowerCase();
    const line = available.get(id);
    if (!line) limitExceeded();
    available.delete(id);
    const max = operation === 'resolve_inspection' ? line.inspectionPending : outstanding(line);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > max) limitExceeded();
    if (operation === 'reject_remaining' && disposition !== 'write_off') invalidTransition();
    if (operation === 'resolve_inspection' && disposition === 'inspection_pending') invalidTransition();
    return { line, quantity, disposition: operation === 'reject_remaining' ? 'rejected' as const : disposition };
  });
}
