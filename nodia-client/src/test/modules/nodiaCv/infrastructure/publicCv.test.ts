import { describe, expect, it } from "vitest";
import {
  defaultPublicCvLanguage, publicCvFilename, publicCvHref, publicCvPresentation, publicCvSchema, publicCvText,
  type PublicCvBlock,
} from "../../../../modules/nodiaCv/infrastructure/publicCv";

describe("public CV presentation", () => {
  it("accepts a short CV whose exported Markdown contains many long verification links", () => {
    const links = Array.from({ length: 25 }, (_, index) => ({
      kind: "body" as const,
      text: `Certification ${index + 1}`,
      url: "https://example.com/verify/" + "a".repeat(1960) + index,
    }));
    const blocks = [{ kind: "title", text: "Synthetic Candidate" }, ...links];
    const markdown = "# Synthetic Candidate\n\n" +
      links.map(({ text, url }) => `[${text}](${url})`).join("\n\n");
    expect(markdown.length).toBeGreaterThan(48_000);

    const payload = {
      language: "en",
      available_languages: ["en"],
      template: "classic",
      document: { language: "en", blocks, missing_contact: true },
      markdown,
    };
    expect(publicCvSchema.parse(payload).markdown).toBe(markdown);
    expect(publicCvSchema.safeParse({ ...payload, markdown: [] }).success).toBe(false);
  });

  it("preserves the published order, entry boundaries, and text shown to readers", () => {
    const blocks: PublicCvBlock[] = [
      { kind: "title", text: "Mateo Salazar" },
      { kind: "subtitle", text: "Software Engineer" },
      { kind: "contact", text: "Santiago, Chile" },
      { kind: "section", text: "Experience" },
      { kind: "group", text: "Senior Engineer", startsEntry: true },
      { kind: "body", text: "2022–Present", trailingDate: true },
      { kind: "body", text: "Built tooling", bullet: true },
      { kind: "group", text: "Engineer", startsEntry: true },
      { kind: "body", text: "Built integrations", bullet: true },
    ];

    expect(publicCvPresentation(blocks)).toEqual({
      title: "Mateo Salazar",
      subtitle: [blocks[1]],
      contact: [blocks[2]],
      sections: [{ heading: "Experience", entries: [blocks.slice(4, 7), blocks.slice(7)] }],
    });
    expect(publicCvText(blocks)).toContain("Experience\nSenior Engineer\n2022–Present\n• Built tooling");
  });

  it("preserves Markdown document body when the saved edition has no sections", () => {
    expect(publicCvPresentation([
      { kind: "title", text: "Mateo Salazar" },
      { kind: "body", text: "Distributed web applications" },
    ]).sections).toEqual([{
      heading: undefined,
      entries: [[{ kind: "body", text: "Distributed web applications" }]],
    }]);
  });

  it("allows public web links and rejects executable, internal, and credential-bearing targets", () => {
    expect(publicCvHref("https://example.com/article?lang=en")).toBe("https://example.com/article?lang=en");
    for (const value of ["javascript:alert(1)", "//example.com", "https://owner:secret@example.com", "/auth", "https://"]) {
      expect(publicCvHref(value)).toBeUndefined();
    }
    expect(publicCvText([{ kind: "body", text: "Link", url: "javascript:alert(1)" }])).toBe("Link\n");
  });

  it("accepts the two locale hints and names downloads by content, locale, and PDF template", () => {
    expect(defaultPublicCvLanguage("en")).toBe("en");
    expect(defaultPublicCvLanguage("es")).toBe("es");
    expect(defaultPublicCvLanguage("es-CL")).toBeUndefined();
    expect(publicCvFilename("Álvaro / Ortiz", "en", "classic", "pdf")).toBe("cv-Álvaro-Ortiz-en-classic.pdf");
    expect(publicCvFilename("Álvaro Ortiz", "es", "editorial", "md")).toBe("cv-Álvaro-Ortiz-es.md");
  });
});
