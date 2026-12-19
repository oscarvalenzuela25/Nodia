import { linkedInVariantInputSchema } from "../../infrastructure/linkedinContentSchema";
import { linkedInTranslationMatchesSource, type LinkedInTranslationFields } from "../../infrastructure/linkedinTranslationSchema";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import type { LinkedInForm } from "./draft";

type Variant = LinkedInForm["variants"][CvContentLanguage];

function variantInput(variant: Variant) {
  return {
    headline: variant.headline,
    about: variant.about,
    ...(variant.linkEnabled ? { about_link: { label: variant.label, url: variant.url } } : {}),
  };
}

export function linkedInTranslationSource(variant: Variant): LinkedInTranslationFields | null {
  if (!variant.included) return null;
  const parsed = linkedInVariantInputSchema.safeParse(variantInput(variant));
  if (!parsed.success) return null;
  const { headline, about, about_link } = parsed.data;
  if (!headline && !about && !about_link) return null;
  return {
    ...(headline ? { headline } : {}),
    ...(about ? { about } : {}),
    ...(about_link ? { about_link } : {}),
  };
}

export function linkedInTranslationHasDestinationText(variant: Variant) {
  return Boolean(variant.headline.trim() || variant.about.trim() || variant.label.trim() || variant.url.trim());
}

export function linkedInTranslationDraftSignature({ variants }: LinkedInForm) {
  return JSON.stringify([variants.es, variants.en].map(variant => [
    variant.included, variant.headline, variant.about, variant.linkEnabled, variant.label, variant.url, variant.reviewed,
  ]));
}

export async function linkedInTranslationDraftHash(signature: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function mergeLinkedInTranslation(
  target: Variant,
  source: LinkedInTranslationFields,
  result: LinkedInTranslationFields,
): Variant | null {
  if (!linkedInTranslationMatchesSource(result, source)) return null;
  const { headline, about, about_link } = result;
  const next = {
    ...target,
    included: true,
    reviewed: false,
    ...(headline !== undefined ? { headline } : {}),
    ...(about !== undefined ? { about } : {}),
    ...(about_link ? { linkEnabled: true, label: about_link.label, url: about_link.url } : {}),
  };
  return linkedInVariantInputSchema.safeParse(variantInput(next)).success ? next : null;
}
