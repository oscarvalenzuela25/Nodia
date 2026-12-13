import { z } from "zod";
import { categoryReason, configurationFields, storeSummary } from "./schemas";

export const orderPermissions = [
  "orders:read", "orders:read_private", "orders:fulfill", "orders:cancel", "payments:read",
  "returns:manage", "inventory:restock", "refunds:manage", "refunds:reconcile",
  "finance:read", "settlements:import", "settlements:resolve", "finance:export",
  "notifications:read", "notifications:resend", "fiscal:read", "fiscal:register", "privacy:manage",
] as const;

const positiveId = z.string().regex(/^[1-9][0-9]{0,18}$/);
const instant = z.iso.datetime({ offset: true });

export const storeDetail = storeSummary.extend({
  state: z.enum(["draft", "active", "paused", "retired"]),
  version: positiveId,
  defaultLocale: z.string().max(16).nullable(),
  baseCurrency: z.string().length(3).nullable(),
  timeZone: z.string().max(64).nullable(),
  templateKey: z.literal("standard").nullable(),
  templateVersion: z.literal(1).nullable(),
  capabilities: z.array(z.enum([
    "store:read", "store:manage", "domain:manage", "staff:manage", "catalog:write", "catalog:publish", "inventory:read", "content:publish",
    ...orderPermissions,
  ])).max(8 + orderPermissions.length),
  hasPublication: z.boolean(),
  canonicalHostname: z.string().min(1).max(253).nullable(),
});

const editorCapability = z.enum(["store:read", "store:manage", "catalog:write", "catalog:publish", "inventory:read", ...orderPermissions]);
export const staffMember = z.object({
  userId: positiveId,
  name: z.string().nullable(),
  capabilities: z.array(editorCapability).max(editorCapability.options.length).refine(values =>
    !values.length || values.includes("store:read")),
});

export const domainRecord = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  storeId: z.uuid(),
  hostname: z.string().min(1).max(253),
  state: z.enum(["pending_verification", "verified", "pending_tls", "active", "revoked"]),
  version: positiveId,
  isCanonical: z.boolean(),
  challenge: z.object({
    type: z.literal("TXT"),
    name: z.string().min(1),
    value: z.string().min(1),
    expiresAt: instant,
  }).nullable(),
  verifiedAt: instant.nullable(),
  tlsCheckedAt: instant.nullable(),
  revokedAt: instant.nullable(),
  lastErrorCode: z.string().max(64).nullable(),
  verificationPending: z.boolean(),
});

export const editableSettings = configurationFields.omit({ baseCurrency: true });
export const domainForm = z.object({
  hostname: z.string().trim().min(1, "business:ecommerce.required_field")
    .max(253, "business:ecommerce.text_too_long")
    .refine(value => /[.\u3002\uff0e\uff61]/u.test(value) && !/[\s/\\:@?#%]/u.test(value),
      "business:ecommerce.invalid_domain"),
});

export const reasonForm = z.object({ reason: categoryReason });
export const requiredReasonForm = z.object({
  reason: z.string().trim().min(1, "business:ecommerce.transition_reason_required")
    .max(240, "business:ecommerce.text_too_long"),
});

export type StoreDetail = z.infer<typeof storeDetail>;
export type StaffMember = z.infer<typeof staffMember>;
export type DomainRecord = z.infer<typeof domainRecord>;
export type EditableSettings = z.infer<typeof editableSettings>;
export type StoreTransition = "activate" | "pause" | "resume" | "retire";
export type DomainTransition = "verify" | "canonical" | "revoke" | "renew";
