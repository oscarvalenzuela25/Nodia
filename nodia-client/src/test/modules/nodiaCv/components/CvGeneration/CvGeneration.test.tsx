import { webcrypto } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvGeneration from "../../../../../modules/nodiaCv/components/CvGeneration/CvGeneration";
import type { CvGenerationInput } from "../../../../../modules/nodiaCv/infrastructure/generationSchema";
import { cvAddProfileLanguage, cvProfileForLanguage } from "../../../../../modules/nodiaCv/infrastructure/profileLocales";
import { emptyProfile, profileEditorValues, profileRecordSchema } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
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
  vi.stubGlobal("crypto", webcrypto);
  window.sessionStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useAuthStore.setState({
    user: { id: "42", name: "Synthetic owner" }, token: "synthetic", sessionVersion: 1,
    sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60_000,
  });
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  vi.unstubAllGlobals();
  mainInstance.defaults.adapter = defaultAdapter;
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
  return { user: mountGeneration(adapter), requests };
}

function mountGeneration(adapter: AxiosAdapter) {
  mainInstance.defaults.adapter = adapter;
  const router = createMemoryRouter([{ path: "/", element: <CvGeneration active
    onCreateProfile={vi.fn()} onDenial={vi.fn()} onOpenVersions={vi.fn()} /> }]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return userEvent.setup();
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

describe("Bilingual offer admission", () => {
  it.each(["manual", "json"] as const)("recovers a late Spanish receipt and sends only the remaining language (%s)", async (source) => {
    const form = profileEditorValues(profileRecordSchema.parse(profile));
    const bilingual = profileRecordSchema.parse({ ...profile, ...cvAddProfileLanguage(form, "en") });
    const selection = { connection_id: "53", mode: "api_key", model_id: "fixture-model", effort_id: "medium" } as const;
    const receiptIds = { es: "79c98259-dc85-4e88-b60d-16e858957a09", en: "0eb97453-0027-44fa-bb0b-a48564869fc8" };
    const attempts: CvGenerationInput[] = [];
    const lookups: string[] = [];
    let spanishCommitted = false;
    const receipt = (input: CvGenerationInput) => ({
      ...draft,
      kind: "offer",
      id: receiptIds[input.language],
      language: input.language,
      selection: input.selection,
      vacancy_title: input.vacancy_title || null,
      vacancy_company: input.vacancy_company || null,
      expires_at: new Date(Date.now() + 120_000).toISOString(),
      draft: { ...draft.draft, locale: input.language },
    });

    const adapter: AxiosAdapter = async config => {
      const url = config.url;
      const ok = (data: unknown) => ({ config, data, headers: new AxiosHeaders(), status: 200, statusText: "OK" });
      if (url?.endsWith("/profiles")) return ok({ items: [bilingual], page: 1, page_size: 10, total: 1 });
      if (url?.endsWith(`/profiles/${profile.id}`)) return ok(bilingual);
      if (url?.endsWith("/ai-selection/catalog")) return ok({
        items: [{
          connection_id: selection.connection_id, label: "Fixture connection", provider_key: "synthetic", is_active: true,
          default_mode: selection.mode,
          modes: [{
            mode: selection.mode, configuration: "configured", authentication: "unknown", inference: "unknown",
            tools: "unknown", observed_at: null, block_reason: null, configured_selection: selection,
            cv_transport: "available",
            models: [{ model_id: selection.model_id, label: "Fixture model", efforts: [{ effort_id: "medium", label: "Medium" }] }],
          }],
        }],
        next_cursor: null,
      });
      if (url?.endsWith("/ai-selection/eligibility")) return ok({
        selection, eligible: true, configured: true, qualified: false, reason_code: "available", checked_at: null,
      });
      if (config.method === "post" && url?.endsWith("/generations")) {
        const input = JSON.parse(config.data) as CvGenerationInput;
        attempts.push(input);
        if (attempts.length === 1) throw new AxiosError("Fixture timeout", "ECONNABORTED", config);
        return ok(receipt(input));
      }
      if (url?.includes("/generations/requests/")) {
        const key = url.split("/").at(-1) ?? "";
        lookups.push(key);
        const attempt = attempts.find(input => input.request_key === key);
        if (!attempt || (attempt.language === "es" && !spanishCommitted)) {
          throw new AxiosError("Fixture missing receipt", undefined, config, undefined, {
            config, status: 404, statusText: "Not found", headers: {},
            data: { message: "nodiaCv:generation_not_found" },
          });
        }
        return ok({
          ...receipt(attempt),
          recovery: { offer_text: attempt.offer_text, profile: cvProfileForLanguage(bilingual, attempt.language) },
        });
      }
      const status = attempts.find(input => url?.endsWith(`/generations/${receiptIds[input.language]}`));
      if (status) return ok(receipt(status));
      throw new Error(`Unexpected CV request: ${url}`);
    };

    const user = mountGeneration(adapter);
    await user.click(screen.getByRole("button", { name: t("generation_mode_offer") }));
    const profileTrigger = screen.getByRole("button", { name: t("generation_profile") });
    await waitFor(() => expect(profileTrigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(profileTrigger);
    await user.click(await screen.findByRole("option", { name: profile.profile_name }));
    await user.click(await screen.findByRole("button", { name: t("generation_language") }));
    await user.click(await screen.findByRole("option", { name: t("generation_both_languages") }));
    const manualField = () => screen.getByRole("textbox", { name: new RegExp(t("generation_offer")) });
    const manualOffer = "Synthetic job posting";
    const jsonData = { title: "Platform Developer", company: "Example Co", technologies: ["TypeScript"] };
    const selectSource = (format: "manual" | "json") => user.click(within(
      screen.getByRole("group", { name: t("generation_offer_source.label") }),
    ).getByRole("button", { name: t(`generation_offer_source.${format}`) }));
    const jsonField = () => screen.getByRole("textbox", { name: t("generation_offer_json.paste") });
    await user.type(manualField(), manualOffer);
    if (source === "json") {
      await selectSource("json");
      expect(screen.queryByRole("textbox", { name: new RegExp(t("generation_offer")) })).toBeNull();
      await user.click(jsonField());
      await user.paste(JSON.stringify({ ...jsonData, technologies: [] }));
      await selectSource("manual");
      expect(manualField()).toHaveValue(manualOffer);
      await selectSource("json");
      expect(jsonField()).toHaveValue(JSON.stringify({ ...jsonData, technologies: [] }));
    }

    const selector = screen.getByRole("button", { name: t("model_selector.title") });
    await waitFor(() => expect(selector).toBeEnabled());
    await user.click(selector);
    await user.click(screen.getByRole("button", { name: i18n.t("nodiaAi:configuration.connection") }));
    await user.click(await screen.findByRole("option", { name: "Fixture connection" }));
    const apply = screen.getByRole("button", { name: i18n.t("nodiaAi:configuration.apply") });
    await waitFor(() => expect(apply).toBeEnabled());
    await user.click(apply);

    const generate = screen.getByRole("button", { name: t("generation_start") });
    if (source === "json") {
      expect(generate).toBeDisabled();
      expect(attempts).toEqual([]);
      await user.clear(jsonField());
      await user.paste(JSON.stringify({ ...jsonData, english_level: "B2", salary: 0 }, null, 2));
    }
    await waitFor(() => expect(generate).toBeEnabled());
    await user.click(generate);
    expect(await screen.findByText(t("generation_admission_uncertain"))).toBeVisible();
    const languages = screen.getByRole("group", { name: t("generation_preview_language") });
    await user.click(within(languages).getByRole("button", { name: t("document_language.en") }));
    expect(lookups).toEqual([]);
    expect(attempts.map(input => input.language)).toEqual(["es"]);
    expect(generate).toBeDisabled();

    await user.click(screen.getByRole("button", { name: t("generation_recover") }));
    expect(await screen.findByText(t("generation_receipt_missing"))).toBeVisible();
    expect(lookups).toEqual([attempts[0].request_key]);
    spanishCommitted = true;
    await user.click(screen.getByRole("button", { name: t("generation_recover") }));
    await waitFor(() => expect(generate).toBeEnabled());
    expect(attempts.map(input => input.language)).toEqual(["es"]);

    await user.click(generate);
    const preview = screen.getByRole("region", { name: t("generation_preview") });
    await waitFor(() => expect(preview).toHaveAttribute("data-cv-preview-draft", receiptIds.en));
    expect(screen.queryByText(t("generation_waiting_for_languages"))).not.toBeInTheDocument();
    const transmitted = source === "json"
      ? { vacancy_title: jsonData.title, vacancy_company: jsonData.company, offer_text: JSON.stringify(jsonData) }
      : { vacancy_title: "", vacancy_company: "", offer_text: manualOffer };
    expect(attempts).toEqual((["es", "en"] as const).map(language => ({
      ...transmitted, language, selection, request_key: expect.any(String), profile_id: profile.id, profile_revision: profile.revision,
    })));
    expect(attempts[0].request_key).not.toBe(attempts[1].request_key);
  });
});
