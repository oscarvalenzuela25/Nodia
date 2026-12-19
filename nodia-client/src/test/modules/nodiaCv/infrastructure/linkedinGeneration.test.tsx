import { webcrypto } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../config/api";
import { apiPath } from "../../../../config/apiPath";
import useAuthStore from "../../../../store/authStore";
import { linkedInFormValues } from "../../../../modules/nodiaCv/components/CvLinkedInContentDialog/draft";
import { mergeLinkedInGenerationDraft } from "../../../../modules/nodiaCv/components/CvLinkedInContentDialog/generationDraft";
import type { LinkedInContent } from "../../../../modules/nodiaCv/infrastructure/linkedinContentSchema";
import {
  linkedInResultCount, linkedInTargetHash, linkedinGenerationReceipt, validLinkedInResult,
  type LinkedInGenerationInput,
} from "../../../../modules/nodiaCv/infrastructure/linkedinGenerationSchema";
import { useLinkedInGeneration } from "../../../../modules/nodiaCv/infrastructure/useLinkedInGeneration";

vi.mock("../../../../config/api", () => ({ mainInstance: { get: vi.fn(), post: vi.fn() } }));

const profileId = "00000000-0000-4000-8000-000000000010";
const sessionId = "00000000-0000-4000-8000-000000000020";
const path = apiPath(`/nodia-cv/profiles/${profileId}/linkedin-generations`);
const intent = {
  request_key: "00000000-0000-4000-8000-000000000030",
  profile_revision: 2,
  language: "en",
  target: "headline",
  base_target_sha256: "a".repeat(64),
  selection: { connection_id: "12", mode: "agentic", model_id: "fixture", effort_id: "medium" },
  include_profile: true,
  prompt_mode: "default",
  default_prompt_version: "linkedin-headline.v1",
} satisfies LinkedInGenerationInput;
const receipt = {
  ...intent,
  id: "00000000-0000-4000-8000-000000000040",
  profile_id: profileId,
  source_language: "es",
  state: "ready",
  about_link: null,
  value: "Platform engineer | TypeScript and APIs",
  error_code: null,
  created_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 60_000).toISOString(),
};

function deferredResponse() {
  let resolve!: (value: { data: typeof receipt }) => void;
  const promise = new Promise<{ data: typeof receipt }>(accept => { resolve = accept; });
  return { promise, resolve };
}

let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function open() {
  return renderHook(() => useLinkedInGeneration(profileId, "headline", "en"), { wrapper: Wrapper });
}

function missingReceipt() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("Not found", undefined, config, undefined, {
    status: 404, statusText: "Not found", headers: {}, config, data: { message: "Not found" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("crypto", webcrypto);
  sessionStorage.clear();
  client = new QueryClient();
  const claims = btoa(JSON.stringify({ sub: "42", sid: sessionId, token_use: "access" })).replace(/=+$/, "");
  useAuthStore.setState({
    user: { id: "42", name: "Fixture" }, token: `fixture.${claims}.fixture`, sessionVersion: 4,
    sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 120_000,
  });
});

afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
});

it("recovers a lost admission using the same key after a temporary 404 and remount", async () => {
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: null }).mockRejectedValueOnce(missingReceipt());
  vi.mocked(mainInstance.post).mockRejectedValueOnce(new AxiosError("Transport interrupted"));
  const view = open();
  await waitFor(() => expect(view.result.current.pending).toBe(false));

  await act(async () => {
    await Promise.all([
      view.result.current.generate(intent, vi.fn()),
      view.result.current.generate(intent, vi.fn()),
    ]);
  });
  expect(view.result.current).toMatchObject({ uncertain: true, pending: false, result: null });
  expect(mainInstance.post).toHaveBeenCalledExactlyOnceWith(path, intent, expect.objectContaining({
    expectedAuthSessionVersion: 4, retryUnauthorized: false,
  }));
  expect(mainInstance.get).toHaveBeenNthCalledWith(2, `${path}/requests/${intent.request_key}`,
    expect.objectContaining({ expectedAuthSessionVersion: 4 }));

  view.unmount();
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: receipt });
  const recovered = open();
  await waitFor(() => expect(recovered.result.current.result?.value).toBe(receipt.value));
  expect(mainInstance.get).toHaveBeenNthCalledWith(3, `${path}/requests/${intent.request_key}`,
    expect.objectContaining({ expectedAuthSessionVersion: 4 }));
  expect(mainInstance.post).toHaveBeenCalledTimes(1);
});

