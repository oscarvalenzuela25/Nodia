import { createHash, webcrypto } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvSavedVersionDetail from "../../../../../modules/nodiaCv/components/CvSavedVersions/CvSavedVersionDetail";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

vi.mock("../../../../../modules/nodiaCv/components/CvPdfReview/PdfCanvasViewer", () => ({
  default: () => <div role="img" aria-label="Verified PDF fixture" />,
}));

const pdfData = (content: string) => Uint8Array.from(content, char => char.charCodeAt(0));
const originalPdf = pdfData("%PDF-1.4\nOriginal version fixture");
const alternatePdf = pdfData("%PDF-1.4\nAlternate layout fixture");
const digest = (file: Uint8Array) => createHash("sha256").update(file).digest("hex");

const version = {
  id: "875d1570-b160-40a4-8ec0-09215cd436de",
  version_number: 4,
  profile_name: "Synthetic original profile",
  vacancy_title: "Synthetic original vacancy",
  vacancy_company: null,
  language: "en",
  template: "classic",
  created_at: "2026-11-24T16:00:00.000Z",
  format: "a4",
  renderer: "fixture/1",
  sha256: digest(originalPdf),
  page_count: 1,
  extracted_text: "Exact saved synthetic CV text",
  missing_contact: false,
} as const;
const analysis = {
  requirements: [{ id: "r1", quote: "TypeScript at time of save", kind: "required", coverage: "supported", evidenceIds: ["e1"] }],
  facts: [{ id: "e1", groupId: "g1", section: "project", field: "technologies", text: "Saved project fact" }],
  evidence: [{ requirement_id: "r1", source: "Saved evidence source", detail: "Saved evidence detail" }],
};
const t = (name: string) => i18n.t(`nodiaCv:${name}`);
const original = mainInstance.defaults.adapter;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  client = new QueryClient();
  useAuthStore.setState({
    user: { id: "42", name: "Synthetic owner" }, token: "synthetic",
    sessionVersion: 1, sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60_000,
  });
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  vi.unstubAllGlobals();
  mainInstance.defaults.adapter = original;
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
});

function openVersion(data: unknown, onEdit = vi.fn(), mutate?: AxiosAdapter, onDuplicate = vi.fn()) {
  const adapter = vi.fn<AxiosAdapter>(async config => {
    if (mutate && (config.method === "post" || config.method === "patch")) return mutate(config);
    if (config.url?.endsWith("/pdf")) {
      return {
        config, data: originalPdf.buffer, status: 200, statusText: "OK",
        headers: new AxiosHeaders({ "content-type": "application/pdf", "x-content-sha256": version.sha256 }),
      };
    }
    if (config.url?.endsWith("/preview")) {
      return {
        config, status: 200, statusText: "OK", headers: new AxiosHeaders(),
        data: {
          ...version, template: "editorial", sha256: digest(alternatePdf),
          extracted_text: "Same archived content in the editorial layout",
          pdf_base64: Buffer.from(alternatePdf).toString("base64"),
        },
      };
    }
    return { config, data, status: 200, statusText: "OK", headers: new AxiosHeaders() };
  });
  mainInstance.defaults.adapter = adapter;
  render(
    <MemoryRouter><QueryClientProvider client={client}>
      <CvSavedVersionDetail target={version} onClose={vi.fn()} onMissing={vi.fn()} onDelete={vi.fn()} onDenial={vi.fn()}
        onEdit={onEdit} onDuplicate={onDuplicate} />
    </QueryClientProvider></MemoryRouter>,
  );
  return adapter;
}

async function showExtractedText(dialog: ReturnType<typeof within>) {
  await dialog.findByRole("img", { name: "Verified PDF fixture" });
  await userEvent.setup().click(dialog.getByRole("button", { name: t("pdf_extracted_text") }));
}

