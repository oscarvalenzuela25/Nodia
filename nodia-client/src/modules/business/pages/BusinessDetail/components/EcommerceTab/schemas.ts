import { z } from "zod";
import { appearance } from "./contentSchemas";

export const maxFaqItems = 50;
export const maxCategorySearch = 120;

const message = (key: string) => "business:ecommerce." + key;
const text = (max: number) => z.string().max(max, message("text_too_long"));
const requiredText = (max: number) => z.string().trim().min(1, message("required_field")).max(max, message("text_too_long"));
const basicFields = { title: text(120), text: text(4000) };
const optionalFields = { enabled: z.boolean(), ...basicFields };

export const draftSections = z.strictObject({
  home: z.strictObject(basicFields),
  products: z.strictObject(basicFields),
  about: z.strictObject(optionalFields),
  contact: z.strictObject({
    ...optionalFields,
    email: text(254).refine(value => !value.trim() || z.email().safeParse(value.trim()).success, message("invalid_email")),
    phone: text(40).refine(value => !value.trim() || /^\+?[0-9 ()-]+$/.test(value.trim()) && /^[0-9]{5,15}$/.test(value.replace(/\D/g, "")), message("invalid_phone")),
    address: text(250),
    hours: text(250),
  }),
  faq: z.strictObject({
    enabled: z.boolean(),
    title: text(120),
    items: z.array(z.strictObject({
      id: z.uuid(),
      question: text(200),
      answer: text(2000),
    })).max(maxFaqItems, message("faq_limit")),
  }),
});

export const draftForm = draftSections.extend({ appearance });

const knownLocale = (value: string) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(Intl.getCanonicalLocales(value)).length === 1;
  } catch {
    return false;
  }
};

const knownTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return !/^[+-]/.test(value);
  } catch {
    return false;
  }
};

export const configurationFields = z.object({
  displayName: requiredText(120),
  defaultLocale: requiredText(16).refine(knownLocale, message("invalid_locale")),
  baseCurrency: requiredText(3).toUpperCase()
    .refine(value => Intl.supportedValuesOf("currency").includes(value), message("invalid_currency")),
  timeZone: requiredText(64).refine(knownTimeZone, message("invalid_time_zone")),
});

export const categoryFields = z.object({
  name: requiredText(120),
  slug: requiredText(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, message("invalid_slug")),
});

export const categoryReason = text(250).trim();

const positiveVersion = z.string().regex(/^[1-9]\d{0,18}$/);
export const storeReference = z.object({ active: z.boolean(), version: positiveVersion });
export const storeSummary = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  displayName: z.string().min(1).max(120),
});

export const draft = z.object({
  businessId: z.uuid(),
  storeId: z.uuid(),
  version: positiveVersion,
  templateKey: z.literal("standard"),
  templateVersion: z.literal(1),
  sections: draftSections,
  appearance: appearance.optional(),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const category = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  storeId: z.uuid(),
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(120),
  isActive: z.boolean(),
  version: positiveVersion,
  hasAssignments: z.boolean(),
});
