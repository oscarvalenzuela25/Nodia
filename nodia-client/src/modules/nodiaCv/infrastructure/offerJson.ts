import { z } from "zod";
import { cvOfferMaxBytes, cvOfferSchema, type CvOffer } from "./generationSchema";

export const cvOfferJsonMaxBytes = 4 * cvOfferMaxBytes;
export const cvOfferJsonFormat = JSON.stringify({
  title: "",
  company: "",
  technologies: [],
  english_level: "",
  salary: "",
}, null, 2);

const wellFormed = (value: string) => !value.includes("\0") && !/[\uD800-\uDFFF]/u.test(value);

const schema = z.object({
  title: cvOfferSchema.shape.vacancy_title.min(1).refine(wellFormed),
  company: cvOfferSchema.shape.vacancy_company.min(1).refine(wellFormed),
  technologies: z.array(z.string().trim().min(1).refine(wellFormed)).min(1),
  english_level: z.string().trim().nullish(),
  salary: z.union([z.string().trim(), z.number()]).nullish(),
});

const fields = ["title", "company", "technologies", "english_level", "salary"] as const;
type OfferJsonError = (typeof fields)[number] | "invalid_json" | "invalid_object" | "too_large";
type OfferJsonResult =
  | { success: true; offer: Omit<CvOffer, "language">; englishLevel: string | null; salary: string | number | null }
  | { success: false; error: OfferJsonError };

export function parseCvOfferJson(raw: string): OfferJsonResult {
  if (raw.length > cvOfferJsonMaxBytes || new TextEncoder().encode(raw).byteLength > cvOfferJsonMaxBytes) {
    return { success: false, error: "too_large" };
  }

  let value: unknown;
  try {
    value = JSON.parse(raw.trim());
  } catch {
    return { success: false, error: "invalid_json" };
  }
  if (value === null || Array.isArray(value) || typeof value !== "object") {
    return { success: false, error: "invalid_object" };
  }

  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const invalidField = parsed.error.issues[0]?.path[0];
    return { success: false, error: fields.find((field) => field === invalidField) ?? "invalid_object" };
  }

  const { title, company, technologies, english_level, salary } = parsed.data;
  const offerText = cvOfferSchema.shape.offer_text.safeParse(JSON.stringify({ title, company, technologies }));
  if (!offerText.success) return { success: false, error: "too_large" };

  return {
    success: true,
    offer: { vacancy_title: title, vacancy_company: company, offer_text: offerText.data },
    englishLevel: english_level || null,
    salary: salary === "" ? null : (salary ?? null),
  };
}
