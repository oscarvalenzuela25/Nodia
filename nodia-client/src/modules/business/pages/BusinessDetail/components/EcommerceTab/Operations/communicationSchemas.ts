import { z } from "zod";
import { cursor, instant, minor, revision } from "./orderSchemas";

const id = z.uuid();
const text = z.string().min(1).nullable();
export const notices = z.object({
  items: z.array(z.object({
    notificationId: id, sourceEventId: id, version: revision, occurredAt: instant, deliveredAt: instant.nullable(),
    kind: z.enum(["order_confirmed", "payment_review", "dispatched", "ready_for_pickup", "delivered", "cancelled", "refund_confirmed"]),
    status: z.enum(["queued", "sending", "submitted", "delivered", "bounced", "failed", "uncertain"]),
    attempts: z.number().int().nonnegative(), recipient: text, reason: text, responsible: text, nextAction: text,
    canResend: z.boolean().optional(),
  })).max(100),
  nextCursor: cursor.nullable(),
});
export const resendReceipt = z.object({
  notificationId: id, jobId: id, version: revision, status: z.literal("queued"),
});
export type Notice = z.infer<typeof notices>["items"][number];

export const fiscal = z.object({
  orderId: id, version: revision,
  items: z.array(z.object({
    obligationId: id, sourceEventId: id, createdAt: instant, refundId: id.nullable(), baseDocumentId: id.nullable(),
    kind: z.enum(["receipt", "credit_note", "voucher", "voucher_reversal"]).nullable(), model: text, revision: text,
    currency: z.literal("CLP"), totalMinor: minor, netMinor: minor.nullable(), taxMinor: minor.nullable(),
    status: z.enum(["pending", "in_review", "documented"]), responsible: z.literal("accounting"), nextAction: text,
    documentId: id.nullable(), source: text, quality: text, issuerTaxId: text, evidenceReference: text,
    folio: text, externalReference: text, dueAt: instant.nullable(), issuedAt: instant.nullable(), deliveredAt: instant.nullable(),
    canRegister: z.boolean().optional(),
  })),
});
export const fiscalReceipt = z.object({
  documentId: id, obligationId: id, version: revision, status: z.literal("documented"),
});
export type FiscalItem = z.infer<typeof fiscal>["items"][number];
