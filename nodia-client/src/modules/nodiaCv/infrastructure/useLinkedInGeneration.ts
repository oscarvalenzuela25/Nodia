import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../config/httpFeedback";
import useAuthStore, { browserSessionIdentity } from "../../../store/authStore";
import i18n from "../../../translate";
import { linkedInGenerationSession, readLinkedInGeneration, startLinkedInGeneration } from "./linkedinGeneration";
import {
  linkedInActive, linkedInReceiptMatches,
  type LinkedInGenerationInput, type LinkedInGenerationReceipt, type LinkedInGenerationTarget,
} from "./linkedinGenerationSchema";
import { profileWriteMayHaveCommitted } from "./profileWriteFeedback";
import { useProfileScope } from "./profiles";
import type { CvContentLanguage } from "./profileSchema";

const pollDelay = 1_000;
// The shared CV receipt store retains an admitted request for 24 hours.
const unobservedReceiptLifetime = 24 * 60 * 60 * 1_000;

type Pointer = { key: string; expires: number; applied?: true };
type QueryError = { kind: "request"; error: unknown } | { kind: "receipt"; code: string | null };
type Run = (signal: AbortSignal) => Promise<void>;
type Activity = "checking" | "generating" | null;

function receiptPointer(storageKey: string | null): Pointer | null {
  if (!storageKey) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (typeof saved?.key === "string" && /^[\da-f-]{36}$/i.test(saved.key) && Number.isFinite(saved.expires)) {
      return { key: saved.key, expires: saved.expires, ...(saved.applied === true ? { applied: true } : {}) };
    }
  } catch { /* Receipt discovery remains available without optional browser storage. */ }
  return null;
}

function storePointer(storageKey: string | null, pointer: Pointer | null) {
  if (!storageKey) return;
  try {
    if (pointer) sessionStorage.setItem(storageKey, JSON.stringify(pointer));
    else sessionStorage.removeItem(storageKey);
  } catch { /* The in-memory pointer remains available. */ }
}

function waitForReceipt(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, pollDelay);
    signal.addEventListener("abort", finish, { once: true });
  });
}

function status(error: unknown) {
  return isAxiosError(error) ? error.response?.status : undefined;
}

function missing(error: unknown) {
  return status(error) === 404;
}

export function linkedInPromptChanged(error: unknown) {
  return isAxiosError(error) && error.response?.data?.message === "nodiaCv:linkedin_prompt_changed";
}

export function linkedInGenerationErrorMessage(error: QueryError) {
  if (error.kind === "request") return getHttpErrorMessage(error.error);
  const key = error.code?.startsWith("nodiaCv:") ? error.code : `nodiaCv:${error.code ?? ""}`;
  return i18n.exists(key) ? i18n.t(key) : i18n.t("nodiaCv:linkedin_ai.failed");
}

