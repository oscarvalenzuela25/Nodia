import type { LinkedInContent, LinkedInLink } from "../../infrastructure/linkedinContentSchema";
import type { LinkedInGenerationTarget, LinkedInTargetSnapshot } from "../../infrastructure/linkedinGenerationSchema";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import { linkedInFormValues, linkedInLanguages, type LinkedInForm } from "./draft";

type Variant = LinkedInForm["variants"][CvContentLanguage];

const linkOf = (variant: Variant): LinkedInLink | null => variant.linkEnabled
  ? { label: variant.label, url: variant.url } : null;

export function linkedInDraftTarget(variant: Variant, target: LinkedInGenerationTarget): LinkedInTargetSnapshot {
  return { value: variant[target], link: target === "about" ? linkOf(variant) : null };
}

export function linkedInSavedTarget(record: LinkedInContent, locale: CvContentLanguage, target: LinkedInGenerationTarget) {
  const variant = record.variants[locale];
  return {
    value: variant?.[target] ?? "",
    link: target === "about" ? variant?.about_link ?? null : null,
  };
}

function mergeValue<T>(base: T, draft: T, saved: T, equal = Object.is): [value: T, conflict: boolean] {
  if (equal(draft, base)) return [saved, false];
  return [draft, !equal(saved, base) && !equal(saved, draft)];
}

const equalLink = (a: LinkedInLink | null, b: LinkedInLink | null) => a?.label === b?.label && a?.url === b?.url;

export function mergeLinkedInGenerationDraft(draft: LinkedInForm, base: LinkedInContent, fresh: LinkedInContent) {
  if (base.revision === fresh.revision) return draft;
  const bases = linkedInFormValues(base).variants;
  const saved = linkedInFormValues(fresh).variants;
  const result = { variants: { ...draft.variants } };
  for (const locale of linkedInLanguages) {
    const previous = bases[locale];
    const local = draft.variants[locale];
    const remote = saved[locale];
    const [included, localeConflict] = mergeValue(previous.included, local.included, remote.included);
    const [headline, headlineConflict] = mergeValue(previous.headline, local.headline, remote.headline);
    const [about, aboutConflict] = mergeValue(previous.about, local.about, remote.about);
    const [link, linkConflict] = mergeValue(linkOf(previous), linkOf(local), linkOf(remote), equalLink);
    // Keep the V1 conflict path when both writers disagree about the same field or remove a changed language.
    if (localeConflict || headlineConflict || aboutConflict || linkConflict
      || (!included && previous.included && (local.included
        ? local.headline !== previous.headline || local.about !== previous.about || !equalLink(linkOf(local), linkOf(previous)) || local.reviewed
        : remote.headline !== previous.headline || remote.about !== previous.about || !equalLink(linkOf(remote), linkOf(previous))))) return null;
    result.variants[locale] = {
      ...local, included, headline, about, linkEnabled: Boolean(link),
      ...(link ? { label: link.label, url: link.url } : {}),
    };
  }
  return result;
}
