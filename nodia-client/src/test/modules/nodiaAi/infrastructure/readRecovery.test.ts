import { QueryClient } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, expect, it, vi } from "vitest";
import { readNodiaAi, rememberNodiaAiRateLimit } from "../../../../modules/nodiaAi/infrastructure/readRecovery";

function rateLimit(headers: Record<string, string>) {
  return new AxiosError("Synthetic rate limit", "ERR_BAD_REQUEST", undefined, undefined, {
    config: { headers: new AxiosHeaders() }, status: 429, statusText: "Too Many Requests",
    data: null, headers: new AxiosHeaders(headers),
  });
}

afterEach(() => { vi.useRealTimers(); });

it("shares the longest deadline across reads in the same session and honors an extension during the pause", async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const scope = ["9", 1] as const;
  const signal = new AbortController().signal;
  const read = vi.fn(async () => "synthetic result");
  const now = Date.now();
  await expect(readNodiaAi(client, scope, signal, async () => {
    throw rateLimit({ "Retry-After": "3", "Retry-After-burst": "5" });
  })).rejects.toHaveProperty("response.status", 429);
  const waiting = readNodiaAi(client, scope, signal, read);
  await expect(readNodiaAi(client, ["9", 2], signal, read)).resolves.toBe("synthetic result");
  expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1_000);
  const date = new Date(now + 10_000).toUTCString();
  rememberNodiaAiRateLimit(client, scope, rateLimit({ "Retry-After": date }));
  await vi.advanceTimersByTimeAsync(Date.parse(date) - Date.now() - 1);
  expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  await expect(waiting).resolves.toBe("synthetic result");
  expect(read).toHaveBeenCalledTimes(2);
});

it("cancels a deferred GET when the observer leaves, even if the server supplied no usable delay", async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const client = new QueryClient();
  const scope = ["9", 1] as const;
  const read = vi.fn(async () => null);
  rememberNodiaAiRateLimit(client, scope, rateLimit({ "Retry-After": "unknown" }));
  const waiting = readNodiaAi(client, scope, controller.signal, read);
  const cancelled = expect(waiting).rejects.toHaveProperty("name", "AbortError");
  controller.abort();
  await cancelled;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(read).not.toHaveBeenCalled();
});
