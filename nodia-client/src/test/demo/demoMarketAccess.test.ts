import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { canUseDemoMarketData, openDemoMarketAccess } from "../../demo/demoMarketAccess";
import { readDemoRecord, writeDemoAggregate } from "../../demo/demoStorage";
import useAuthStore from "../../store/authStore";

const openDatabase = vi.fn(() => { throw new DOMException("Unavailable test storage", "SecurityError"); });

beforeEach(() => {
  vi.stubEnv("VITE_DEMO_MODE", "true");
  openDatabase.mockClear();
  vi.stubGlobal("indexedDB", { open: openDatabase });
  useAuthStore.getState().logout();
});

afterEach(() => {
  useAuthStore.getState().logout();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps visitor businesses accessible only in the explicit Market route after signing in", async () => {
  useAuthStore.getState().login({
    token: "isolated-test-session",
    user: { id: "ordinary-user", name: "Account name" },
    expiresAt: Date.now() + 60_000,
  });
  expect(canUseDemoMarketData()).toBe(false);
  await expect(readDemoRecord("businesses", "current")).rejects.toMatchObject({ name: "AbortError" });

  const market = openDemoMarketAccess();
  try {
    await expect(readDemoRecord("businesses", "current")).rejects.toMatchObject({ code: "unavailable" });
    await expect(writeDemoAggregate("businesses", () => ({ data: ["Local business"], result: undefined })))
      .rejects.toMatchObject({ code: "unavailable" });
    await expect(readDemoRecord("personalFinance", "current")).rejects.toMatchObject({ name: "AbortError" });
    await expect(writeDemoAggregate("rentals", () => ({ data: [], result: undefined })))
      .rejects.toMatchObject({ name: "AbortError" });
  } finally {
    market.close();
  }
  await expect(readDemoRecord("businesses", "current")).rejects.toMatchObject({ name: "AbortError" });
  expect(openDatabase).toHaveBeenCalledTimes(2);
});

it("aborts work from a previous context and refuses restoration and unavailable sessions", async () => {
  vi.stubGlobal("indexedDB", { open: vi.fn(() => ({})) });
  const visitor = openDemoMarketAccess();
  const pending = readDemoRecord("businesses", "current");
  useAuthStore.getState().setSessionStatus("restoring");
  expect(visitor.signal.aborted).toBe(true);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(openDemoMarketAccess().signal.aborted).toBe(true);

  useAuthStore.getState().setSessionStatus("unavailable");
  expect(openDemoMarketAccess().signal.aborted).toBe(true);
});
