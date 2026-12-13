import { useEffect, type PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sileo } from "sileo";
import { readDemoWorkspace, saveDemoShortcut } from "../../demo/demoStorage";
import { connectDemoQuerySync } from "../../demo/demoQuerySync";
import useDemoWorkspace from "../../demo/useDemoWorkspace";
import useAuthStore from "../../store/authStore";

vi.mock("../../demo/demoStorage", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../demo/demoStorage")>(),
  readDemoWorkspace: vi.fn(),
  saveDemoShortcut: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));

const initial = { shortcutKey: "nodia_teacher", revision: "a".repeat(32) };
const changed = { shortcutKey: "notifications", revision: "b".repeat(32) };
const read = vi.mocked(readDemoWorkspace);
const save = vi.mocked(saveDemoShortcut);
let client: QueryClient;

function openWorkspace() {
  function DemoWorkspaceTestRoot({ children }: PropsWithChildren) {
    useEffect(() => connectDemoQuerySync(client), []);
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return renderHook(() => useDemoWorkspace(), {
    wrapper: DemoWorkspaceTestRoot,
  });
}

beforeEach(() => {
  vi.stubEnv("VITE_DEMO_MODE", "true");
  vi.stubGlobal("BroadcastChannel", undefined);
  useAuthStore.getState().logout();
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  read.mockResolvedValue(initial);
});

afterEach(() => {
  onlineManager.setOnline(true);
  useAuthStore.getState().logout();
  client.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("saves locally while offline and ignores a second submit until commit", async () => {
  onlineManager.setOnline(false);
  let commit: (() => void) | undefined;
  save.mockImplementation(() => new Promise(resolve => {
    commit = () => { read.mockResolvedValue(changed); resolve(changed); };
  }));
  const { result } = openWorkspace();
  await waitFor(() => expect(result.current.workspace).toEqual(initial));

  let first: Promise<boolean> | undefined;
  act(() => { first = result.current.saveShortcut(changed.shortcutKey, initial.revision); });
  await waitFor(() => expect(commit).toBeDefined());
  await act(async () => expect(await result.current.saveShortcut("business", initial.revision)).toBe(false));
  expect(save).toHaveBeenCalledOnce();
  expect(sileo.success).not.toHaveBeenCalled();

  await act(async () => { commit?.(); expect(await first).toBe(true); });
  expect(result.current.workspace).toEqual(changed);
  expect(sileo.success).toHaveBeenCalledOnce();
});

it("refetches persisted data on focus when cross-tab messaging is unavailable", async () => {
  const { result } = openWorkspace();
  await waitFor(() => expect(result.current.workspace).toEqual(initial));
  read.mockResolvedValue(changed);

  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(result.current.workspace).toEqual(changed));
});

it("cancels a pending visitor write and suppresses its feedback when an account becomes active", async () => {
  save.mockImplementation((_key, _revision, signal) => new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const { result } = openWorkspace();
  await waitFor(() => expect(result.current.workspace).toEqual(initial));

  let first: Promise<boolean> | undefined;
  act(() => { first = result.current.saveShortcut(changed.shortcutKey, initial.revision); });
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  await act(async () => {
    useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "demo-storage-test", name: "Fixture" } });
    expect(await first).toBe(false);
  });

  expect(save.mock.calls[0][2]?.aborted).toBe(true);
  expect(result.current.workspace).toBeUndefined();
  expect(sileo.success).not.toHaveBeenCalled();
  expect(sileo.error).not.toHaveBeenCalled();
});
