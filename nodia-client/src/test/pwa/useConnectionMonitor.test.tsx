import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectionMonitor } from "../../pwa/connectionMonitor";
import { useConnectionMonitor } from "../../pwa/useConnectionStatus";
import useAuthStore from "../../store/authStore";

afterEach(() => {
  connectionMonitor.cancelRetry();
  connectionMonitor.browserOnline();
  useAuthStore.getState().setSessionStatus("anonymous");
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("connection monitoring on reconnect", () => {
  it("uses only browser reachability for an anonymous demo", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    const fetch = vi.fn().mockResolvedValue(new Response("Hello World!"));
    vi.stubGlobal("fetch", fetch);
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderHook(useConnectionMonitor);
    expect(connectionMonitor.getSnapshot().status).toBe("offline");

    online.mockReturnValue(true);
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();

    expect(connectionMonitor.getSnapshot()).toEqual({ status: "available", checking: false });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("cancels a pending account probe on entry to the demo", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    useAuthStore.getState().setSessionStatus("authenticated");
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    let respond!: (response: Response) => void;
    const stalled = new Promise<Response>(resolve => { respond = resolve; });
    const fetch = vi.fn<typeof globalThis.fetch>().mockReturnValue(stalled);
    vi.stubGlobal("fetch", fetch);
    renderHook(useConnectionMonitor);

    online.mockReturnValue(true);
    window.dispatchEvent(new Event("online"));
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    const signal = fetch.mock.calls[0]?.[1]?.signal;

    useAuthStore.getState().setSessionStatus("anonymous");
    expect(signal?.aborted).toBe(true);
    respond(new Response("Hello World!"));
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();

    expect(fetch).toHaveBeenCalledOnce();
    expect(connectionMonitor.getSnapshot()).toEqual({ status: "available", checking: false });
  });
});