describe("saved CV analysis and preview", () => {
  it("keeps focus on the applicable publication control after a successful mutation", async () => {
    const publicSlug = "b9138413-c1c3-4344-be49-0f6efdca1bbf";
    openVersion(version, vi.fn(), async config => ({
      config, status: 200, statusText: "OK", headers: {},
      data: { ...version, public_slug: publicSlug, published_at: JSON.parse(config.data).published ? version.created_at : null },
    }));
    const user = userEvent.setup();
    const detail = within(await screen.findByRole("dialog"));
    const publish = t("version_actions.publish");
    await user.click(await detail.findByRole("button", { name: publish }));
    await user.click(within(await screen.findByRole("dialog", { name: publish })).getByRole("button", { name: publish }));
    const link = await detail.findByRole("link", { name: t("version_actions.open_public") });
    await waitFor(() => expect(link).toHaveFocus());
    const unpublish = t("version_actions.unpublish");
    await user.click(detail.getByRole("button", { name: unpublish }));
    await user.click(within(await screen.findByRole("dialog", { name: unpublish })).getByRole("button", { name: unpublish }));
    const publishAgain = await detail.findByRole("button", { name: publish });
    await waitFor(() => expect(publishAgain).toHaveFocus());
  });
  it("opens the exact saved document and renders its linked and declared evidence read-only", async () => {
    const adapter = openVersion({ ...version, analysis });
    const dialog = within(await screen.findByRole("dialog"));
    await showExtractedText(dialog);
    const pdfText = dialog.getByText(version.extracted_text);
    const requirement = dialog.getByText("TypeScript at time of save");
    expect(pdfText).toBeVisible();
    expect(requirement).toBeVisible();
    expect(pdfText.compareDocumentPosition(requirement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dialog.getByText(/Saved project fact/)).toBeVisible();
    expect(dialog.getByText(/Saved evidence source · Saved evidence detail/)).toBeVisible();
    expect(dialog.queryByRole("button", { name: /Revisar evidencia/ })).not.toBeInTheDocument();
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(adapter).toHaveBeenNthCalledWith(1, expect.objectContaining({
      url: expect.stringMatching(new RegExp(`/versions/${version.id}$`)), method: "get",
    }));
    expect(adapter).toHaveBeenNthCalledWith(2, expect.objectContaining({
      url: expect.stringMatching(new RegExp(`/versions/${version.id}/pdf$`)), method: "get",
    }));
  });

  it("opens legacy saved CVs with their PDF text when the server has no stored analysis", async () => {
    openVersion(version);
    const dialog = within(await screen.findByRole("dialog"));
    await showExtractedText(dialog);
    expect(dialog.getByText(t("version_requirements_unavailable"))).toBeVisible();
    expect(dialog.getByText(version.extracted_text)).toBeVisible();
  });

  it("reads another template from the saved version and restores the exact original on return", async () => {
    const adapter = openVersion({ ...version, analysis });
    const dialog = within(await screen.findByRole("dialog"));
    const user = userEvent.setup();

    await dialog.findByRole("img", { name: "Verified PDF fixture" });
    const editorial = dialog.getByRole("button", { name: t("pdf_templates.editorial") });
    await user.click(editorial);
    await showExtractedText(dialog);

    expect(editorial).toHaveAttribute("aria-pressed", "true");
    expect(dialog.getByText("Same archived content in the editorial layout")).toBeVisible();
    expect(dialog.getByText("TypeScript at time of save")).toBeVisible();
    expect(dialog.queryByText(version.extracted_text)).not.toBeInTheDocument();
    expect(adapter).toHaveBeenLastCalledWith(expect.objectContaining({
      url: expect.stringMatching(new RegExp(`/versions/${version.id}/preview$`)),
      params: { template: "editorial", language: "en" }, method: "get",
    }));

    await user.click(dialog.getByRole("button", { name: t("pdf_templates.classic") }));
    await showExtractedText(dialog);
    expect(dialog.getByText(version.extracted_text)).toBeVisible();
    expect(adapter).toHaveBeenLastCalledWith(expect.objectContaining({
      url: expect.stringMatching(new RegExp(`/versions/${version.id}/pdf$`)), method: "get",
    }));
  });

  it("returns to the library after a confirmed duplicate and keeps the preview open when a retry is needed", async () => {
    const onEdit = vi.fn();
    const onDuplicate = vi.fn();
    const post = vi.fn<AxiosAdapter>()
      .mockImplementationOnce(async (config) => {
        throw new AxiosError("Temporary server error", undefined, config, undefined, {
          config, data: { message: "nodiaCv:request_failed" }, status: 503, statusText: "Unavailable", headers: {},
        });
      })
      .mockImplementationOnce(async (config) => ({
        config, data: { ...version, id: crypto.randomUUID(), version_number: 5 }, status: 201, statusText: "Created", headers: {},
      }));
    openVersion(version, onEdit, post, onDuplicate);
    const user = userEvent.setup();
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getAllByRole("button", { name: i18n.t("core:close") })).toHaveLength(1);
    await showExtractedText(dialog);
    expect(dialog.getByText(version.extracted_text)).toBeVisible();
    const duplicate = t("version_actions.duplicate");
    await user.click(dialog.getByRole("button", { name: duplicate }));
    const confirmation = within(await screen.findByRole("dialog", { name: duplicate }));
    expect(post).not.toHaveBeenCalled();
    await user.click(confirmation.getByRole("button", { name: duplicate }));
    expect(await confirmation.findByText(t("request_failed"))).toBeVisible();
    expect(onDuplicate).not.toHaveBeenCalled();
    await user.click(confirmation.getByRole("button", { name: duplicate }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: duplicate })).toBeNull());
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
    const [first, retry] = post.mock.calls.map(([config]) => config);
    expect(first.url).toMatch(new RegExp(`/versions/${version.id}/duplicate$`));
    expect(JSON.parse(first.data)).toEqual({ request_key: expect.any(String) });
    expect(retry.data).toBe(first.data);
  });
});
