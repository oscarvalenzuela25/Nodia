import { z } from "zod";

const languages = ["es", "en"] as const;
const languageSchema = z.enum(languages);
const revisionSchema = z.int().min(0).max(2_147_483_647);
const profileRevisionSchema = revisionSchema.min(1);

export const linkedinHeadlineLimit = 220;
export const linkedinAboutLimit = 2600;
export const linkedinLinkLabelLimit = 80;
export const linkedinLinkUrlLimit = 2048;

function length(value: string) {
  return Array.from(value).length;
}

function permittedText(value: string) {
  return !/[\p{Cc}\p{Cs}]/u.test(value.replace(/[\n\r\t]/g, ""));
}

const normalizedText = z.string().refine(permittedText).transform(value => value.replace(/\r\n?/g, "\n").trim());
const singleLine = (limit: number) => normalizedText.refine(value => !/[\n\u2028\u2029]/u.test(value) && length(value) <= limit);

function absoluteWebUrl(value: string) {
  if (!/^https?:\/\/[^/\\?#]/i.test(value) || /[\p{Cc}\p{Cs}\s\\]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const linkedInLinkSchema = z.strictObject({
  label: singleLine(linkedinLinkLabelLimit).refine(Boolean),
  url: z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value)).transform(value => value.trim())
    .refine(value => length(value) <= linkedinLinkUrlLimit && absoluteWebUrl(value)),
});

export type LinkedInLink = z.infer<typeof linkedInLinkSchema>;

export function linkedinAboutText(about: string, link?: LinkedInLink) {
  const body = about.replace(/\r\n?/g, "\n").trim();
  if (!link) return body;
  const footer = `${link.label.trim()}: ${link.url.trim()}`;
  return body ? `${body}\n\n${footer}` : footer;
}

const variantShape = {
  headline: singleLine(linkedinHeadlineLimit),
  about: normalizedText,
  about_link: linkedInLinkSchema.optional(),
};

const aboutFits = ({ about, about_link }: { about: string; about_link?: LinkedInLink }) =>
  length(linkedinAboutText(about, about_link)) <= linkedinAboutLimit;

export const linkedInVariantInputSchema = z.strictObject(variantShape).refine(aboutFits, { path: ["about"] });
export type LinkedInVariantInput = z.infer<typeof linkedInVariantInputSchema>;

const linkedInVariantSchema = z.strictObject({
  ...variantShape,
  reviewed_profile_revision: profileRevisionSchema.nullable(),
}).refine(aboutFits, { path: ["about"] });

export const linkedInVariantsSchema = z.strictObject({
  es: linkedInVariantSchema.optional(),
  en: linkedInVariantSchema.optional(),
});
export type LinkedInVariants = z.infer<typeof linkedInVariantsSchema>;

export const linkedInContentSchema = z.strictObject({
  profile_id: z.uuidv4(),
  revision: revisionSchema,
  profile_revision: profileRevisionSchema,
  primary_language: languageSchema,
  variants: linkedInVariantsSchema,
}).refine(record => languages.some(language => Boolean(record.variants[language])) === (record.revision !== 0))
  .refine(record => languages.every(language => (record.variants[language]?.reviewed_profile_revision ?? 0) <= record.profile_revision));

export type LinkedInContent = z.infer<typeof linkedInContentSchema>;

const inputVariantsSchema = z.strictObject({
  es: linkedInVariantInputSchema.optional(),
  en: linkedInVariantInputSchema.optional(),
}).refine(value => Boolean(value.es || value.en));

export const linkedInContentWriteSchema = z.strictObject({
  expected_revision: revisionSchema,
  expected_profile_revision: profileRevisionSchema,
  variants: inputVariantsSchema,
  reviewed_languages: z.array(languageSchema).max(languages.length),
}).refine(value => new Set(value.reviewed_languages).size === value.reviewed_languages.length
  && value.reviewed_languages.every(language => Boolean(value.variants[language])), { path: ["reviewed_languages"] });

export type LinkedInContentWrite = z.infer<typeof linkedInContentWriteSchema>;

function linkedinFirstContent(variant: LinkedInVariantInput): boolean {
  return Boolean(variant.headline || variant.about || variant.about_link);
}

export function linkedinSavedVariants(command: LinkedInContentWrite, previous: LinkedInVariants): LinkedInVariants {
  const variants: LinkedInVariants = {};
  for (const language of languages) {
    const variant = command.variants[language];
    if (!variant) continue;
    const prior = previous[language]?.reviewed_profile_revision ?? null;
    const reviewed = command.reviewed_languages.includes(language) || (prior === null && linkedinFirstContent(variant));
    variants[language] = { ...variant, reviewed_profile_revision: reviewed ? command.expected_profile_revision : prior };
  }
  return variants;
}

function linkedinSameVariant(left?: LinkedInVariantInput, right?: LinkedInVariantInput): boolean {
  return left?.headline === right?.headline && left?.about === right?.about
    && left?.about_link?.label === right?.about_link?.label && left?.about_link?.url === right?.about_link?.url;
}

export function linkedinSameVariants(left: LinkedInVariants, right: LinkedInVariants): boolean {
  return languages.every(language => linkedinSameVariant(left[language], right[language])
    && left[language]?.reviewed_profile_revision === right[language]?.reviewed_profile_revision);
}

export function linkedinWriteMatches(record: LinkedInContent, command: LinkedInContentWrite): boolean {
  return record.revision >= command.expected_revision && record.profile_revision === command.expected_profile_revision
    && languages.every(language => linkedinSameVariant(record.variants[language], command.variants[language]))
    && command.reviewed_languages.every(language => record.variants[language]?.reviewed_profile_revision === record.profile_revision);
}
