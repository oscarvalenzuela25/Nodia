import { z } from "zod";
import { isSupportedCountry, type CountryCode } from "libphonenumber-js/max";
import { normalizedInternationalPhone, normalizedPhone } from "../../../utils/phoneNumbers";

const required = "nodiaCv:validation.required";
const maxLength = "nodiaCv:validation.length";
const invalidDate = "nodiaCv:validation.date";
const invalidDates = "nodiaCv:invalid_profile_dates";
const invalidUrl = "nodiaCv:validation.url";
const limitRows = "nodiaCv:validation.rows";
const limitLines = "nodiaCv:validation.lines";
export const profileRowLimit = 25;
export const profilesPageSize = 10;
export const cvContentLanguageSchema = z.enum(["es", "en"]);
export type CvContentLanguage = z.infer<typeof cvContentLanguageSchema>;

const lengthLimited = (schema: z.ZodString, max: number) =>
  schema.refine(value => Array.from(value).length <= max, maxLength);
const name = (max = 160) => lengthLimited(z.string().trim().min(1, required), max);
const optionalValue = <Value extends string>(schema: z.ZodType<Value, string>) => z.string().trim()
  .optional().transform(value => value || undefined).pipe(schema.optional());
const text = (max = 160) => optionalValue(lengthLimited(z.string(), max));
const month = optionalValue(z.string().regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/, invalidDate));
const year = optionalValue(z.string().regex(/^(?!0000)\d{4}$/, invalidDate));
const optionalEmail = optionalValue(z.email("nodiaCv:validation.email").max(254, maxLength));
const referencePhone = name(60).refine(value => {
  if (!value) return true;
  const digits = value.replace(/[^0-9]/g, "").length;
  return /^\+?[0-9(). -]+$/.test(value) && digits >= 6 && digits <= 20;
}, "nodiaCv:validation.phone");
const url = optionalValue(z.url({ protocol: /^https?$/, message: invalidUrl }).max(2048, maxLength)
  .refine(value => /^https?:\/\//i.test(value) && !/^https?:\/\/[^/?#]*@/i.test(value), invalidUrl));
const savedContact = z.object({
  location: text(), email: optionalEmail, phone: text(60), whatsapp_enabled: z.boolean().optional(),
  linkedin_url: url, github_url: url, include_github_url: z.boolean().optional(),
  portfolio_url: url, include_portfolio_url: z.boolean().optional(),
});
const contactDraft = savedContact.extend({
  phone_country: z.custom<CountryCode>(value => typeof value === "string" && isSupportedCountry(value)).optional(),
}).transform(({ phone_country, ...contact }, context): z.output<typeof savedContact> => {
  const draftPhone = contact.phone;
  const phone = draftPhone && phone_country
    ? normalizedPhone(phone_country, draftPhone)
    : draftPhone;
  const publicPhone = phone && contact.whatsapp_enabled ? normalizedInternationalPhone(phone) : undefined;
  if (contact.whatsapp_enabled && !publicPhone) {
    context.addIssue({ code: "custom", path: ["phone"], message: "nodiaCv:invalid_whatsapp_phone" });
  } else if (draftPhone && !phone) {
    context.addIssue({ code: "custom", path: ["phone"], message: "nodiaCv:invalid_contact_phone" });
  }
  return { ...contact, phone: publicPhone ?? phone, whatsapp_enabled: contact.whatsapp_enabled || undefined };
});
const experienceStatus = z.union([z.literal(""), z.enum(["current", "finished"])]).optional().transform(value => value || undefined);
const linesSchema = (length: number) => z.array(name(length)).max(30, limitLines);
const editLinesSchema = (length: number) => {
  const lines = linesSchema(length);
  return z.union([z.array(z.string()), z.string()])
    .transform(value => Array.isArray(value) ? value : value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)).pipe(lines);
};

const collection = <Row extends z.ZodType>(row: Row) => z.array(row).max(profileRowLimit, limitRows);

function datesInOrder(start: string | undefined, end: string | undefined) {
  return !start || !end || start <= end;
}

function profileLocaleSchema<Lines extends z.ZodType<string[]>, Id extends z.ZodType<string | undefined>, Contact extends z.ZodType>(
  makeLines: (length: number) => Lines, id: Id, contact: Contact,
) {
  const lines = makeLines(500);
  const skills = makeLines(100);
  const entry = { id };
  const experienceSchema = z.object({
    ...entry, company: name(), position: name(), location: text(),
    status: experienceStatus,
    start_month: month, end_month: month, highlights: lines, technologies: skills,
    include_technologies: z.boolean().optional(),
  }).superRefine((value, context) => {
    if (!datesInOrder(value.start_month, value.end_month) || (value.status === "current" && value.end_month)) {
      context.addIssue({ code: "custom", path: ["end_month"], message: invalidDates });
    }
  });
  const projectSchema = z.object({
    ...entry, name: name(), role: text(), status: text(120), validation_context: text(4000),
    start_month: month, end_month: month, contributions: lines, technologies: skills, url,
    include_technologies: z.boolean().optional(),
  }).refine(value => datesInOrder(value.start_month, value.end_month), { path: ["end_month"], message: invalidDates });
  const educationSchema = z.object({
    ...entry, title: name(200), institution: name(200), start_year: year, end_year: year, details: text(4000),
  }).refine(value => datesInOrder(value.start_year, value.end_year), { path: ["end_year"], message: invalidDates });
  return z.object({
    professional_title: text(), second_title: text(), summary: text(4000),
    main_stack: skills, include_main_stack: z.boolean().optional(),
    contact,
    experiences: collection(experienceSchema),
    projects: collection(projectSchema),
    skill_areas: collection(z.object({ ...entry, name: name(), skills })),
    education: collection(educationSchema),
    certifications: collection(z.object({ ...entry, name: name(200), issuer: text(200), year, credential_id: text(), verification_url: url })),
    languages: collection(z.object({ ...entry, language: name(100), level: text(120), usage: text(4000) })),
    additional_sections: collection(z.object({ ...entry, title: name(), lines })),
    work_references: collection(z.object({
      ...entry, full_name: name(), relationship: text(), phone: referencePhone,
      include_in_general_cv: z.boolean().default(false),
    })).optional().transform(rows => rows?.length ? rows : undefined),
  });
}

function profileSchema<Lines extends z.ZodType<string[]>, Id extends z.ZodType<string | undefined>, Contact extends z.ZodType>(
  makeLines: (length: number) => Lines,
  id: Id,
  contact: Contact,
) {
  const locale = profileLocaleSchema(makeLines, id, contact);
  const strictLocale = locale.strict();
  return z.object({
    profile_name: name(120), full_name: name(),
    ...locale.shape,
    content_language: cvContentLanguageSchema.optional(),
    translations: z.strictObject({
      es: strictLocale.optional(),
      en: strictLocale.optional(),
    }).optional(),
  }).refine(value => !value.translations?.[value.content_language ?? "es"], {
    path: ["root"], message: "nodiaCv:profile_repeated_language",
  });
}

const localeByteLimit = 96 * 1024;
const fitsLocale = (value: object) => new TextEncoder().encode(JSON.stringify(value)).byteLength <= localeByteLimit;

export const profileEditorSchema = profileSchema(editLinesSchema, z.uuidv4().optional(), contactDraft).refine(
  ({ translations, ...primary }) => fitsLocale(primary)
    && Object.values(translations ?? {}).every(locale => !locale || fitsLocale({
      profile_name: primary.profile_name, full_name: primary.full_name, ...locale,
    })),
  { path: ["root"], message: "nodiaCv:profile_too_large" },
);

const profileRecordData = profileSchema(linesSchema, z.uuidv4(), savedContact);
export const profileRecordSchema = z.intersection(profileRecordData, z.object({
  id: z.uuidv4(), revision: z.int().positive(), schema_version: z.literal(1),
  created_at: z.string(), updated_at: z.string(),
  translated_include_main_stack: z.boolean().optional(),
})).transform(({ translated_include_main_stack, ...profile }) => {
  const language = profile.content_language === "en" ? "es" : "en";
  const translation = profile.translations?.[language];
  if (translated_include_main_stack === undefined || !translation) return profile;

  return { ...profile, translations: {
    ...profile.translations, [language]: { ...translation, include_main_stack: translated_include_main_stack },
  } };
});

export const profileSummarySchema = z.object({
  id: z.uuidv4(), revision: z.int().positive(), profile_name: name(120), full_name: name(),
  professional_title: text(), updated_at: z.string().optional(),
});

export const profilePageSchema = z.object({
  items: z.array(profileSummarySchema), total: z.int().nonnegative(), page: z.int().positive(), page_size: z.int().positive(),
});

export type ProfileForm = z.input<typeof profileEditorSchema>;
export type ProfileInput = z.output<typeof profileEditorSchema>;
export type ProfileRecord = z.output<typeof profileRecordSchema>;
export type ProfileSummary = z.output<typeof profileSummarySchema>;

type LocaleOf<Profile extends { translations?: { es?: unknown } }> = NonNullable<NonNullable<Profile["translations"]>["es"]>;
export type ProfileLocaleForm = LocaleOf<ProfileForm>;
export type ProfileLocaleInput = LocaleOf<ProfileInput>;
export type ProfileLocaleRecord = LocaleOf<ProfileRecord>;

export const emptyProfile: ProfileForm = {
  profile_name: "", full_name: "", main_stack: [], contact: {},
  experiences: [], projects: [], skill_areas: [], education: [], certifications: [], languages: [], additional_sections: [], work_references: [],
};

const withoutIds = <T extends { id?: string }>(rows: T[]) => rows.map(row => {
  const copy = { ...row };
  delete copy.id;
  return copy;
});

export function withoutProfileLocaleIds(locale: ProfileLocaleForm): ProfileLocaleForm {
  return {
    ...locale,
    experiences: withoutIds(locale.experiences), projects: withoutIds(locale.projects),
    skill_areas: withoutIds(locale.skill_areas), education: withoutIds(locale.education),
    certifications: withoutIds(locale.certifications), languages: withoutIds(locale.languages),
    additional_sections: withoutIds(locale.additional_sections),
    work_references: locale.work_references && withoutIds(locale.work_references),
  };
}

export function profileEditorValues(record: ProfileRecord, copyName?: string): ProfileForm {
  const profile = profileRecordData.parse(record);
  if (copyName === undefined) return profile;
  const { translations, ...primary } = profile;
  return {
    ...primary, ...withoutProfileLocaleIds(primary), profile_name: copyName,
    ...(translations ? { translations: {
      ...(translations.es ? { es: withoutProfileLocaleIds(translations.es) } : {}),
      ...(translations.en ? { en: withoutProfileLocaleIds(translations.en) } : {}),
    } } : {}),
  };
}
