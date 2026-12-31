import { describe, expect, it } from "vitest";
import { cvOfferMaxBytes } from "../../../../modules/nodiaCv/infrastructure/generationSchema";
import { cvOfferJsonFormat, cvOfferJsonMaxBytes, parseCvOfferJson } from "../../../../modules/nodiaCv/infrastructure/offerJson";

const job = { title: "Platform developer", company: "Example Co", technologies: ["TypeScript", "PostgreSQL"] };

describe("CV offer JSON", () => {
  it("formats the offer independently of source spacing, key order and informational values", () => {
    const result = parseCvOfferJson(JSON.stringify({
      salary: 0,
      technologies: ["TypeScript", " PostgreSQL "],
      english_level: " B2 ",
      company: " Example Co ",
      title: " Platform developer ",
      extra_context: "Excluded from generation",
    }, null, 2));

    expect(result).toEqual({
      success: true,
      offer: { vacancy_title: job.title, vacancy_company: job.company, offer_text: JSON.stringify(job) },
      englishLevel: "B2",
      salary: 0,
    });
    expect(parseCvOfferJson("\uFEFF" + JSON.stringify(job))).toEqual({
      ...result, englishLevel: null, salary: null,
    });
    expect(parseCvOfferJson(JSON.stringify({ ...job, english_level: null, salary: null })))
      .toEqual(parseCvOfferJson(JSON.stringify(job)));
  });

  it.each([
    { input: "{", error: "invalid_json" },
    { input: "[]", error: "invalid_object" },
    { input: cvOfferJsonFormat, error: "title" },
    { input: JSON.stringify({ ...job, title: "T".repeat(161) }), error: "title" },
    { input: JSON.stringify({ ...job, title: "Dev\0Ops" }), error: "title" },
    { input: JSON.stringify({ ...job, company: " " }), error: "company" },
    { input: JSON.stringify({ ...job, company: "Company\uD800" }), error: "company" },
    { input: JSON.stringify({ ...job, technologies: [" "] }), error: "technologies" },
    { input: JSON.stringify({ ...job, technologies: ["Dev\uDC00Ops"] }), error: "technologies" },
    { input: JSON.stringify({ ...job, technologies: [] }), error: "technologies" },
    { input: JSON.stringify({ ...job, technologies: "TypeScript" }), error: "technologies" },
    { input: JSON.stringify({ ...job, english_level: 2 }), error: "english_level" },
    { input: JSON.stringify({ ...job, salary: { amount: 42 } }), error: "salary" },
  ])("rejects incorrect $error", ({ input, error }) => {
    expect(parseCvOfferJson(input)).toEqual({ success: false, error });
  });

  it("preserves valid Unicode outside the basic multilingual plane", () => {
    const title = "Developer 🧑‍💻";
    expect(parseCvOfferJson(JSON.stringify({ ...job, title }))).toMatchObject({
      success: true,
      offer: { vacancy_title: title },
    });
  });

  it("limits both the source and the offer sent to Server in UTF-8 bytes", () => {
    const raw = JSON.stringify({ ...job, ignored: "é".repeat(cvOfferJsonMaxBytes / 2) });
    const normalized = JSON.stringify({ ...job, technologies: ["é".repeat(cvOfferMaxBytes / 2)] });
    expect(parseCvOfferJson(raw)).toEqual({ success: false, error: "too_large" });
    expect(parseCvOfferJson(normalized)).toEqual({ success: false, error: "too_large" });
  });
});
