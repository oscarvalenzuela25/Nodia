import type { QueryClient } from "@tanstack/react-query";
import { AxiosHeaders, isAxiosError } from "axios";

export type NodiaAiSessionScope = readonly [string | null, number];

// Local pause for a rate-limit response without a usable server hint.
const READ_BACKOFF_MS = 2_000;
const MAX_TIMER_MS = 2_147_483_647;
const deadlines = new WeakMap<QueryClient, Map<string, number>>();

export const isNodiaAiRateLimited = (error: unknown): boolean =>
  isAxiosError(error) && error.response?.status === 429;

function parseRetryAfter(value: unknown, now: number): number {
  if (typeof value !== "string" && typeof value !== "number") return 0;
  const text = String(value).trim();
  if (!text) return 0;
  const delay = /^\d+$/.test(text) ? Number(text) * 1000 : Date.parse(text) - now;
  return Number.isSafeInteger(delay) && delay > 0 ? delay : 0;
}

function retryAfter(error: unknown, now: number): number {
  if (!isAxiosError(error) || error.response?.status !== 429) return 0;
  const headers = error.response.headers;
  const getHeader = (name: string): unknown => headers instanceof AxiosHeaders ? headers.get(name)
    : Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];
  return Math.max(
    parseRetryAfter(getHeader("retry-after"), now),
    parseRetryAfter(getHeader("retry-after-burst"), now),
  ) || READ_BACKOFF_MS;
}

export function rememberNodiaAiRateLimit(client: QueryClient, scope: NodiaAiSessionScope, error: unknown) {
  const now = Date.now();
  const delay = retryAfter(error, now);
  if (!delay) return;
  const active = deadlines.get(client) ?? new Map<string, number>();
  const key = JSON.stringify(scope);
  for (const [id, deadline] of active) {
    if (deadline <= now) active.delete(id);
  }
  active.set(key, Math.max(active.get(key) ?? 0, now + delay));
  deadlines.set(client, active);
}

function waitForDelay(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, delay);
    signal.addEventListener("abort", cancel, { once: true });
  });
}

/** Pause related readers together. Navigation cancels a pending read in this window. */
export async function readNodiaAi<T>(
  client: QueryClient,
  scope: NodiaAiSessionScope,
  signal: AbortSignal,
  read: () => Promise<T>,
): Promise<T> {
  const key = JSON.stringify(scope);
  for (;;) {
    signal.throwIfAborted();
    const remaining = (deadlines.get(client)?.get(key) ?? 0) - Date.now();
    if (remaining <= 0) break;
    await waitForDelay(Math.min(remaining, MAX_TIMER_MS), signal);
  }
  try {
    return await read();
  } catch (error) {
    if (!signal.aborted) rememberNodiaAiRateLimit(client, scope, error);
    throw error;
  }
}

// Only observers of idempotent GETs opt into this single recovery attempt.
// Each query still passes through the shared deadline, including manual reads.
export const nodiaAiReadRecovery = {
  retry: (failureCount: number, error: unknown) => failureCount === 0 && isNodiaAiRateLimited(error),
  retryDelay: 0,
};
