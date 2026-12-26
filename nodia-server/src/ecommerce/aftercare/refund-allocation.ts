import type { EcommerceQuoteRefundDto, RefundBreakdownDto } from '../dto/refund.dto.js';
import type { RefundAvailabilityDto } from '../dto/order-read.dto.js';
import type { QuoteDto } from '../dto/guest-cart.dto.js';
import type { ReturnReceiptDto } from '../dto/returns.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';

type OriginalLine = Pick<QuoteDto['lines'][number], 'quantity' | 'unitBaseMinor' | 'unitEffectiveMinor' |
  'unitTaxMinor' | 'totalMinor' | 'discountMinor' | 'taxMinor'> & { orderLineId: string };

export type Original = {
  amountMinor: string; shippingMinor: string; shippingTaxMinor: string; lines: OriginalLine[];
};

export type Allocation = { amount: string; breakdown: RefundBreakdownDto; returnId: string | null };

function limit(): never {
  throw ecommerceError(409, 'REFUND_LIMIT_EXCEEDED', 'refund_limit_exceeded');
}

type RefundableLine = Pick<OriginalLine, 'orderLineId' | 'quantity'>;

function refundUsage(available: ReadonlyMap<string, RefundableLine>, taken: readonly Allocation[]) {
  const used = new Map<string, Set<number>>();
  const linked = new Map<string, Map<string, number>>();
  let shippingTaken = false, consumed = 0n;
  for (const effect of taken) {
    consumed += BigInt(effect.amount);
    if (BigInt(effect.breakdown.shippingMinor) > 0n) shippingTaken = true;
    const returnLines = effect.returnId ? linked.get(effect.returnId) ?? new Map<string, number>() : undefined;
    if (effect.returnId && returnLines) linked.set(effect.returnId, returnLines);
    for (const { orderLineId: id, unitIndexes, quantity } of effect.breakdown.lines) {
      const indexes = used.get(id) ?? new Set<number>();
      if (quantity !== unitIndexes.length) return null;
      for (const index of unitIndexes) {
        if (indexes.has(index) || index < 0 || index >= (available.get(id)?.quantity ?? 0)) return null;
        indexes.add(index);
      }
      used.set(id, indexes);
      if (returnLines) returnLines.set(id, (returnLines.get(id) ?? 0) + quantity);
    }
  }
  return { used, linked, shippingTaken, consumed };
}

export function availableRefunds(lines: readonly RefundableLine[], shippingMinor: string,
  taken: readonly Allocation[], returns: readonly ReturnReceiptDto[]): RefundAvailabilityDto | undefined {
  const usage = refundUsage(new Map(lines.map(line => [line.orderLineId, line])), taken);
  if (!usage) return;
  const remaining = lines.map(({ orderLineId, quantity }) => ({
    orderLineId, quantity: quantity - (usage.used.get(orderLineId)?.size ?? 0),
  })).filter(line => line.quantity > 0);
  const byLine = new Map(remaining.map(line => [line.orderLineId, line.quantity]));
  return {
    lines: remaining,
    shipping: !usage.shippingTaken && BigInt(shippingMinor) > 0n,
    returns: returns.map(item => {
      const linked = usage.linked.get(item.returnId);
      const lines = item.lines.map(line => ({
        orderLineId: line.orderLineId,
        quantity: Math.min(byLine.get(line.orderLineId) ?? 0,
          line.quantity - line.rejected - (linked?.get(line.orderLineId) ?? 0)),
      })).filter(line => line.quantity > 0);
      return { returnId: item.returnId, lines };
    }),
  };
}

// The checkout snapshot allocates tax rounding to individual units. A failed refund
// may free a unit before a later committed allocation, so a simple count is insufficient.
export function allocateRefund(original: Original, taken: Allocation[],
  input: Pick<EcommerceQuoteRefundDto, 'lines' | 'includeShipping' | 'reason' | 'returnId'>,
  eligible?: ReadonlyMap<string, number>) {
  if (input.lines.length === 0 && (!input.includeShipping || input.reason !== 'shipping_adjustment')) limit();
  const requested = new Map(input.lines.map(line => [line.orderLineId.toLowerCase(), line.quantity]));
  if (requested.size !== input.lines.length || (input.returnId && !eligible)) limit();
  const available = new Map(original.lines.map(item => [item.orderLineId, item]));
  const usage = refundUsage(available, taken);
  if (!usage) limit();
  const { used, shippingTaken, consumed } = usage;
  const linked = input.returnId ? usage.linked.get(input.returnId) : undefined;
  const shipping = input.includeShipping ? BigInt(original.shippingMinor) : 0n;
  const shippingTax = input.includeShipping ? BigInt(original.shippingTaxMinor) : 0n;
  if (input.includeShipping && (shippingTaken || shipping <= 0n || shippingTax > shipping)) limit();
  let total = shipping, taxes = shippingTax, discounts = 0n;
  const lines: RefundBreakdownDto['lines'] = [];
  for (const [id, quantity] of [...requested].sort(([a], [b]) => a.localeCompare(b))) {
    const line = available.get(id);
    if (!line || !Number.isInteger(quantity) || quantity < 1 ||
        (eligible && quantity + (linked?.get(id) ?? 0) > (eligible.get(id) ?? 0))) limit();
    const base = BigInt(line.unitBaseMinor), price = BigInt(line.unitEffectiveMinor);
    if (line.unitTaxMinor.length !== line.quantity || price * BigInt(line.quantity) !== BigInt(line.totalMinor)
        || base < price || (base - price) * BigInt(line.quantity) !== BigInt(line.discountMinor)
        || line.unitTaxMinor.reduce((sum, value) => sum + BigInt(value), 0n) !== BigInt(line.taxMinor)) limit();
    const unitIndexes = line.unitTaxMinor.map((_, i) => i).filter(i => !used.get(id)?.has(i)).slice(0, quantity);
    if (unitIndexes.length !== quantity) limit();
    const gross = price * BigInt(quantity);
    const discount = (base - price) * BigInt(quantity);
    const tax = unitIndexes.reduce((sum, i) => sum + BigInt(line.unitTaxMinor[i]), 0n);
    if (tax > gross || gross <= 0n) limit();
    total += gross;
    taxes += tax;
    discounts += discount;
    lines.push({ orderLineId: id, quantity, unitIndexes, subtotalMinor: String(gross + discount),
      discountMinor: String(discount), totalMinor: String(gross), taxMinor: String(tax), netMinor: String(gross - tax) });
  }
  if (total <= 0n || consumed + total > BigInt(original.amountMinor) || total > BigInt(Number.MAX_SAFE_INTEGER)) limit();
  return { amount: String(total), breakdown: {
    lines, shippingMinor: String(shipping), shippingTaxMinor: String(shippingTax),
    taxMinor: String(taxes), netMinor: String(total - taxes), discountMinor: String(discounts),
  } };
}
