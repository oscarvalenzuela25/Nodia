import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvGeneration from "../../../../../modules/nodiaCv/components/CvGeneration/CvGeneration";
import { emptyProfile } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

const profile = {
  ...emptyProfile, id: "f75d80ab-1a1f-4f97-a3c2-2af81e8979c3", profile_name: "Synthetic profile",
  full_name: "Synthetic candidate", professional_title: "Fixture role", revision: 3, schema_version: 1,
  created_at: "2026-11-24T16:00:00.000Z", updated_at: "2026-11-24T16:00:00.000Z",
};
const summary = "Synthetic summary copied verbatim";
const draft = {
  id: "d2582d92-fe71-4449-bb5a-2a70966adbe7", state: "ready", kind: "profile", selection: null,
  profile_id: profile.id, profile_revision: profile.revision, vacancy_title: null, vacancy_company: null,
  created_at: profile.created_at, error_code: null,
  review: { revision: 1, included_fact_ids: ["e1"], evidence: [] },
  draft: {
    schemaVersion: 1, requirements: [], remainingFacts: [],
    selectedFacts: [{ id: "e1", groupId: "g1", section: "profile", field: "summary", text: summary }],
  },
};
const defaultAdapter = mainInstance.defaults.adapter;
const t = (key: string) => i18n.t(`nodiaCv:${key}`);
let client: QueryClient;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useAuthStore.setState({
    user: { id: "42", name: "Synthetic owner" }, token: "synthetic", sessionVersion: 1,
    sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60_000,
  });
});

afterEach(() => {
  mainInstance.defaults.adapter = defaultAdapter;
  client.clear();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
});

function openGeneration(firstError?: "server" | "outdated") {
  const requests: { url: string | undefined; input: unknown }[] = [];
  let currentRevision = profile.revision;
  const adapter: AxiosAdapter = async config => {
    const url = config.url;
    const ok = (data: unknown) => ({ config, data, headers: new AxiosHeaders(), status: 200, statusText: "OK" });
    if (url?.endsWith("/drafts/from-profile")) {
      const input: { language: string; profile_revision: number } = JSON.parse(config.data);
      requests.push({ url, input });
      if (firstError && requests.filter(request => request.url === url).length === 1) {
        const outdated = firstError === "outdated";
        if (outdated) currentRevision += 1;
        throw new AxiosError("Temporary server error", undefined, config, undefined, {
          config, status: outdated ? 409 : 503, statusText: "Failed", headers: {},
          data: { message: outdated ? "nodiaCv:stale_profile" : "nodiaCv:request_failed" },
        });
      }
      return ok({ ...draft, profile_revision: input.profile_revision, language: input.language,
        expires_at: new Date(Date.now() + 120_000).toISOString(),
        draft: { ...draft.draft, locale: input.language } });
    }
    requests.push({ url, input: config.data });
    const currentProfile = { ...profile, revision: currentRevision };
    if (url?.endsWith("/profiles")) return ok({ items: [currentProfile], page: 1, page_size: 10, total: 1 });
    if (url?.endsWith(`/profiles/${profile.id}`)) return ok(currentProfile);
    if (url?.endsWith("/ai-selection/catalog")) return ok({ items: [], next_cursor: null });
    throw new Error(`Unexpected CV request: ${url}`);
  };
  mainInstance.defaults.adapter = adapter;
  const router = createMemoryRouter([{ path: "/", element: <CvGeneration active initialCopy={null}
    onCreateProfile={vi.fn()} onDenial={vi.fn()} onClearCopy={vi.fn()} onOpenVersions={vi.fn()} /> }]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { user: userEvent.setup(), requests };
}

describe("CV from a saved profile", () => {
  it("opens a general preview without contacting AI and preserves the offer on switching modes", async () => {
    const { user, requests } = openGeneration();
    const general = screen.getByRole("button", { name: t("generation_mode_general") });
    const offer = screen.getByRole("button", { name: t("generation_mode_offer") });
    const profileTrigger = screen.getByRole("button", { name: t("generation_profile") });
    expect(general).toHaveAttribute("aria-pressed", "true");
    expect(general.compareDocumentPosition(profileTrigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: t("generation_offer") })).toBeNull();
    await waitFor(() => expect(profileTrigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(profileTrigger);
    await user.click(await screen.findByRole("option", { name: profile.profile_name }));
    expect(await screen.findByText(summary)).toBeVisible();
    expect(screen.getByRole("button", { name: t("pdf_templates.professional") })).toBeVisible();
    expect(screen.queryByRole("button", { name: t("ai_edit.open") })).toBeNull();
    expect(requests.map(request => request.url)).toEqual([
      expect.stringMatching(/\/profiles$/), expect.stringMatching(/\/profiles\/.+$/), expect.stringMatching(/\/drafts\/from-profile$/),
    ]);
    expect(requests[2].input).toEqual({
      request_key: expect.any(String), profile_id: profile.id, profile_revision: profile.revision,
      language: expect.stringMatching(/^(es|en)$/),
    });

    await user.click(offer);
    const field = screen.getByRole("textbox", { name: new RegExp(t("generation_offer")) });
    await user.type(field, "Synthetic saved offer draft");
    await user.click(general);
    expect(screen.getByText(summary)).toBeVisible();
    await user.click(offer);
    expect(screen.getByRole("textbox", { name: new RegExp(t("generation_offer")) })).toHaveValue("Synthetic saved offer draft");
    expect(requests.filter(request => request.url?.endsWith("/drafts/from-profile"))).toHaveLength(1);
  });

  it("retains the selected profile and retries with the original idempotency key after a server failure", async () => {
    const { user, requests } = openGeneration("server");
    const profileTrigger = screen.getByRole("button", { name: t("generation_profile") });
    await waitFor(() => expect(profileTrigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(profileTrigger);
    await user.click(await screen.findByRole("option", { name: profile.profile_name }));
    await user.click(await screen.findByRole("button", { name: i18n.t("core:retry") }));
    expect(await screen.findByText(summary)).toBeVisible();
    expect(profileTrigger).toHaveTextContent(profile.profile_name);
    const attempts = requests.filter(request => request.url?.endsWith("/drafts/from-profile"));
    expect(attempts).toHaveLength(2);
    expect(attempts[1].input).toEqual(attempts[0].input);
  });

  it("loads and prepares the current profile revision after a concurrent profile change", async () => {
    const { user, requests } = openGeneration("outdated");
    const profileTrigger = screen.getByRole("button", { name: t("generation_profile") });
    await waitFor(() => expect(profileTrigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(profileTrigger);
    await user.click(await screen.findByRole("option", { name: profile.profile_name }));
    await user.click(await screen.findByRole("button", { name: i18n.t("core:retry") }));
    expect(await screen.findByText(summary)).toBeVisible();
    const attempts = requests.filter(request => request.url?.endsWith("/drafts/from-profile"));
    expect(attempts.map(request => request.input)).toEqual([
      expect.objectContaining({ profile_revision: profile.revision }),
      expect.objectContaining({ profile_revision: profile.revision + 1 }),
    ]);
  });
});
