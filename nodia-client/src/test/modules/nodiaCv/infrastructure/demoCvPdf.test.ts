import { webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DemoCvPdfError, generateDemoCvPdf } from "../../../../modules/nodiaCv/infrastructure/demoCvPdf";
import { composeDemoCvPdf } from "../../../../modules/nodiaCv/infrastructure/demoCvPdfDocument";
import { emptyProfile, profileRecordSchema } from "../../../../modules/nodiaCv/infrastructure/profileSchema";

vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => ({
  default: import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.min.mjs"),
}));

const id = "00000000-0000-4000-8000-000000000099";
const stamp = "2026-12-08T00:00:00.000Z";
const profile = profileRecordSchema.parse({
  ...emptyProfile,
  profile_name: "Perfil local",
  full_name: "Isabel Muñoz",
  professional_title: "Ingeniería de datos",
  second_title: "Diseño de software",
  summary: "Análisis y desarrollo con información de prueba.",
  main_stack: ["React", "TypeScript"],
  contact: { email: "isabel@example.invalid", linkedin_url: "https://example.invalid/perfil" },
  experiences: [{
    id,
    company: "Compañía de prueba",
    position: "Ingeniería de datos",
    start_month: "2020-02",
    status: "current",
    highlights: ["Migré fuentes de información."],
    technologies: ["PostgreSQL"],
  }],
  projects: [{ id, name: "Proyecto de muestra", contributions: ["Diseño de consultas"], technologies: [], url: "https://example.invalid/proyecto" }],
  education: [{ id, title: "Ingeniería", institution: "Universidad de prueba", start_year: "2012", end_year: "2018" }],
  certifications: [{ id, name: "Curso de prueba", verification_url: "https://example.invalid/certificado" }],
  languages: [{ id, language: "Español", level: "Nativo" }],
  additional_sections: [{ id, title: "Comunidad", lines: ["Mentoría"] }],
  work_references: [
    { id, full_name: "Referencia publicada", phone: "+56 9 1234 5678", include_in_general_cv: true },
    { id, full_name: "Referencia privada", phone: "+56 9 8765 4321", include_in_general_cv: false },
  ],
  id, revision: 1, schema_version: 1, created_at: stamp, updated_at: stamp,
});

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", async (input: string) => {
    const name = new URL(input, "http://localhost").pathname.split("/").at(-1);
    if (!name || !/^DejaVu(?:Sans|Serif)(?:-Bold)?\.woff2$/.test(name)) throw new Error("Unexpected download");
    const bytes = await readFile(new URL(
      "../../../../modules/nodiaCv/assets/pdf/" + name,
      import.meta.url,
    ));
    return new Response(new Uint8Array(bytes));
  });
});

afterEach(() => vi.unstubAllGlobals());

it("composes the general document in the selected language and includes only opted-in references", () => {
  const pdf = composeDemoCvPdf(profile, "en", "professional");
  const lines = pdf.blocks.map(block => block.text);
  expect(lines).toContain("TECHNICAL SKILLS");
  expect(lines).toContain("02/2020 - Present");
  expect(lines.indexOf("TECHNICAL SKILLS")).toBeLessThan(lines.indexOf("PROFESSIONAL EXPERIENCE"));
  expect(lines).toContain("2012 - 2018");
  expect(lines).toContain("Referencia publicada");
  expect(lines).not.toContain("Referencia privada");
  expect(pdf.blocks).toContainEqual(expect.objectContaining({ url: "https://example.invalid/certificado" }));
});

it("generates a searchable A4 PDF for each template and hashes the exact reviewed bytes", async () => {
  const hashes = new Set();
  for (const template of ["professional", "classic", "compact", "editorial", "contemporary"] as const) {
    const result = await generateDemoCvPdf(profile, { language: "es", template });
    expect(new TextDecoder().decode(result.bytes.buffer.slice(0, 5))).toBe("%PDF-");
    expect(result.bytes.buffer.byteLength).toBeLessThanOrEqual(256 * 1024);
    expect(result.description).toMatchObject({
      format: "a4", sha256: result.bytes.sha256, missing_contact: false,
    });
    expect(result.description.extracted_text).toContain("Isabel Muñoz");
    expect(result.description.extracted_text).toContain("Migré fuentes de información.");
    expect(result.description.extracted_text).not.toContain("Referencia privada");
    expect(result.bytes.sha256).toMatch(/^[a-f0-9]{64}$/);
    hashes.add(result.bytes.sha256);
  }
  expect(hashes.size).toBe(5);
}, 20_000);

it("rejects content that would otherwise require silently dropping glyphs", async () => {
  await expect(generateDemoCvPdf({ ...profile, full_name: "Isabel 𰀀" }, { language: "es", template: "professional" }))
    .rejects.toMatchObject({ code: "pdf_text_mismatch" } satisfies Partial<DemoCvPdfError>);
});
