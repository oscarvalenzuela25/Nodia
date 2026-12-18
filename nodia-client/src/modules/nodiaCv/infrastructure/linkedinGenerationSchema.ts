import { z } from "zod";
import { cvSelectionSchema, sameCvSelection } from "./generationSchema";
import {
  linkedInLinkSchema, linkedInVariantInputSchema, linkedinAboutText, linkedinAboutLimit, linkedinHeadlineLimit,
  type LinkedInLink,
} from "./linkedinContentSchema";
import { cvContentLanguageSchema } from "./profileSchema";

export const linkedinPromptLimit = 6_000;
export const linkedinGenerationTarget = z.enum(["headline", "about"]);
export type LinkedInGenerationTarget = z.infer<typeof linkedinGenerationTarget>;
export type LinkedInPromptMode = "default" | "custom" | "mixed";

export const normaliseLinkedInText = (text: string) => text.replace(/\r\n?/g, "\n").trim();
export const linkedInTextLength = (text: string) => Array.from(normaliseLinkedInText(text)).length;

const prompt = z.strictObject({ version: z.string().min(1), text: z.string().min(1) });
export const linkedinPromptCatalog = z.strictObject({ headline: prompt, about: prompt });

const intent = {
  request_key: z.uuidv4(),
  profile_revision: z.int().positive(),
  language: cvContentLanguageSchema,
  target: linkedinGenerationTarget,
  base_target_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  selection: cvSelectionSchema,
  include_profile: z.boolean(),
};

const link = linkedInLinkSchema.nullable();

export const linkedinGenerationInput = z.strictObject({
  ...intent,
  about_link: link.optional(),
  prompt_mode: z.enum(["default", "custom", "mixed"]),
  prompt_text: z.string().transform(normaliseLinkedInText)
    .refine(text => linkedInTextLength(text) > 0 && linkedInTextLength(text) <= linkedinPromptLimit).optional(),
  default_prompt_version: z.string().min(1).optional(),
}).refine(value => (value.prompt_mode === "default") === !value.prompt_text)
  .refine(value => (value.prompt_mode === "custom") === !value.default_prompt_version)
  .refine(value => value.target === "about" || !value.about_link)
  .refine(value => value.include_profile || value.prompt_mode !== "default");

export type LinkedInGenerationInput = z.infer<typeof linkedinGenerationInput>;

export const linkedinGenerationReceipt = z.object({
  ...intent,
  id: z.uuidv4(),
  state: z.enum(["queued", "running", "ready", "failed", "unknown", "expired"]),
  profile_id: z.uuidv4(),
  source_language: cvContentLanguageSchema.nullable(),
  about_link: link,
  value: z.string().nullable(),
  error_code: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  expires_at: z.iso.datetime({ offset: true }),
}).refine(receipt => receipt.state === "ready" ? validLinkedInResult(receipt.target, receipt.value ?? "", receipt.about_link)
  : receipt.value === null)
  .refine(receipt => receipt.target === "about" || !receipt.about_link);

export type LinkedInGenerationReceipt = z.infer<typeof linkedinGenerationReceipt>;
export const linkedInActive = (receipt: LinkedInGenerationReceipt | null) => receipt?.state === "queued" || receipt?.state === "running";

export function linkedInReceiptMatches(receipt: LinkedInGenerationReceipt, intent: LinkedInGenerationInput) {
  return receipt.request_key === intent.request_key && receipt.profile_revision === intent.profile_revision
    && receipt.language === intent.language && receipt.target === intent.target
    && receipt.base_target_sha256 === intent.base_target_sha256 && sameCvSelection(receipt.selection, intent.selection)
    && receipt.include_profile === intent.include_profile
    && receipt.about_link?.label === intent.about_link?.label && receipt.about_link?.url === intent.about_link?.url;
}

export function linkedInResultCount(target: LinkedInGenerationTarget, value: string, link?: LinkedInLink | null) {
  return target === "about" ? linkedInTextLength(linkedinAboutText(value, link ?? undefined)) : linkedInTextLength(value);
}

export const linkedInResultLimit = (target: LinkedInGenerationTarget) => target === "about" ? linkedinAboutLimit : linkedinHeadlineLimit;

export function validLinkedInResult(target: LinkedInGenerationTarget, value: string, link?: LinkedInLink | null) {
  return Boolean(normaliseLinkedInText(value)) && !/<\/?[a-zA-Z][^>]*>/u.test(value)
    && linkedInVariantInputSchema.safeParse({
      headline: target === "headline" ? value : "",
      about: target === "about" ? value : "",
      ...(target === "about" && link ? { about_link: link } : {}),
    }).success;
}

export type LinkedInTargetSnapshot = { value: string; link: LinkedInLink | null };

export async function linkedInTargetHash({ value, link }: LinkedInTargetSnapshot) {
  const input = JSON.stringify([normaliseLinkedInText(value), link
    ? [normaliseLinkedInText(link.label), link.url.trim()] : null]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
