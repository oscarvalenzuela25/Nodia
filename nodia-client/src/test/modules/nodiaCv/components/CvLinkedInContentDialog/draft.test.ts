import { describe, expect, it } from "vitest";
import {
  linkedInFormSchema, linkedInFormSignature, linkedInFormValues, linkedInWriteCommand,
} from "../../../../../modules/nodiaCv/components/CvLinkedInContentDialog/draft";
import type { LinkedInContent } from "../../../../../modules/nodiaCv/infrastructure/linkedinContentSchema";

const record: LinkedInContent = {
  profile_id: "3e5c1924-7df7-4db6-b395-b1ea6c6d34ed",
  revision: 2,
  profile_revision: 4,
  primary_language: "es",
  variants: {
    es: { headline: "Desarrolladora", about: "Resumen", reviewed_profile_revision: 3 },
  },
};

describe("LinkedIn draft", () => {
  it("starts with the profile language only when nothing was saved", () => {
    const empty = linkedInFormValues({ ...record, primary_language: "en", revision: 0, variants: {} });
    expect(empty.variants.en.included).toBe(true);
    expect(empty.variants.es.included).toBe(false);
    const saved = linkedInFormValues({ ...record, primary_language: "en" });
    expect(saved.variants.es.included).toBe(true);
    expect(saved.variants.en.included).toBe(false);
  });

  it("ignores removed languages and retains their text until the editor resets", () => {
    const draft = linkedInFormValues(record);
    const original = linkedInFormSignature(draft);
    Object.assign(draft.variants.en, { headline: "Developer", included: true });
    expect(linkedInFormSignature(draft)).not.toBe(original);
    draft.variants.en.included = false;
    expect(linkedInFormSignature(draft)).toBe(original);
    expect(linkedInWriteCommand(draft, record).variants.en).toBeUndefined();
    draft.variants.en.included = true;
    expect(linkedInWriteCommand(draft, record).variants.en?.headline).toBe("Developer");
    expect(linkedInFormValues(record).variants.en.headline).toBe("");
  });

  it("validates included variants and sends an optional link and review explicitly", () => {
    const draft = linkedInFormValues(record);
    Object.assign(draft.variants.es, { linkEnabled: true, label: "  Portafolio  ", url: "javascript:alert(1)", reviewed: true });
    const rejected = linkedInFormSchema.safeParse(draft);
    expect(rejected.success).toBe(false);
    if (!rejected.success) expect(rejected.error.issues[0].path).toEqual(["variants", "es", "url"]);
    draft.variants.es.url = "  https://example.test/cv  ";
    expect(linkedInWriteCommand(draft, record)).toEqual({
      expected_revision: 2,
      expected_profile_revision: 4,
      variants: { es: { headline: "Desarrolladora", about: "Resumen", about_link: { label: "Portafolio", url: "https://example.test/cv" } } },
      reviewed_languages: ["es"],
    });
    draft.variants.es.linkEnabled = false;
    expect(linkedInWriteCommand(draft, record).variants.es?.about_link).toBeUndefined();
  });
});
