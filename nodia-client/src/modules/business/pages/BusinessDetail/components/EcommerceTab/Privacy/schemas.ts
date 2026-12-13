import { z } from "zod";

export const privacyKinds = ["access", "correction", "restriction", "deletion", "pseudonymization"] as const;
export const privacyStates = ["received", "verified", "in_review", "decision_recorded", "closed"] as const;
export const privacyActions = ["verify", "review", "decide", "close"] as const;
export const privacyMethods = ["confirmed_channel", "verified_support_record"] as const;
export const privacyDecisions = ["proceed", "retain", "decline"] as const;
export const privacyReasons = [
  "identity_attested", "scope_review", "scope_confirmed", "retention_basis", "outside_scope", "decision_communicated",
] as const;

const uuid = z.uuidv4();
const version = z.string().regex(/^[1-9]\d{0,18}$/);
const actor = z.string().regex(/^[1-9]\d{0,18}$/);
const state = z.enum(privacyStates);
const decision = z.enum(privacyDecisions);
const instant = z.iso.datetime({ offset: true });

export const privacyReceipt = z.object({
  requestId: uuid, businessId: z.uuid(), storeId: z.uuid(), version, state,
});
const privacySummary = privacyReceipt.extend({
  kind: z.enum(privacyKinds), decision: decision.nullable(),
  recordedAt: instant, dueAt: instant, responsibleId: actor,
});
export const privacyList = z.object({
  enabled: z.boolean(), items: z.array(privacySummary).max(100),
  nextCursor: z.string().regex(/^[a-zA-Z0-9_-]{1,256}$/).nullable(),
});
export const privacyDetail = privacySummary.extend({
  subjectReference: uuid, nextAction: z.enum(privacyActions).nullable(),
  history: z.array(z.object({
    version, actorId: actor, occurredAt: instant,
    action: z.enum(["register", ...privacyActions]),
    reason: z.enum(privacyReasons).nullable(), method: z.enum(privacyMethods).nullable(),
    decision: decision.nullable(), evidenceReference: uuid.nullable(),
  })).min(1).max(5), artifact: z.null(),
});

export type PrivacyReceipt = z.infer<typeof privacyReceipt>;
export type PrivacySummary = z.infer<typeof privacySummary>;
export type PrivacyDetail = z.infer<typeof privacyDetail>;
export type PrivacyAction = (typeof privacyActions)[number];

const invalid = "business:ecommerce.invalid_input";
export const openPrivacyForm = z.object({
  kind: z.enum(privacyKinds, { error: invalid }),
  subjectReference: z.uuidv4({ error: invalid }),
  dueAt: z.string().refine(value => privacyDeadline(value) !== null, { error: invalid }),
});

export function privacyDeadline(value: string): string | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!parts || Number(parts[1]) < 1000) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const local = [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()];
  // Reject invalid dates normalized by the browser, including a skipped DST hour.
  return local.every((part, index) => part === Number(parts[index + 1])) ? date.toISOString() : null;
}

const decisionReasons = {
  proceed: "scope_confirmed", retain: "retention_basis", decline: "outside_scope",
} as const;
const actionReasons = { verify: "identity_attested", review: "scope_review", close: "decision_communicated" } as const;
export function transitionPrivacyForm(action: PrivacyAction) {
  return z.object({
    evidenceReference: z.uuidv4({ error: invalid }),
    reason: z.enum(privacyReasons, { error: invalid }),
    method: z.enum([...privacyMethods, ""], { error: invalid }),
    decision: z.enum([...privacyDecisions, ""], { error: invalid }),
  }).superRefine((value, context) => {
    if (action === "verify" && !value.method) context.addIssue({ code: "custom", path: ["method"], message: invalid });
    if (action === "decide" && !value.decision) context.addIssue({ code: "custom", path: ["decision"], message: invalid });
    const validReason = action === "decide" ? value.decision && value.reason === decisionReasons[value.decision]
      : value.reason === actionReasons[action];
    if (!validReason) context.addIssue({ code: "custom", path: ["reason"], message: invalid });
  });
}

export function reasonsFor(action: PrivacyAction, choice: "" | (typeof privacyDecisions)[number]) {
  if (action !== "decide") return [actionReasons[action]];
  return choice ? [decisionReasons[choice]] : [];
}

export type OpenPrivacyForm = z.infer<typeof openPrivacyForm>;
export type TransitionPrivacyForm = z.infer<ReturnType<typeof transitionPrivacyForm>>;
export type PrivacyFilters = { state?: (typeof privacyStates)[number]; kind?: (typeof privacyKinds)[number]; cursor?: string };
