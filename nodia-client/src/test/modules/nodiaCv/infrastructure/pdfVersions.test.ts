import { createHash, webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../config/api";
import {
  CvPdfIntegrityError, nextCvVersionNumber, prepareCvPdf, readCvVersion, readCvVersionPreview, renameCvVersion, saveCvVersion, verifyCvPdfBytes,
} from "../../../../modules/nodiaCv/infrastructure/pdfVersions";
import { cvPdfErrorMessage } from "../../../../modules/nodiaCv/infrastructure/pdfFeedback";
import i18n from "../../../../translate";

vi.mock("../../../../config/api", () => ({ mainInstance: { get: vi.fn(), patch: vi.fn(), post: vi.fn() } }));

function pdfBytes(content: string) {
  const buffer = new ArrayBuffer(content.length);
  new Uint8Array(buffer).set(Array.from(content, (char) => char.charCodeAt(0)));
  return buffer;
}

describe("exact PDF delivery", () => {
  beforeEach(() => vi.stubGlobal("crypto", webcrypto));
  afterEach(() => vi.unstubAllGlobals());

  it("accepts the expected bytes only when their actual digest matches the signed metadata and header", async () => {
    const content = "%PDF-1.7 synthetic fixture";
    const sha256 = createHash("sha256").update(content).digest("hex");
    const buffer = pdfBytes(content);
    await expect(verifyCvPdfBytes(buffer, "application/pdf", sha256, sha256)).resolves.toEqual({ buffer, sha256 });
    await expect(verifyCvPdfBytes(pdfBytes(content + "!"), "application/pdf", sha256, sha256)).rejects.toBeInstanceOf(CvPdfIntegrityError);
    await expect(verifyCvPdfBytes(buffer, "application/pdf", "a".repeat(64), sha256)).rejects.toBeInstanceOf(CvPdfIntegrityError);
  });

  it("rejects HTML fallback, missing PDF signature and an unexposed digest header", async () => {
    const content = "This is an HTML error response";
    const sha256 = createHash("sha256").update(content).digest("hex");
    const buffer = pdfBytes(content);
    await expect(verifyCvPdfBytes(buffer, "text/html", sha256, sha256)).rejects.toBeInstanceOf(CvPdfIntegrityError);
    await expect(verifyCvPdfBytes(buffer, "application/pdf", sha256, sha256)).rejects.toBeInstanceOf(CvPdfIntegrityError);
    await expect(verifyCvPdfBytes(pdfBytes("%PDF-1.7"), "application/pdf", null, sha256)).rejects.toBeInstanceOf(CvPdfIntegrityError);
  });

  it("communicates safe failure codes from binary endpoints while protecting unrelated response text", () => {
    const error = (message: string) => ({
      isAxiosError: true,
      response: {
        status: 404, data: pdfBytes(JSON.stringify({ message })), headers: { "content-type": "application/json; charset=utf-8" },
      },
    });
    expect(cvPdfErrorMessage(error("nodiaCv:pdf_not_found"))).toBe(i18n.t("nodiaCv:pdf_not_found"));
    expect(cvPdfErrorMessage(error("private upstream error"))).toBe(i18n.t("core:server_error_toast"));
  });

  it("verifies the template, language and exact bytes received for a saved version preview", async () => {
    const content = "%PDF-1.7 synthetic preview";
    const sha256 = createHash("sha256").update(content).digest("hex");
    const version = { id: "85412a96-3594-41fb-bcdb-1938b07257a7", language: "es" as const };
    const description = {
      format: "a4", renderer: "fixture/1", sha256, page_count: 1, extracted_text: "Synthetic", missing_contact: false,
    };
    const preview = { ...description, template: "editorial", language: "es", pdf_base64: btoa(content) };
    vi.mocked(mainInstance.get)
      .mockResolvedValueOnce({ data: preview })
      .mockResolvedValueOnce({ data: { ...preview, template: "classic" } })
      .mockResolvedValueOnce({ data: { ...preview, pdf_base64: btoa(content + "!") } });

    await expect(readCvVersionPreview(version, "editorial", { version: 5 })).resolves.toEqual({
      description, bytes: { buffer: pdfBytes(content), sha256 },
    });
    await expect(readCvVersionPreview(version, "editorial", { version: 5 })).rejects.toBeInstanceOf(CvPdfIntegrityError);
    await expect(readCvVersionPreview(version, "editorial", { version: 5 })).rejects.toBeInstanceOf(CvPdfIntegrityError);
  });
});

it("uses the authenticated counter and binds rename responses to the requested version and name", async () => {
  const context = { version: 7 };
  const summary = {
    id: "85412a96-3594-41fb-bcdb-1938b07257a7",
    version_number: 3,
    kind: "profile",
    name: "CV de Ana",
    profile_name: "Perfil sintético",
    vacancy_title: null,
    vacancy_company: null,
    language: "es",
    template: "compact",
    created_at: "2026-12-02T12:00:00.000Z",
  };
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: { version_number: 4 } });
  await expect(nextCvVersionNumber(context)).resolves.toBe(4);

  vi.mocked(mainInstance.patch).mockResolvedValueOnce({ data: summary })
    .mockResolvedValueOnce({ data: { ...summary, name: "Otro nombre" } });
  await expect(renameCvVersion(summary.id, "CV de Ana", context)).resolves.toEqual(summary);
  await expect(renameCvVersion(summary.id, "CV de Ana", context)).rejects.toBeInstanceOf(CvPdfIntegrityError);
});

