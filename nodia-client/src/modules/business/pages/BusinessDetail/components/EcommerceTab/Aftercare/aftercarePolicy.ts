import { z } from "zod";
import { instant, revision } from "../Operations/orderSchemas";
import type { OrderDetail } from "../Operations/orderSchemas";

export type AftercareAction =
  | { kind: "cancel" | "open_return" | "quote" }
  | { kind: "receive" | "resolve_inspection" | "reject_remaining" | "close_return"; returnId: string }
  | { kind: "observe"; refundId: string };

export type AftercareContext = {
  order: OrderDetail;
  capabilities: readonly string[];
};

export const returnReasons = ["withdrawal", "warranty", "commercial", "cancellation"] as const;
const stockDecisions = ["restock", "write_off", "inspection_pending"] as const;
type StockDecision = (typeof stockDecisions)[number];

export type Candidate = {
  id: string;
  orderLineId: string;
  title: string;
  max: number;
  unitEffectiveMinor: string;
};

export type AftercareFields = {
  reason: string;
  reasonKind: string;
  occurredAt: string;
  returnId: string;
  includeShipping: boolean;
  quantities: Record<string, string | undefined>;
  dispositions: Record<string, string | undefined>;
};

export const emptyAftercareFields: AftercareFields = {
  reason: "",
  reasonKind: "",
  occurredAt: "",
  returnId: "",
  includeShipping: false,
  quantities: {},
  dispositions: {},
};

export const findReturn = (order: OrderDetail, id: string) => order.returns?.find(item => item.returnId === id);
export const findRefund = (order: OrderDetail, id: string) => order.refunds?.find(item => item.refundId === id);
export const currentVersion = (order: OrderDetail, action: AftercareAction) =>
  action.kind === "observe" ? findRefund(order, action.refundId)?.version : order.version;
export const awaitingReturn = (line: { quantity: number; received: number; rejected: number }) =>
  line.quantity - line.received - line.rejected;

export function candidateLines(order: OrderDetail, action: AftercareAction, selectedReturn = ""): Candidate[] {
  const result: Candidate[] = [];
  if (action.kind === "open_return") {
    const consumed = new Map<string, number>();
    for (const item of order.returns ?? []) {
      for (const line of item.lines) {
        consumed.set(line.orderLineId, (consumed.get(line.orderLineId) ?? 0) + line.quantity - line.rejected);
      }
    }
    for (const line of order.lines) {
      const max = line.quantity - (consumed.get(line.orderLineId) ?? 0);
      if (max > 0) result.push({ id: line.orderLineId, ...line, max });
    }
  } else if (action.kind === "quote") {
    const availability = order.refundAvailability;
    const lines = selectedReturn ? availability?.returns.find(item => item.returnId === selectedReturn)?.lines
      : availability?.lines;
    const limits = new Map(lines?.map(line => [line.orderLineId, line.quantity]));
    for (const line of order.lines) {
      const max = limits.get(line.orderLineId);
      if (max) result.push({ id: line.orderLineId, ...line, max });
    }
  } else if ("returnId" in action && action.kind !== "close_return") {
    const item = findReturn(order, action.returnId);
    const products = new Map(order.lines.map(line => [line.orderLineId, line]));
    for (const line of item?.lines ?? []) {
      const product = products.get(line.orderLineId);
      if (!product) continue;
      const max = action.kind === "resolve_inspection" ? line.inspectionPending : awaitingReturn(line);
      if (max > 0) result.push({ ...product, id: line.returnLineId, max });
    }
  }
  return result;
}

export function hasActionGrant({ capabilities }: AftercareContext, action: AftercareAction) {
  const required = action.kind === "cancel" ? "orders:cancel"
    : action.kind === "quote" ? "refunds:manage"
      : action.kind === "observe" ? "refunds:reconcile" : "returns:manage";
  return capabilities.includes(required);
}

export function actionAvailable(context: AftercareContext, action: AftercareAction) {
  const { order } = context;
  if (!hasActionGrant(context, action)) return false;
  if (action.kind === "cancel") return order.actions.includes("cancel");
  if (action.kind === "quote") {
    return ["closed", "cancellation_pending", "cancelled"].includes(order.orderState)
      && ["paid", "partially_refunded"].includes(order.paymentState)
      && Boolean(order.refundAvailability?.shipping || order.refundAvailability?.lines.length);
  }
  if (action.kind === "observe") {
    const refund = findRefund(order, action.refundId);
    return refund?.status === "uncertain" || refund?.status === "pending";
  }
  if (!order.returns) return false;
  if (action.kind === "open_return") {
    const handoff = ["dispatched", "delivered", "collected"].includes(order.fulfillmentState);
    const cancellation = order.orderState === "cancellation_pending" && order.fulfillmentState === "cancelled";
    return order.inventoryDebited === true && (handoff || cancellation) && candidateLines(order, action).length > 0;
  }
  if (!("returnId" in action)) return false;
  const item = findReturn(order, action.returnId);
  if (!item || item.state === "closed") return false;
  return action.kind === "close_return"
    ? item.lines.every(line => awaitingReturn(line) === 0 && line.inspectionPending === 0)
    : candidateLines(order, action).length > 0;
}

export function stockOptions(action: AftercareAction, capabilities: readonly string[]): StockDecision[] {
  if (action.kind !== "receive" && action.kind !== "resolve_inspection") return [];
  return stockDecisions.filter(decision => {
    if (decision === "restock") return capabilities.includes("inventory:restock");
    if (decision === "inspection_pending") return action.kind === "receive";
    return true;
  });
}

