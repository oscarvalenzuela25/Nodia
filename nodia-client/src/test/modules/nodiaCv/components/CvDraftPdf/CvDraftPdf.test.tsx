import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CvDraftPdf from "../../../../../modules/nodiaCv/components/CvDraftPdf";
import type { CvDraftPdfHandle } from "../../../../../modules/nodiaCv/components/CvDraftPdf/CvDraftPdf";
import { fetchCvDraftPdf, nextCvVersionNumber, prepareCvPdf, saveCvVersion, type CvPdfArtifact, type CvPdfTemplate } from "../../../../../modules/nodiaCv/infrastructure/pdfVersions";
import i18n from "../../../../../translate";

vi.mock("../../../../../modules/nodiaCv/infrastructure/pdfVersions", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../../../modules/nodiaCv/infrastructure/pdfVersions")>(),
  prepareCvPdf: vi.fn(),
  fetchCvDraftPdf: vi.fn(),
  nextCvVersionNumber: vi.fn(),
  saveCvVersion: vi.fn(),
}));

const artifact: CvPdfArtifact = {
  id: "875d1570-b160-40a4-8ec0-09215cd436de",
  generation_id: "2aa8212a-741c-44bb-a737-34d4d131cb78", revision: 2, template: "professional", language: "es",
  format: "a4", renderer: "fixture/1", sha256: "f".repeat(64), page_count: 1,
  extracted_text: "Private fixture", missing_contact: false, expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
};
const t = (name: string, options?: Record<string, string | number>) => i18n.t(`nodiaCv:${name}`, options ?? {});

function openDraft({ disabled = false, initialTemplate, alternate }: {
  disabled?: boolean;
  initialTemplate?: CvPdfTemplate;
  alternate?: { generationId: string; revision: number; language: CvPdfArtifact["language"] };
} = {}) {
  const ref = createRef<CvDraftPdfHandle>();
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CvDraftPdf ref={ref} active generationId={artifact.generation_id} revision={artifact.revision} language="es" nameTitle="CV general"
        disabled={disabled} initialTemplate={initialTemplate} alternate={alternate} onDenial={vi.fn()} onRefresh={vi.fn()}
        onOpenVersions={vi.fn()} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  const beginSaveForExit = async () => {
    let pending!: Promise<boolean | null>;
    await act(async () => { pending = ref.current!.saveForExit(); });
    return { pending };
  };
  return { beginSaveForExit, onSaved };
}

const verifiedBytes = { buffer: new ArrayBuffer(8), sha256: artifact.sha256 };
const savedVersion = {
  ...artifact, version_number: 4, profile_name: "Fixture", vacancy_title: null, vacancy_company: null,
  created_at: "2026-11-24T16:00:00.000Z", analysis: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(nextCvVersionNumber).mockResolvedValue(4);
});

const getNameDialog = () => screen.findByRole("dialog", { name: t("version_name_save_title") });
const dialogSave = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: i18n.t("core:save") });

async function submitName(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await getNameDialog();
  await waitFor(() => expect(within(dialog).getByRole("textbox")).toHaveValue(
    t("version_named", { number: 4, title: "CV general" }),
  ));
  await user.click(dialogSave(dialog));
  return dialog;
}

