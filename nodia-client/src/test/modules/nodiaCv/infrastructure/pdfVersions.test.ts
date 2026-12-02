import { createHash, webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../config/api";
import {
  CvPdfIntegrityError, prepareCvPdf, readCvVersion, saveCvVersion, verifyCvPdfBytes,
} from "../../../../modules/nodiaCv/infrastructure/pdfVersions";
import { cvPdfErrorMessage } from "../../../../modules/nodiaCv/infrastructure/pdfFeedback";
import i18n from "../../../../translate";

vi.mock("../../../../config/api", () => ({ mainInstance: { get: vi.fn(), post: vi.fn() } }));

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