export const isShippingAdjustment = (fields: Pick<AftercareFields, "includeShipping" | "quantities">) =>
  fields.includeShipping && !Object.values(fields.quantities).some(value => value?.trim());

const reason = z.string().trim().max(500).regex(/^[^\s\p{Cc}\p{Cf}\p{Zl}\p{Zp}](?:[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]*[^\s\p{Cc}\p{Cf}\p{Zl}\p{Zp}])?$/u);

export function aftercareForm({ order, capabilities }: AftercareContext, action: AftercareAction) {
  return z.object({
    reason: z.string(),
    reasonKind: z.string(),
    occurredAt: z.string(),
    returnId: z.string(),
    includeShipping: z.boolean(),
    quantities: z.record(z.string(), z.string().optional()),
    dispositions: z.record(z.string(), z.string().optional()),
  }).superRefine((fields, ctx) => {
    const issue = (path: string[], message: string) => ctx.addIssue({
      code: "custom", path, message: "business:ecommerce.aftercare_" + message,
    });
    const shippingOnly = action.kind === "quote" && isShippingAdjustment(fields);
    if (action.kind !== "receive" && !shippingOnly && !reason.safeParse(fields.reason).success) {
      issue(["reason"], "invalid_reason");
    }
    if (action.kind === "receive" && !instant.safeParse(fields.occurredAt).success) {
      issue(["occurredAt"], "invalid_time");
    }
    if (action.kind === "open_return" && order.orderState !== "cancellation_pending"
        && !returnReasons.slice(0, 3).some(kind => kind === fields.reasonKind)) {
      issue(["reasonKind"], "choose_reason_kind");
    }
    if (action.kind === "quote" && fields.returnId && !findReturn(order, fields.returnId)) {
      issue(["returnId"], "return_ineligible");
    }
    if (action.kind === "quote" && fields.includeShipping && !order.refundAvailability?.shipping) {
      issue(["includeShipping"], "shipping_ineligible");
    }
    if (action.kind === "cancel" || action.kind === "observe" || action.kind === "close_return") return;
    const choices = new Map(candidateLines(order, action, fields.returnId).map(line => [line.id, line]));
    const selected = Object.entries(fields.quantities).filter((entry): entry is [string, string] => Boolean(entry[1]?.trim()));
    if (!selected.length && !shippingOnly) issue(["root", "lines"], "choose_quantity");
    const allowed = stockOptions(action, capabilities);
    let invalidSelection = false;
    for (const [id, value] of selected) {
      const candidate = choices.get(id);
      if (!candidate) {
        invalidSelection = true;
        continue;
      }
      if (!/^[1-9]\d?$/.test(value.trim()) || Number(value) > candidate.max) {
        issue(["quantities", id], "invalid_quantity");
      }
      if (allowed.length && !allowed.some(item => item === fields.dispositions[id])) {
        issue(["dispositions", id], "choose_disposition");
      }
    }
    if (invalidSelection) issue(["root", "lines"], "review_lines");
  });
}

export type ReviewedLine = Candidate & { quantity: number; disposition?: StockDecision; originalMinor: string };
export type AftercarePreview = { body: object; lines: ReviewedLine[]; reason: string };

export function aftercarePreview(order: OrderDetail, action: AftercareAction, fields: AftercareFields, version: string): AftercarePreview {
  const enteredDisposition = (id: string) => stockDecisions.find(decision => decision === fields.dispositions[id]);
  const lines = candidateLines(order, action, fields.returnId)
    .filter(item => fields.quantities[item.id]?.trim())
    .map(item => {
      const quantity = Number(fields.quantities[item.id]);
      const disposition = action.kind === "reject_remaining" ? "write_off" as const : enteredDisposition(item.id);
      return { ...item, quantity, disposition,
        originalMinor: String(BigInt(item.unitEffectiveMinor) * BigInt(quantity)) };
    });
  const productLines = () => lines.map(({ orderLineId, quantity }) => ({ orderLineId, quantity }));
  const dispositions = () => lines.map(({ id: returnLineId, quantity, disposition }) => ({ returnLineId, quantity, disposition }));
  const reason = fields.reason.trim();
  const expected = { expectedVersion: revision.parse(version) };
  switch (action.kind) {
    case "cancel":
    case "observe":
      return { reason, lines, body: { ...expected, reason } };
    case "open_return":
      return { reason, lines, body: { ...expected, reason, lines: productLines(),
        reasonKind: order.orderState === "cancellation_pending" ? "cancellation" : fields.reasonKind } };
    case "receive":
      return { reason: "", lines, body: { ...expected, occurredAt: fields.occurredAt, lines: dispositions() } };
    case "close_return":
    case "resolve_inspection":
    case "reject_remaining":
      return { reason, lines, body: { ...expected, reason, lines: dispositions(),
        decision: action.kind === "close_return" ? "close" : action.kind } };
    case "quote":
      return { reason: isShippingAdjustment(fields) ? "" : reason, lines, body: {
        ...expected, reason: isShippingAdjustment(fields) ? "shipping_adjustment" : reason,
        lines: productLines(), includeShipping: fields.includeShipping, ...(fields.returnId && { returnId: fields.returnId }),
      } };
  }
}
