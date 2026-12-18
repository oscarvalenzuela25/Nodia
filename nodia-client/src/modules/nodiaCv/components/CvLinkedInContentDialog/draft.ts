import { z } from "zod";
import {
  linkedInVariantInputSchema,
  type LinkedInContent,
  type LinkedInContentWrite,
} from "../../infrastructure/linkedinContentSchema";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";

export const linkedInLanguages = ["es", "en"] as const;

const variantForm = z.object({
  included: z.boolean(),
  reviewed: z.boolean(),
  headline: z.string(),
  about: z.string(),
  linkEnabled: z.boolean(),
  label: z.string(),
  url: z.string(),
});

type VariantForm = z.infer<typeof variantForm>;

function contentInput(variant: VariantForm) {
  return {
    headline: variant.headline,
    about: variant.about,
    ...(variant.linkEnabled ? { about_link: { label: variant.label, url: variant.url } } : {}),
  };
}

export const linkedInFormSchema = z.object({
  variants: z.object({ es: variantForm, en: variantForm }),
}).superRefine(({ variants }, context) => {
  for (const language of linkedInLanguages) {
    const variant = variants[language];
    if (!variant.included) continue;
    const result = linkedInVariantInputSchema.safeParse(contentInput(variant));
    if (result.success) continue;
    for (const issue of result.error.issues) {
      const field = issue.path[0] === "about_link" ? issue.path[1] : issue.path[0];
      const message = field === "headline" ? "linkedin.validation_headline"
        : field === "about" ? "linkedin.validation_about"
          : field === "label" ? "linkedin.validation_label" : "linkedin.validation_url";
      context.addIssue({ code: "custom", path: ["variants", language, field ?? "about"], message });
    }
  }
});

export type LinkedInForm = z.infer<typeof linkedInFormSchema>;

export function linkedInFormValues(record: LinkedInContent): LinkedInForm {
  const startWithPrimary = linkedInLanguages.every(language => !record.variants[language]);
  const variantFor = (language: CvContentLanguage): VariantForm => {
    const stored = record.variants[language];
    return {
      included: Boolean(stored) || (startWithPrimary && record.primary_language === language),
      headline: stored?.headline ?? "",
      about: stored?.about ?? "",
      linkEnabled: Boolean(stored?.about_link),
      label: stored?.about_link?.label ?? "",
      url: stored?.about_link?.url ?? "",
      reviewed: false,
    };
  };
  return { variants: { es: variantFor("es"), en: variantFor("en") } };
}

export function linkedInFormSignature({ variants }: LinkedInForm) {
  return JSON.stringify(linkedInLanguages.filter(language => variants[language].included).map(language => [
    language, contentInput(variants[language]), variants[language].reviewed,
  ]));
}

export function linkedInWriteCommand({ variants }: LinkedInForm, record: LinkedInContent): LinkedInContentWrite {
  const command: LinkedInContentWrite = {
    expected_revision: record.revision,
    expected_profile_revision: record.profile_revision,
    variants: {},
    reviewed_languages: [],
  };
  for (const language of linkedInLanguages) {
    if (!variants[language].included) continue;
    command.variants[language] = linkedInVariantInputSchema.parse(contentInput(variants[language]));
    if (variants[language].reviewed) command.reviewed_languages.push(language);
  }
  return command;
}