export function useLinkedInGeneration(profileId: string, target: LinkedInGenerationTarget, locale: CvContentLanguage) {
  const { scope: [, owner, version], active } = useProfileScope();
  const sid = useAuthStore(state => browserSessionIdentity(state)?.sessionId);
  const storageKey = sid && owner ? `nodia.cv.linkedin:${owner}:${sid}:${profileId}` : null;
  const controller = useRef<AbortController | null>(null);
  const session = useCallback(() => linkedInGenerationSession(["nodiaCv", owner, version])
    && browserSessionIdentity(useAuthStore.getState())?.sessionId === sid, [owner, sid, version]);
  const [activity, setActivity] = useState<Activity>("checking");
  const [failure, setFailure] = useState<QueryError | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [result, setResult] = useState<LinkedInGenerationReceipt | null>(null);
  const pointer = useRef<Pointer | null>(null);
  const mutate = useMutation({
    mutationFn: ({ intent, signal }: { intent: LinkedInGenerationInput; signal: AbortSignal }) =>
      startLinkedInGeneration(profileId, intent, version, signal),
    networkMode: "always", retry: false, gcTime: 0,
  }).mutateAsync;
  const live = useCallback((signal: AbortSignal) => !signal.aborted && session(), [session]);

  const remember = useCallback((next: Pointer | null) => {
    pointer.current = next;
    storePointer(storageKey, next);
  }, [storageKey]);

  const run = useCallback(async (work: Run, next: NonNullable<Activity>) => {
    if (controller.current || !session()) return;
    const abort = new AbortController();
    controller.current = abort;
    setActivity(next);
    setFailure(null);
    try {
      await work(abort.signal);
    } catch (error) {
      if (!live(abort.signal)) return;
      const expires = pointer.current?.expires ?? 0;
      if (status(error) === 410 || (missing(error) && expires && expires <= Date.now())) {
        remember(null);
        setUncertain(false);
        setFailure({ kind: "receipt", code: "linkedin_ai.expired" });
        return;
      }
      setUncertain(Boolean(pointer.current && !pointer.current.applied));
      setFailure({ kind: "request", error });
      notifyHttpError(error);
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        if (live(abort.signal)) setActivity(null);
      }
    }
  }, [live, remember, session]);

  const observe = useCallback(async (
    first: LinkedInGenerationReceipt | null,
    signal: AbortSignal,
    options: { intent?: LinkedInGenerationInput; announce?: boolean } = {},
  ) => {
    let receipt = first;
    let announce = options.announce;
    while (receipt && live(signal)) {
      if (options.intent && !linkedInReceiptMatches(receipt, options.intent)) {
        throw new Error("Unexpected LinkedIn generation after observation");
      }
      const expires = Date.parse(receipt.expires_at);
      const applied = pointer.current?.applied && pointer.current.key === receipt.request_key;
      if (receipt.state === "expired" || expires <= Date.now()) {
        remember(null);
        setUncertain(false);
        setFailure({ kind: "receipt", code: "linkedin_ai.expired" });
        return;
      }
      if (linkedInActive(receipt)) {
        setActivity("generating");
        remember({ key: receipt.request_key, expires });
        announce = true;
        await waitForReceipt(signal);
        if (!live(signal)) return;
        receipt = await readLinkedInGeneration(profileId, version, signal, receipt.request_key);
        continue;
      }
      const unknown = receipt.state === "unknown";
      setUncertain(unknown);
      if (!applied) remember(unknown ? { key: receipt.request_key, expires } : null);
      if (receipt.state === "ready" && receipt.target === target && receipt.language === locale && !applied) {
        setResult(previous => previous?.id === receipt?.id ? previous : receipt);
        if (announce) sileo.success({ title: i18n.t("nodiaCv:linkedin_ai.generated") });
      } else if (unknown && announce) {
        sileo.error({ title: i18n.t("nodiaCv:linkedin_ai.uncertain") });
      } else if (receipt.state === "failed" && announce) {
        const issue = { kind: "receipt", code: receipt.error_code } as const;
        setFailure(issue);
        sileo.error({ title: i18n.t("nodiaCv:linkedin_ai.failed"), description: linkedInGenerationErrorMessage(issue) });
      }
      return;
    }
    if (live(signal)) setUncertain(false);
  }, [live, locale, profileId, remember, target, version]);

  const check = useCallback(() => run(async signal => {
    const key = pointer.current?.applied ? undefined : pointer.current?.key;
    await observe(await readLinkedInGeneration(profileId, version, signal, key), signal, { announce: Boolean(key) });
  }, "checking"), [observe, profileId, run, version]);

  useEffect(() => {
    if (!active) return;
    pointer.current = receiptPointer(storageKey);
    void check();
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [active, check, storageKey]);

  const generate = (intent: LinkedInGenerationInput, refreshPrompt: () => void) => run(async signal => {
    if (uncertain) return;
    remember({ key: intent.request_key, expires: Date.now() + unobservedReceiptLifetime });
    let receipt: LinkedInGenerationReceipt | null;
    try {
      receipt = await mutate({ intent, signal });
    } catch (error) {
      if (!live(signal)) return;
      if (!profileWriteMayHaveCommitted(error)) {
        remember(null);
        if (linkedInPromptChanged(error)) refreshPrompt();
        throw error;
      }
      // The operation can already be running. Read the original key exactly once, with no POST replay.
      notifyHttpError(error);
      receipt = await readLinkedInGeneration(profileId, version, signal, intent.request_key);
    }
    await observe(receipt, signal, { intent, announce: true });
  }, "generating");

  function markApplied(receipt: LinkedInGenerationReceipt) {
    if (session() && !uncertain) {
      remember({ key: receipt.request_key, expires: Date.parse(receipt.expires_at), applied: true });
    }
  }

  return { pending: activity !== null, activity, failure, uncertain, result, check, generate, markApplied, session };
}