describe("prepare and save CV", () => {
  it("does not write a bilingual CV until both artifacts are verified", async () => {
    const user = userEvent.setup();
    const other: CvPdfArtifact = { ...artifact, id: "4da87eb2-2540-4333-ad4e-e4a3955b01ae",
      generation_id: "9387f9ee-659c-478b-a785-903166a6693a", language: "en" };
    vi.mocked(prepareCvPdf).mockResolvedValueOnce(artifact).mockResolvedValue(other);
    vi.mocked(fetchCvDraftPdf).mockResolvedValueOnce(verifiedBytes)
      .mockRejectedValueOnce(new Error("English PDF unavailable")).mockResolvedValueOnce(verifiedBytes);
    vi.mocked(saveCvVersion).mockResolvedValue({ ...savedVersion, available_languages: ["es", "en"] });
    openDraft({ alternate: { generationId: other.generation_id, revision: other.revision, language: "en" } });
    await user.click(screen.getByRole("button", { name: t("pdf_prepare") }));
    const save = screen.getByRole("button", { name: t("version_save") });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    const dialog = await submitName(user);
    await waitFor(() => expect(prepareCvPdf).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(dialogSave(dialog)).toBeEnabled());
    expect(saveCvVersion).not.toHaveBeenCalled();
    await user.click(dialogSave(dialog));
    await screen.findByRole("button", { name: t("versions_open_history") });
    expect(saveCvVersion).toHaveBeenCalledExactlyOnceWith(artifact, expect.any(String), expect.anything(),
      t("version_named", { number: 4, title: "CV general" }), other);
  });

  it("requires explicit save and reuses the same key and artifact after an uncertain write", async () => {
    const user = userEvent.setup();
    vi.mocked(prepareCvPdf).mockResolvedValue(artifact);
    vi.mocked(fetchCvDraftPdf).mockResolvedValue(verifiedBytes);
    vi.mocked(saveCvVersion).mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValueOnce(savedVersion);
    const { onSaved } = openDraft();
    const templates = screen.getByRole("group", { name: t("pdf_template") });
    const choices = within(templates).getAllByRole("button");
    expect(choices).toHaveLength(5);
    expect(choices[0]).toHaveTextContent(t("pdf_templates.professional"));
    expect(choices[0]).toHaveAttribute("aria-pressed", "true");
    const save = () => screen.getByRole("button", { name: t("version_save") });
    expect(save()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: t("pdf_prepare") }));
    await waitFor(() => expect(save()).toBeEnabled());
    expect(prepareCvPdf).toHaveBeenCalledExactlyOnceWith(artifact.generation_id, {
      revision: artifact.revision, template: "professional", language: "es",
    }, expect.anything());
    expect(saveCvVersion).not.toHaveBeenCalled();
    await user.click(save());
    expect(saveCvVersion).not.toHaveBeenCalled();
    const dialog = await submitName(user);
    expect(await within(dialog).findByText(t("version_save_uncertain"))).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(dialogSave(dialog));
    await screen.findByRole("button", { name: t("versions_open_history") });
    const calls = vi.mocked(saveCvVersion).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toBe(artifact);
    expect(calls[0][1]).toBe(calls[1][1]);
    expect(calls[1][0]).toBe(artifact);
    expect(calls[0][3]).toBe(calls[1][3]);
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("allows correcting a duplicate name while keeping the PDF and the modal open", async () => {
    const user = userEvent.setup();
    vi.mocked(prepareCvPdf).mockResolvedValue(artifact);
    vi.mocked(fetchCvDraftPdf).mockResolvedValue(verifiedBytes);
    vi.mocked(saveCvVersion).mockRejectedValueOnce({
      isAxiosError: true, response: {
        status: 409, data: { message: "nodiaCv:version_name_conflict" },
        headers: { "content-type": "application/json" },
      },
    }).mockResolvedValueOnce(savedVersion);
    openDraft();
    await user.click(screen.getByRole("button", { name: t("pdf_prepare") }));
    const save = screen.getByRole("button", { name: t("version_save") });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    const dialog = await submitName(user);
    const message = t("version_name_conflict");
    expect(await within(dialog).findByText(message)).toBeVisible();
    const name = within(dialog).getByRole("textbox");
    expect(name).toHaveAccessibleDescription(message);
    await user.clear(name);
    await user.type(name, "CV de frontend");
    await user.keyboard("{Enter}");
    await screen.findByRole("button", { name: t("versions_open_history") });
    const calls = vi.mocked(saveCvVersion).mock.calls;
    expect(calls[1][0]).toBe(artifact);
    expect(calls[1][1]).not.toBe(calls[0][1]);
    expect(calls[1][3]).toBe("CV de frontend");
  });

  it("keeps save blocked when the returned bytes fail the digest check", async () => {
    const user = userEvent.setup();
    vi.mocked(prepareCvPdf).mockResolvedValue(artifact);
    vi.mocked(fetchCvDraftPdf).mockRejectedValue(new Error("Unreadable file"));
    openDraft();
    await user.click(screen.getByRole("button", { name: t("pdf_prepare") }));
    expect(await screen.findByRole("button", { name: t("pdf_retry_file") })).toBeEnabled();
    expect(screen.getByRole("button", { name: t("version_save") })).toBeDisabled();
    expect(saveCvVersion).not.toHaveBeenCalled();
  });

  it("starts an existing editable copy with its saved template", async () => {
    const user = userEvent.setup();
    const classic = { ...artifact, template: "classic" as const };
    vi.mocked(prepareCvPdf).mockResolvedValue(classic);
    vi.mocked(fetchCvDraftPdf).mockResolvedValue(verifiedBytes);
    vi.mocked(saveCvVersion).mockResolvedValue({ ...savedVersion, template: "classic" });
    const { beginSaveForExit } = openDraft({ initialTemplate: "classic" });

    expect(screen.getByRole("button", { name: t("pdf_templates.classic") })).toHaveAttribute("aria-pressed", "true");
    const { pending } = await beginSaveForExit();
    await submitName(user);
    await expect(pending).resolves.toBe(true);
    expect(prepareCvPdf).toHaveBeenCalledExactlyOnceWith(artifact.generation_id, {
      revision: artifact.revision, template: "classic", language: "es",
    }, expect.anything());
  });

  it.each(["classic", "compact", "editorial", "contemporary"] as const)("prepares, verifies and saves %s on explicit exit", async (template) => {
    const user = userEvent.setup();
    const selected: CvPdfArtifact = { ...artifact, template };
    vi.mocked(prepareCvPdf).mockResolvedValue(selected);
    vi.mocked(fetchCvDraftPdf).mockResolvedValue(verifiedBytes);
    vi.mocked(saveCvVersion).mockResolvedValue({ ...savedVersion, template });
    const { beginSaveForExit, onSaved } = openDraft();
    const choice = screen.getByRole("button", { name: t(`pdf_templates.${template}`) });
    await user.click(choice);
    expect(choice).toHaveAttribute("aria-pressed", "true");
    expect(saveCvVersion).not.toHaveBeenCalled();

    const { pending } = await beginSaveForExit();
    await submitName(user);
    await expect(pending).resolves.toBe(true);
    expect(prepareCvPdf).toHaveBeenCalledExactlyOnceWith(artifact.generation_id, {
      revision: artifact.revision, template, language: "es",
    }, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(fetchCvDraftPdf).toHaveBeenCalledExactlyOnceWith(selected, expect.anything());
    expect(saveCvVersion).toHaveBeenCalledExactlyOnceWith(selected, expect.any(String), expect.anything(),
      t("version_named", { number: 4, title: "CV general" }));
    expect(onSaved).toHaveBeenCalledOnce();

    await expect((await beginSaveForExit()).pending).resolves.toBe(true);
    expect(saveCvVersion).toHaveBeenCalledOnce();
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("stays on the draft when exit verification or save fails, and recovers the same save key", async () => {
    const user = userEvent.setup();
    vi.mocked(prepareCvPdf).mockResolvedValue(artifact);
    vi.mocked(fetchCvDraftPdf).mockRejectedValueOnce(new Error("Unreadable file")).mockResolvedValueOnce(verifiedBytes);
    vi.mocked(saveCvVersion).mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValueOnce(savedVersion);
    const { beginSaveForExit, onSaved } = openDraft();

    await expect((await beginSaveForExit()).pending).resolves.toBe(false);
    expect(saveCvVersion).not.toHaveBeenCalled();
    const { pending } = await beginSaveForExit();
    const dialog = await submitName(user);
    expect(await within(dialog).findByText(t("version_save_uncertain"))).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(dialogSave(dialog));
    await expect(pending).resolves.toBe(true);
    expect(onSaved).toHaveBeenCalledOnce();
    const calls = vi.mocked(saveCvVersion).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1]).toBe(calls[1][1]);
    expect(prepareCvPdf).toHaveBeenCalledOnce();
  });

  it("does not start exit saving while the review is unavailable", async () => {
    const { beginSaveForExit, onSaved } = openDraft({ disabled: true });
    await expect((await beginSaveForExit()).pending).resolves.toBe(false);
    expect(prepareCvPdf).not.toHaveBeenCalled();
    expect(saveCvVersion).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("returns to the pending exit confirmation when naming is cancelled", async () => {
    const user = userEvent.setup();
    vi.mocked(prepareCvPdf).mockResolvedValue(artifact);
    vi.mocked(fetchCvDraftPdf).mockResolvedValue(verifiedBytes);
    const { beginSaveForExit } = openDraft();
    const { pending } = await beginSaveForExit();
    const dialog = await getNameDialog();
    await user.click(within(dialog).getByRole("button", { name: i18n.t("core:cancel") }));
    await expect(pending).resolves.toBeNull();
    expect(saveCvVersion).not.toHaveBeenCalled();
  });
});