it("blocks a second dispatch during admission and unlocks the same dialog when a ready receipt arrives", async () => {
  const response = deferredResponse();
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: null });
  vi.mocked(mainInstance.post).mockReturnValueOnce(response.promise);
  const view = open();
  await waitFor(() => expect(view.result.current.pending).toBe(false));

  let submission: Promise<void> | undefined;
  act(() => { submission = view.result.current.generate(intent, vi.fn()); });
  await waitFor(() => expect(view.result.current.activity).toBe("generating"));
  await act(async () => { await view.result.current.generate(intent, vi.fn()); });
  expect(mainInstance.post).toHaveBeenCalledTimes(1);
  await act(async () => { response.resolve({ data: receipt }); await submission; });
  expect(view.result.current).toMatchObject({ pending: false, result: { value: receipt.value } });
});

it("aborts the observed result when the authenticated session changes", async () => {
  const response = deferredResponse();
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: null });
  vi.mocked(mainInstance.post).mockReturnValueOnce(response.promise);
  const view = open();
  await waitFor(() => expect(view.result.current.pending).toBe(false));

  let submission: Promise<void> | undefined;
  act(() => { submission = view.result.current.generate(intent, vi.fn()); });
  await waitFor(() => expect(mainInstance.post).toHaveBeenCalledTimes(1));
  const signal = vi.mocked(mainInstance.post).mock.calls[0][2]?.signal;
  act(() => useAuthStore.setState({ user: null, token: null, sessionVersion: 5, sessionStatus: "anonymous" }));
  await act(async () => { response.resolve({ data: receipt }); await submission; });
  expect(signal?.aborted).toBe(true);
  expect(view.result.current.result).toBeNull();
});

it("keeps a previous ready result when a new generation fails", async () => {
  const next = { ...intent, request_key: "00000000-0000-4000-8000-000000000050" };
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: receipt });
  vi.mocked(mainInstance.post).mockResolvedValueOnce({
    data: { ...receipt, ...next, state: "failed", value: null, error_code: "linkedin_insufficient_evidence" },
  });
  const view = open();
  await waitFor(() => expect(view.result.current.result?.value).toBe(receipt.value));
  await act(async () => { await view.result.current.generate(next, vi.fn()); });
  expect(view.result.current).toMatchObject({
    result: { id: receipt.id, value: receipt.value }, uncertain: false,
    failure: { kind: "receipt", code: "linkedin_insufficient_evidence" },
  });
});

it("rejects malformed ready receipts and counts the private link in the About result", () => {
  const link = { label: "Portfolio", url: "https://example.test" };
  expect(linkedinGenerationReceipt.safeParse(receipt).success).toBe(true);
  expect(linkedinGenerationReceipt.safeParse({ ...receipt, value: "<em>Engineer</em>" }).success).toBe(false);
  expect(linkedinGenerationReceipt.safeParse({ ...receipt, state: "unknown" }).success).toBe(false);
  const text = "a".repeat(2600 - linkedInResultCount("about", "a", link) + 1);
  expect(validLinkedInResult("about", text, link)).toBe(true);
  expect(validLinkedInResult("about", text + "a", link)).toBe(false);
});

it("distinguishes changes to About link identity while normalizing draft whitespace", async () => {
  const link = { label: "Portfolio", url: "https://example.test" };
  const original = await linkedInTargetHash({ value: " Engineer\r\nBuilds APIs ", link });
  expect(original).toBe(await linkedInTargetHash({ value: "Engineer\nBuilds APIs", link }));
  expect(original).not.toBe(await linkedInTargetHash({ value: "Engineer\nBuilds APIs", link: { ...link, label: "Website" } }));
});

it("preserves independently edited fields and detects overlapping edits before rebasing", () => {
  const base = {
    profile_id: profileId, profile_revision: 2, primary_language: "es", revision: 1,
    variants: {
      es: { headline: "Original headline", about: "Original About", reviewed_profile_revision: 2 },
    },
  } satisfies LinkedInContent;
  const draft = linkedInFormValues(base);
  draft.variants.es.headline = "Local headline";
  const updated = {
    ...base, revision: 2, variants: { es: { ...base.variants.es, about: "Remote About" } },
  };
  expect(mergeLinkedInGenerationDraft(draft, base, updated)?.variants.es)
    .toMatchObject({ headline: "Local headline", about: "Remote About" });
  updated.variants.es.headline = "Remote headline";
  expect(mergeLinkedInGenerationDraft(draft, base, updated)).toBeNull();
});
