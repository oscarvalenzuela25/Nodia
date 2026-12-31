import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosHeaders, type AxiosAdapter } from "axios";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvSavedEditor from "../../../../../modules/nodiaCv/components/CvGeneration/CvSavedEditor";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

const version = {
  id: "875d1570-b160-40a4-8ec0-09215cd436de",
  kind: "offer",
  version_number: 4,
  profile_name: "Synthetic profile",
  vacancy_title: "Synthetic vacancy",
  vacancy_company: null,
  language: "es",
  template: "classic",
  created_at: "2026-11-24T16:00:00.000Z",
  format: "a4",
  renderer: "fixture/1",
  sha256: "a".repeat(64),
  page_count: 1,
  extracted_text: "CV de prueba",
  missing_contact: false,
} as const;
const markdown = "# CV de prueba";
const client = new QueryClient();
const originalAdapter = mainInstance.defaults.adapter;

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  mainInstance.defaults.adapter = originalAdapter;
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
});

it("opens saved AI editing below the action header and returns keyboard focus when canceled", async () => {
  const t = i18n.getFixedT("es", "nodiaCv");
  const user = userEvent.setup();
  useAuthStore.setState({
    user: { id: "42", name: "Synthetic owner" }, token: "synthetic",
    sessionVersion: 1, sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60_000,
  });
  const adapter = vi.fn<AxiosAdapter>(async config => {
    const path = config.url;
    const ok = (data: unknown) => ({ config, data, status: 200, statusText: "OK", headers: new AxiosHeaders() });
    if (config.method === "get") {
      if (path?.endsWith(`/versions/${version.id}`)) return ok(version);
      if (path?.endsWith(`/versions/${version.id}/content`)) return ok({ language: version.language, markdown });
      if (path?.endsWith("/ai-selection/catalog")) return ok({ items: [], next_cursor: null });
    }
    throw new Error(`Unexpected CV request: ${config.method} ${path}`);
  });
  mainInstance.defaults.adapter = adapter;
  const router = createMemoryRouter([{ path: "/", element:
    <CvSavedEditor target={{ version, language: "es" }} onBack={vi.fn()} onDenial={vi.fn()} />,
  }]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  const trigger = await screen.findByRole("button", { name: t("ai_edit.open") });
  await waitFor(() => expect(trigger).toBeEnabled());
  const textbox = screen.getByRole("textbox", { name: t("version_actions.markdown") });
  expect(screen.queryByRole("region", { name: t("ai_edit.open") })).not.toBeInTheDocument();
  trigger.focus();
  await user.keyboard("{Enter}");

  const panel = screen.getByRole("region", { name: t("ai_edit.open") });
  expect(trigger.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(panel.compareDocumentPosition(textbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(trigger).toHaveAttribute("aria-controls", panel.id);
  expect(within(panel).getByRole("heading", { name: t("ai_edit.open") })).toHaveFocus();
  const selector = within(panel).getByRole("button", { name: t("model_selector.title") });
  await waitFor(() => expect(selector).toBeEnabled());
  await user.tab();
  expect(selector).toHaveFocus();
  expect(within(panel).getByRole("button", { name: t("version_actions.ai_continue") })).toBeDisabled();

  await user.tab();
  expect(within(panel).getByRole("button", { name: i18n.t("core:cancel") })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(panel).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(textbox).toHaveValue(markdown);
  expect(adapter.mock.calls.map(([request]) => request.method)).toEqual(["get", "get", "get"]);
});
