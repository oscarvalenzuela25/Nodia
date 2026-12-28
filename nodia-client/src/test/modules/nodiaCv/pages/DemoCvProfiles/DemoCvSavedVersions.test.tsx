import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import {
  deleteDemoCvVersion, duplicateDemoCvVersion, listDemoCvVersions, readDemoCvPreview, readDemoCvVersion, syncDemoCvVersion,
  type DemoCvVersion,
} from "../../../../../modules/nodiaCv/infrastructure/demoCvVersions";
import type { CvPdfDescription, CvPdfTemplate, CvVerifiedBytes } from "../../../../../modules/nodiaCv/infrastructure/pdfVersions";
import { emptyProfile, profileRecordSchema } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import DemoCvSavedVersions from "../../../../../modules/nodiaCv/pages/DemoCvProfiles/DemoCvSavedVersions";
import i18n from "../../../../../translate";

vi.mock("../../../../../demo/demoQuerySync", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../../demo/demoQuerySync")>(),
  canUseDemoData: () => true,
  notifyDemoChange: (client: QueryClient) => client.invalidateQueries({ queryKey: ["demo"] }),
}));
vi.mock("../../../../../modules/nodiaCv/infrastructure/demoCvVersions", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../../modules/nodiaCv/infrastructure/demoCvVersions")>(),
  listDemoCvVersions: vi.fn(),
  readDemoCvPreview: vi.fn(),
  readDemoCvVersion: vi.fn(),
  deleteDemoCvVersion: vi.fn(),
  duplicateDemoCvVersion: vi.fn(),
  syncDemoCvVersion: vi.fn(),
}));
vi.mock("../../../../../modules/nodiaCv/components/CvSavedVersions/CvSavedTemplatePreview", () => ({
  default: function PreviewFixture({ queryKey, originalTemplate, load }: {
    queryKey: readonly unknown[];
    originalTemplate: CvPdfTemplate;
    load: (template: CvPdfTemplate, signal: AbortSignal) => Promise<{ description: CvPdfDescription; bytes: CvVerifiedBytes }>;
  }) {
    const preview = useQuery({ queryKey, queryFn: ({ signal }) => load(originalTemplate, signal) });
    return <output>{preview.data?.description.extracted_text}</output>;
  },
}));

it("confirms copy, sync and deletion from the demo detail and edits the selected locale", async () => {
  await i18n.changeLanguage("es");
  const t = i18n.getFixedT("es", "nodiaCv");
  const user = userEvent.setup();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const pdfBytes = new TextEncoder().encode("%PDF-demo").buffer;
  const sha256 = "f".repeat(64);
  const pdf = new Blob([pdfBytes], { type: "application/pdf" });
  const createdAt = "2026-12-10T19:05:00.000Z";
  const profile = profileRecordSchema.parse({
    ...emptyProfile,
    profile_name: "Perfil demo",
    full_name: "Candidato demo",
    id: "7ba486ff-dbf2-4f7b-8d7d-f4198eeb819b",
    revision: 1,
    schema_version: 1,
    created_at: createdAt,
    updated_at: createdAt,
  });
  const version: DemoCvVersion = {
    id: "898d014c-b03c-4d8e-964c-deacd280adfb",
    name: "CV demo",
    version_number: 1,
    kind: "profile",
    profile_id: profile.id,
    profile_revision: 1,
    profile_name: profile.profile_name,
    vacancy_title: null,
    vacancy_company: null,
    template: "professional",
    language: "es",
    available_languages: ["es", "en"],
    created_at: createdAt,
    sha256,
    byte_size: pdf.size,
    format: "a4",
    renderer: "fixture",
    page_count: 1,
    extracted_text: "CV demo",
    missing_contact: false,
    analysis: null,
    profile,
    pdf,
    bytes: { buffer: pdfBytes, sha256 },
  };
  let current = version;
  let deleted = false;
  vi.mocked(listDemoCvVersions).mockImplementation(async () => deleted ? [] : [current]);
  vi.mocked(readDemoCvVersion).mockImplementation(async () => current);
  vi.mocked(deleteDemoCvVersion).mockImplementation(async () => { deleted = true; });
  vi.mocked(readDemoCvPreview).mockImplementation(async (_saved, language) => ({
    description: { ...version, extracted_text: language },
    bytes: version.bytes,
  }));
  vi.mocked(duplicateDemoCvVersion).mockResolvedValue(version);
  vi.mocked(syncDemoCvVersion).mockImplementation(async () => {
    current = { ...version, language: "en", available_languages: ["en"], content_revision: 2, synced_at: createdAt };
    return current;
  });
  const onEdit = vi.fn();
  const view = render(<QueryClientProvider client={queryClient}>
    <DemoCvSavedVersions onGoToGeneration={vi.fn()} onEdit={onEdit} />
  </QueryClientProvider>);

  const open = { name: t("version_open_named", { version: version.name }) };
  await user.click(await screen.findByRole("button", open));
  const dialog = await screen.findByRole("dialog", { name: version.name });
  const choose = await within(dialog).findByRole("button", { name: t("generation_language") });
  await user.click(choose);
  await user.click(await screen.findByRole("option", { name: t("document_language.en") }));
  await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("en"));

  await user.click(within(dialog).getByRole("button", { name: t("version_actions.duplicate") }));
  expect(duplicateDemoCvVersion).not.toHaveBeenCalled();
  const copy = await screen.findByRole("dialog", { name: t("version_actions.duplicate") });
  await user.click(within(copy).getByRole("button", { name: t("version_actions.duplicate") }));
  await waitFor(() => expect(screen.queryAllByRole("dialog")).toHaveLength(0));
  expect(duplicateDemoCvVersion).toHaveBeenCalledWith(version.id, expect.any(String), expect.any(AbortSignal));
  expect(onEdit).not.toHaveBeenCalled();

  await user.click(await screen.findByRole("button", open));
  const reopened = within(await screen.findByRole("dialog", { name: version.name }));
  await waitFor(() => expect(reopened.getByRole("status")).toHaveTextContent("es"));
  await user.click(reopened.getByRole("button", { name: t("version_actions.sync") }));
  const sync = await screen.findByRole("dialog", { name: t("version_actions.sync") });
  await user.click(within(sync).getByRole("button", { name: t("version_actions.sync") }));
  await waitFor(() => expect(sync).not.toBeInTheDocument());
  expect(reopened.queryByRole("button", { name: t("generation_language") })).not.toBeInTheDocument();
  await waitFor(() => expect(reopened.getByRole("status")).toHaveTextContent("en"));
  expect(reopened.queryByText(t("version_actions.never_synced"))).not.toBeInTheDocument();

  await user.click(reopened.getByRole("button", { name: t("version_actions.edit") }));
  expect(onEdit).toHaveBeenCalledWith(version.id, "en", 1);

  const deleteLabel = t("version_delete");
  await user.click(reopened.getByRole("button", { name: deleteLabel }));
  const confirmation = await screen.findByRole("dialog", { name: deleteLabel });
  expect(deleteDemoCvVersion).not.toHaveBeenCalled();
  await user.click(within(confirmation).getByRole("button", { name: deleteLabel }));
  await waitFor(() => expect(screen.queryAllByRole("dialog")).toHaveLength(0));
  expect(deleteDemoCvVersion).toHaveBeenCalledWith(version.id, expect.any(AbortSignal));
  await waitFor(() => expect(screen.getByRole("heading", { name: t("versions_title") })).toHaveFocus());
  view.unmount();
  await queryClient.cancelQueries();
  queryClient.clear();
});
