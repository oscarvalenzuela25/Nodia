import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareTools } from "../../modules/workspace/offline/tools";

const asset = { path: "/assets/parser-12345678.js", integrity: "sha256-" + "a".repeat(43) + "=" };
const manifest = document.createElement("meta");
const register = vi.fn();
const fetchTool = vi.fn();
const remove = vi.fn();
const put = vi.fn();
const keys = vi.fn();
const current = "nodia-db-tools-v1-0123456789abcdef";
const older = [1, 2, 3].map((number) => "nodia-db-tools-v1-" + String(number).repeat(16));

beforeEach(() => {
  manifest.name = "nodia-tools";
  manifest.content = "0123456789abcdef";
  manifest.dataset.assets = JSON.stringify([asset]);
  document.head.append(manifest);
  const worker = { controller: { scriptURL: location.origin + "/offline.js" }, register };
  vi.stubGlobal("navigator", { serviceWorker: worker });
  vi.stubGlobal("fetch", fetchTool);
  keys.mockResolvedValue([]);
  vi.stubGlobal("caches", {
    open: async () => ({ keys, put }),
    keys: async () => ["other-app", ...older, current],
    delete: remove,
  });
});

afterEach(() => {
  manifest.remove();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shares preparation, ignores a cached URL and prunes only the oldest owned version after success", async () => {
  keys.mockResolvedValue([{ url: location.origin + asset.path }]);
  const first = prepareTools();
  await Promise.all([first, prepareTools()]);
  expect(register).toHaveBeenCalledTimes(1);
  expect(fetchTool).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledExactlyOnceWith(older[0]);
});

it("rejects HTML from SPA fallback and retries without losing the previous version", async () => {
  fetchTool.mockResolvedValueOnce(new Response("<html></html>", { headers: { "content-type": "text/html" } }));
  await expect(prepareTools()).rejects.toThrow();
  expect(put).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();

  const script = new Response("export {}", { headers: { "content-type": "text/javascript;charset=utf-8" } });
  fetchTool.mockResolvedValueOnce(script);
  await prepareTools();
  expect(fetchTool).toHaveBeenLastCalledWith(new URL(asset.path, location.origin), expect.objectContaining({
    mode: "same-origin", credentials: "omit", integrity: asset.integrity, redirect: "error", referrerPolicy: "no-referrer",
  }));
  expect(put).toHaveBeenCalledExactlyOnceWith(new URL(asset.path, location.origin), script);
});

it("rejects unrelated or unversioned resources before fetching them", async () => {
  for (const path of ["https://outside.invalid/a.js", "/gists/12345678", "/assets/tools.js", asset.path + "?shareId=test"]) {
    manifest.dataset.assets = JSON.stringify([{ ...asset, path }]);
    await expect(prepareTools()).rejects.toThrow();
  }
  expect(fetchTool).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});

it("does not report readiness when caching fails or control of the tab times out", async () => {
  fetchTool.mockResolvedValue(new Response("", { headers: { "content-type": "application/javascript" } }));
  put.mockRejectedValueOnce(new DOMException("Full", "QuotaExceededError"));
  await expect(prepareTools()).rejects.toMatchObject({ name: "QuotaExceededError" });
  vi.useFakeTimers();
  register.mockReturnValueOnce(new Promise(() => {}));
  const check = expect(prepareTools()).rejects.toMatchObject({ name: "AbortError" });
  await vi.advanceTimersByTimeAsync(30_000);
  await check;
  expect(vi.getTimerCount()).toBe(0);
});