it("prepares, saves and reopens a CV general with more than four pages", async () => {
  const details = {
    format: "a4",
    renderer: "nodia-cv/pdfkit/4",
    sha256: "a".repeat(64),
    page_count: 12,
    extracted_text: "Perfil sintético extenso.",
    missing_contact: false,
    template: "compact",
    language: "es",
  } as const;
  const artifact = {
    ...details,
    id: "ab7b4c38-b968-42e7-aa2e-99d803bddef2",
    generation_id: "c47ba1ef-abb3-4e99-ab2d-9be5f65a3b73",
    revision: 1,
    expires_at: "2026-12-02T13:00:00Z",
  };
  const version = {
    ...details,
    id: "85412a96-3594-41fb-bcdb-1938b07257a7",
    kind: "profile",
    version_number: 1,
    profile_name: "Perfil sintético",
    vacancy_title: null,
    vacancy_company: null,
    analysis: null,
    created_at: "2026-12-02T12:00:00Z",
  };
  const context = { version: 1 };
  vi.mocked(mainInstance.post).mockResolvedValueOnce({ data: artifact }).mockResolvedValueOnce({ data: version });
  const prepared = await prepareCvPdf(artifact.generation_id, artifact, context);
  expect(prepared.page_count).toBe(12);
  await expect(saveCvVersion(prepared, "3d215201-5827-48ea-96c4-8eb31714746c", context)).resolves.toEqual(version);

  vi.mocked(mainInstance.get)
    .mockResolvedValueOnce({ data: version })
    .mockResolvedValueOnce({ data: { ...version, page_count: 13 } });
  await expect(readCvVersion(version.id, context)).resolves.toEqual(version);
  await expect(readCvVersion(version.id, context)).rejects.toThrow();
});

it("accepts a bilingual save only when both archived PDF digests match", async () => {
  const primary = {
    format: "a4", renderer: "fixture/1", sha256: "a".repeat(64), page_count: 1,
    extracted_text: "Candidato sintético", missing_contact: false, template: "classic", language: "es",
    id: "ab7b4c38-b968-42e7-aa2e-99d803bddef2",
    generation_id: "c47ba1ef-abb3-4e99-ab2d-9be5f65a3b73",
    revision: 1,
    expires_at: "2026-12-02T13:00:00.000Z",
  } as const;
  const alternate = {
    ...primary, language: "en", sha256: "b".repeat(64), extracted_text: "Synthetic candidate",
    id: "c2de0775-e499-4ff2-9ec8-f6adfa6ef979",
    generation_id: "9eff30f4-8256-4d05-8bc9-2f5534103ede",
  } as const;
  const version = {
    ...primary, id: "85412a96-3594-41fb-bcdb-1938b07257a7",
    version_number: 1, profile_name: "Perfil sintético", kind: "profile",
    vacancy_title: null, vacancy_company: null, analysis: null,
    created_at: "2026-12-02T12:00:00.000Z", available_languages: ["es", "en"],
    alternate_sha256: alternate.sha256,
  };

  vi.mocked(mainInstance.post)
    .mockResolvedValueOnce({ data: version })
    .mockResolvedValueOnce({ data: { ...version, alternate_sha256: "c".repeat(64) } })
    .mockResolvedValueOnce({ data: { ...version, alternate_sha256: undefined } });
  const save = () => saveCvVersion(primary, "3d215201-5827-48ea-96c4-8eb31714746c", { version: 1 }, undefined, alternate);
  await expect(save()).resolves.toMatchObject({ id: version.id, alternate_sha256: alternate.sha256 });
  await expect(save()).rejects.toBeInstanceOf(CvPdfIntegrityError);
  await expect(save()).rejects.toBeInstanceOf(CvPdfIntegrityError);
});
