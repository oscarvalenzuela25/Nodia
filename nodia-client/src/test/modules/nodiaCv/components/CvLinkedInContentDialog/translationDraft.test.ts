import { expect, it } from "vitest";
import {
  linkedInTranslationDraftSignature, linkedInTranslationHasDestinationText, linkedInTranslationSource, mergeLinkedInTranslation,
} from "../../../../../modules/nodiaCv/components/CvLinkedInContentDialog/translationDraft";
import type { LinkedInForm } from "../../../../../modules/nodiaCv/components/CvLinkedInContentDialog/draft";

const empty = {
  included: true, reviewed: false, headline: "", about: "", linkEnabled: false, label: "", url: "",
};

it("captures only valid fields of the active source, including unsaved changes", () => {
  const variant = { ...empty, headline: "  Desarrolladora  ", about: "\n", url: "https://example.test/hidden" };
  expect(linkedInTranslationSource(variant)).toEqual({ headline: "Desarrolladora" });
  expect(linkedInTranslationSource({ ...variant, headline: "" })).toBeNull();
  expect(linkedInTranslationSource({ ...variant, included: false })).toBeNull();
  expect(linkedInTranslationSource({ ...variant, linkEnabled: true })).toBeNull();
});

it("creates the destination, preserves untouched fields, and rejects unexpected fields or URLs", () => {
  const target = { ...empty, included: false, about: "Existing destination overview" };
  const source = { headline: "Desarrolladora" };
  expect(mergeLinkedInTranslation(target, source, { headline: "Developer" })).toEqual({
    ...target, included: true, headline: "Developer",
  });
  expect(linkedInTranslationHasDestinationText(target)).toBe(true);
  expect(mergeLinkedInTranslation(target, source, { about: "Unexpected field" })).toBeNull();
  expect(mergeLinkedInTranslation(target, {
    about_link: { label: "Portafolio", url: "https://example.test/resume" },
  }, { about_link: { label: "Portfolio", url: "https://example.test/other" } })).toBeNull();
});

it("rejects a result that exceeds the destination limit combined with a retained link", () => {
  const target = { ...empty, linkEnabled: true, label: "Portfolio", url: "https://example.test/resume" };
  expect(mergeLinkedInTranslation(target, { about: "Resumen" }, { about: "a".repeat(2600) })).toBeNull();
});

it("includes both drafts and pending edits to hidden fields in the signature", () => {
  const draft: LinkedInForm = { variants: { es: { ...empty, headline: "Desarrolladora" }, en: { ...empty, included: false } } };
  const before = linkedInTranslationDraftSignature(draft);
  draft.variants.en.label = "Hidden draft";
  expect(linkedInTranslationDraftSignature(draft)).not.toBe(before);
  const hidden = linkedInTranslationDraftSignature(draft);
  draft.variants.es.headline = "Desarrolladora TypeScript";
  expect(linkedInTranslationDraftSignature(draft)).not.toBe(hidden);
});
