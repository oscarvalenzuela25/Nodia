import { expect, it } from "vitest";
import {
  demoCvMarkdown, demoCvMarkdownDocument, normalizeDemoCvMarkdown,
} from "../../../../modules/nodiaCv/infrastructure/demoCvMarkdown";
import type { CvPdfDocument } from "../../../../modules/nodiaCv/infrastructure/demoCvPdfDocument";

it("round-trips heading, subtitle, contact and list text while applying the selected template", () => {
  const saved: CvPdfDocument = {
    language: "es", missing_contact: false, blocks: [
      { kind: "title", text: "Camila de Prueba" },
      { kind: "subtitle", text: "Ingeniería de plataforma" },
      { kind: "contact", text: "qa@example.test" },
      { kind: "section", text: "Experiencia profesional" },
      { kind: "body", text: "- Texto literal" },
      { kind: "body", text: "1. Texto literal" },
      { kind: "body", text: "Trabajo confirmado", bullet: true },
    ],
  };
  const markdown = demoCvMarkdown(saved);
  const edited = demoCvMarkdownDocument(markdown, "es", "professional");
  expect(edited.blocks.map(({ kind, text }) => ({ kind, text }))).toEqual(
    saved.blocks.map(({ kind, text }) => ({ kind, text: kind === "section" ? text.toUpperCase() : text })),
  );
  expect(edited.blocks.map(block => Boolean(block.bullet))).toEqual([false, false, false, false, false, false, true]);
  expect(edited.missing_contact).toBe(false);
  expect(demoCvMarkdownDocument(markdown.replace("qa@example.test", ""), "es", "classic").missing_contact).toBe(true);
});

it("omits unsafe or credentialed link destinations and rejects invalid Markdown", () => {
  const doc = demoCvMarkdownDocument(
    "# Synthetic CV\n\n[Portfolio](https://example.test/work)\n\n[Private](https://name:secret@example.test)\n\n[Ignored](javascript:alert%281%29)",
    "en", "classic",
  );
  expect(doc.blocks.map(block => block.url)).toEqual([undefined, "https://example.test/work", undefined, undefined]);
  expect(() => normalizeDemoCvMarkdown("Text\u202E")).toThrow("invalid_cv_markdown");
  expect(() => normalizeDemoCvMarkdown("ñ".repeat(36_001))).toThrow("invalid_cv_markdown");
  expect(() => demoCvMarkdownDocument("<script>omitted</script>", "en", "classic")).toThrow("invalid_cv_markdown");
});
