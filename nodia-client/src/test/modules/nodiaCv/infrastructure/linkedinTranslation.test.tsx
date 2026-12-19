import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../config/api";
import { apiPath } from "../../../../config/apiPath";
import useAuthStore from "../../../../store/authStore";
import {
  linkedinTranslationInput, linkedinTranslationReceipt, linkedInTranslationReceiptMatches, type LinkedInTranslationInput,
} from "../../../../modules/nodiaCv/infrastructure/linkedinTranslationSchema";
import { useLinkedInTranslation } from "../../../../modules/nodiaCv/infrastructure/useLinkedInTranslation";

vi.mock("../../../../config/api", () => ({ mainInstance: { get: vi.fn(), post: vi.fn() } }));

const profile = "00000000-0000-4000-8000-000000000010";
const path = apiPath(`/nodia-cv/profiles/${profile}/linkedin-translations`);
const command = {
  request_key: "00000000-0000-4000-8000-000000000030",
  profile_revision: 2,
  content_revision: 0,
  source_language: "es",
  base_draft_sha256: "a".repeat(64),
  selection: { connection_id: "12", mode: "agentic", model_id: "fixture", effort_id: "medium" },
  source: { headline: "Ingeniera de plataformas", about_link: { label: "Portafolio", url: "https://example.com/es" } },
} satisfies LinkedInTranslationInput;
const { source, ...metadata } = command;
const response = {
  ...metadata,
  id: "00000000-0000-4000-8000-000000000040",
  profile_id: profile,
  language: "en",
  state: "ready",
  result: { headline: "Platform engineer", about_link: { label: "Portfolio", url: source.about_link.url } },
  error_code: null,
  created_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 120_000).toISOString(),
};

let queryClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function open(enabled = true) {
  return renderHook(() => useLinkedInTranslation(profile, enabled), { wrapper: Wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  queryClient = new QueryClient();
  const claims = btoa(JSON.stringify({ sub: "42", sid: "00000000-0000-4000-8000-000000000020", token_use: "access" })).replace(/=+$/, "");
  useAuthStore.setState({
    user: { id: "42", name: "Fixture" }, token: `fixture.${claims}.fixture`, sessionVersion: 4,
    sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 120_000,
  });
});

afterEach(() => {
  queryClient.clear();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
});

it("validates partial drafts, the expected language, the original URL and literal LinkedIn text", () => {
  expect(linkedinTranslationInput.safeParse({ ...command, source: { about: " Diseño APIs. " } }).success).toBe(true);
  expect(linkedinTranslationInput.safeParse({ ...command, source: { headline: " " } }).success).toBe(false);
  expect(linkedinTranslationInput.safeParse({ ...command, source: { about: "a".repeat(2_600), about_link: source.about_link } }).success).toBe(false);
  const valid = linkedinTranslationReceipt.parse(response);
  expect(linkedInTranslationReceiptMatches(valid, command)).toBe(true);
  expect(linkedInTranslationReceiptMatches(valid, { ...command, source: { about: "Otro campo" } })).toBe(false);
  expect(linkedInTranslationReceiptMatches(valid, {
    ...command, source: { ...source, about_link: { ...source.about_link, url: "https://example.com/otro" } },
  })).toBe(false);
  expect(linkedinTranslationReceipt.safeParse({ ...response, language: "es" }).success).toBe(false);
  expect(linkedinTranslationReceipt.safeParse({ ...response, result: { headline: "<b>Engineer</b>" } }).success).toBe(false);
});

it("sends no request in demo or after losing the authenticated session", async () => {
  const demo = open(false);
  await act(async () => { await demo.result.current.translate(command); });
  demo.unmount();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
  const loggedOut = open();
  await act(async () => { await loggedOut.result.current.translate(command); });
  expect(mainInstance.get).not.toHaveBeenCalled();
  expect(mainInstance.post).not.toHaveBeenCalled();
});

it("locks during admission and discards an arriving result after logout", async () => {
  let finish!: (response: { data: unknown }) => void;
  vi.mocked(mainInstance.post).mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const view = open();
  await waitFor(() => expect(view.result.current.pending).toBe(false));
  let request!: Promise<void>;
  act(() => { request = view.result.current.translate(command); });
  await waitFor(() => expect(view.result.current.activity).toBe("translating"));
  await act(async () => { await view.result.current.translate(command); });
  expect(mainInstance.post).toHaveBeenCalledExactlyOnceWith(path, command, expect.objectContaining({
    expectedAuthSessionVersion: 4, retryUnauthorized: false,
  }));
  const signal = vi.mocked(mainInstance.post).mock.calls[0][2]?.signal;
  act(() => useAuthStore.setState({ user: null, token: null, sessionVersion: 5, sessionStatus: "anonymous" }));
  await act(async () => { finish({ data: response }); await request; });
  expect(signal?.aborted).toBe(true);
  expect(view.result.current).toMatchObject({ pending: false, result: null });
});

it("observes a lost response by the original key and consumes it once", async () => {
  const config = { headers: new AxiosHeaders() };
  vi.mocked(mainInstance.post).mockRejectedValueOnce(new AxiosError("Connection interrupted"));
  vi.mocked(mainInstance.get).mockRejectedValueOnce(new AxiosError("Not found", undefined, config, undefined, {
    status: 404, statusText: "Not found", headers: {}, config, data: {},
  })).mockResolvedValueOnce({ data: response });
  const view = open();
  await waitFor(() => expect(view.result.current.pending).toBe(false));
  expect(mainInstance.get).not.toHaveBeenCalled();
  await act(async () => { await view.result.current.translate(command); });
  expect(view.result.current).toMatchObject({ pending: false, uncertain: true, result: null });
  view.unmount();

  const recovered = open();
  await waitFor(() => expect(recovered.result.current.result?.result).toEqual(response.result));
  expect(mainInstance.get).toHaveBeenCalledTimes(2);
  expect(mainInstance.get).toHaveBeenLastCalledWith(`${path}/requests/${command.request_key}`,
    expect.objectContaining({ expectedAuthSessionVersion: 4 }));
  expect(mainInstance.post).toHaveBeenCalledTimes(1);
  act(() => recovered.result.current.markApplied(recovered.result.current.result!));
  recovered.unmount();

  const reopened = open();
  await waitFor(() => expect(reopened.result.current.pending).toBe(false));
  expect(reopened.result.current.result).toBeNull();
  expect(mainInstance.get).toHaveBeenCalledTimes(2);
});
