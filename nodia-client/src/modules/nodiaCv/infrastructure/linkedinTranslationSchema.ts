import { z } from "zod";
import { cvSelectionSchema, sameCvSelection } from "./generationSchema";
import { linkedInVariantInputSchema } from "./linkedinContentSchema";
import { cvContentLanguageSchema, type CvContentLanguage } from "./profileSchema";

export const linkedInTranslationTargetLanguage = (source: CvContentLanguage): CvContentLanguage =>
  source === "es" ? "en" : "es";

export const linkedinTranslationFields = z.strictObject({
  headline: linkedInVariantInputSchema.shape.headline.refine(Boolean).optional(),
  about: linkedInVariantInputSchema.shape.about.refine(Boolean).optional(),
  about_link: linkedInVariantInputSchema.shape.about_link,
}).refine(fields => Boolean(fields.headline || fields.about || fields.about_link))
  .refine(({ headline = "", about = "", about_link }) => linkedInVariantInputSchema.safeParse({
    headline, about, ...(about_link && { about_link }),
  }).success);

export type LinkedInTranslationFields = z.infer<typeof linkedinTranslationFields>;

const intent = {
  request_key: z.uuidv4(),
  profile_revision: z.int().min(1).max(2_147_483_647),
  content_revision: z.int().min(0).max(2_147_483_647),
  source_language: cvContentLanguageSchema,
  base_draft_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  selection: cvSelectionSchema,
};

export const linkedinTranslationInput = z.strictObject({
  ...intent,
  source: linkedinTranslationFields,
});

export type LinkedInTranslationInput = z.infer<typeof linkedinTranslationInput>;

const translatedFields = linkedinTranslationFields.refine(fields =>
  [fields.headline, fields.about, fields.about_link?.label].every(value => !value || !/<\/?[a-zA-Z][^>]*>/u.test(value)));

export const linkedinTranslationReceipt = z.strictObject({
  ...intent,
  id: z.uuidv4(),
  state: z.enum(["queued", "running", "ready", "failed", "unknown", "expired"]),
  profile_id: z.uuidv4(),
  language: cvContentLanguageSchema,
  result: translatedFields.nullable(),
  error_code: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  expires_at: z.iso.datetime({ offset: true }),
}).refine(receipt => receipt.language === linkedInTranslationTargetLanguage(receipt.source_language))
  .refine(receipt => (receipt.state === "ready") === (receipt.result !== null));

export type LinkedInTranslationReceipt = z.infer<typeof linkedinTranslationReceipt>;

export function linkedInTranslationMatchesSource(result: LinkedInTranslationFields, source: LinkedInTranslationFields) {
  return Boolean(result.headline) === Boolean(source.headline)
    && Boolean(result.about) === Boolean(source.about)
    && result.about_link?.url === source.about_link?.url;
}

export function linkedInTranslationReceiptMatches(receipt: LinkedInTranslationReceipt, input: LinkedInTranslationInput) {
  return receipt.request_key === input.request_key && receipt.profile_revision === input.profile_revision
    && receipt.content_revision === input.content_revision && receipt.source_language === input.source_language
    && receipt.base_draft_sha256 === input.base_draft_sha256 && sameCvSelection(receipt.selection, input.selection)
    && (!receipt.result || linkedInTranslationMatchesSource(receipt.result, input.source));
}
