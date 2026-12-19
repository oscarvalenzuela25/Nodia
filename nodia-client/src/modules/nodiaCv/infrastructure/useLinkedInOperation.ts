import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../config/httpFeedback";
import useAuthStore, { browserSessionIdentity } from "../../../store/authStore";
import i18n from "../../../translate";
import { linkedInGenerationSession } from "./linkedinGeneration";
import { profileWriteMayHaveCommitted } from "./profileWriteFeedback";
import { useProfileScope } from "./profiles";

const pollDelay = 1_000;
// The shared CV receipt store retains an admitted request for 24 hours.
const unobservedReceiptLifetime = 24 * 60 * 60 * 1_000;

type Pointer = { key: string; expires: number; applied?: true };
type QueryError = { kind: "request"; error: unknown } | { kind: "receipt"; code: string | null };
type Run = (signal: AbortSignal) => Promise<void>;
type Activity = "checking" | "working" | null;
type Receipt = {
  id: string;
  request_key: string;
  state: "queued" | "running" | "ready" | "failed" | "unknown" | "expired";
  error_code: string | null;
  expires_at: string;
};

type LinkedInProtocol<Input, Result> = {
  storagePrefix: string;
  messages: "linkedin_ai" | "linkedin_translation";
  read: (profileId: string, version: number, signal: AbortSignal, key?: string) => Promise<Result | null>;
  start: (profileId: string, input: Input, version: number, signal: AbortSignal) => Promise<Result>;
  matches: (receipt: Result, input: Input) => boolean;
  readyMessage?: "linkedin_ai.generated";
  retainReadyPointer?: boolean;
};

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

export function linkedInOperationErrorMessage(error: QueryError, messages: "linkedin_ai" | "linkedin_translation") {
  if (error.kind === "request") return getHttpErrorMessage(error.error);
  const key = error.code?.startsWith("nodiaCv:") ? error.code : `nodiaCv:${error.code ?? ""}`;
  return i18n.exists(key) ? i18n.t(key) : i18n.t(`nodiaCv:${messages}.failed`);
}

export function useLinkedInOperation<Input extends { request_key: string }, Result extends Receipt>(
  profileId: string, enabled: boolean, protocol: LinkedInProtocol<Input, Result>, acceptsResult: (receipt: Result) => boolean,
) {
  const { scope: [, owner, version], active } = useProfileScope();
  const sid = useAuthStore(state => browserSessionIdentity(state)?.sessionId);
  const storageKey = enabled && active && sid && owner ? `nodia.cv.${protocol.storagePrefix}:${owner}:${sid}:${profileId}` : null;
  const controller = useRef<AbortController | null>(null);
  const session = useCallback(() => Boolean(storageKey)
    && linkedInGenerationSession(["nodiaCv", owner, version])
    && browserSessionIdentity(useAuthStore.getState())?.sessionId === sid, [owner, sid, storageKey, version]);
  const [activity, setActivity] = useState<Activity>(storageKey ? "checking" : null);
  const [failure, setFailure] = useState<QueryError | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [resultScope, setResultScope] = useState(storageKey);
  if (resultScope !== storageKey) {
    setResultScope(storageKey);
    setActivity(storageKey ? "checking" : null);
    setFailure(null);
    setUncertain(false);
    setResult(null);
  }
  const pointer = useRef<Pointer | null>(null);
  const mutate = useMutation({
    mutationFn: ({ intent, signal }: { intent: Input; signal: AbortSignal }) =>
      protocol.start(profileId, intent, version, signal),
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
        setFailure({ kind: "receipt", code: `${protocol.messages}.expired` });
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
  }, [live, protocol, remember, session]);

  const observe = useCallback(async (
    first: Result | null,
    signal: AbortSignal,
    options: { intent?: Input; announce?: boolean } = {},
  ) => {
    let receipt = first;
    let announce = options.announce;
    while (receipt && live(signal)) {
      if (options.intent && !protocol.matches(receipt, options.intent)) {
        throw new Error("Unexpected LinkedIn receipt after observation");
      }
      const expires = Date.parse(receipt.expires_at);
      const applied = pointer.current?.applied && pointer.current.key === receipt.request_key;
      if (receipt.state === "expired" || expires <= Date.now()) {
        remember(null);
        setUncertain(false);
        setFailure({ kind: "receipt", code: `${protocol.messages}.expired` });
        return;
      }
      if (receipt.state === "queued" || receipt.state === "running") {
        setActivity("working");
        remember({ key: receipt.request_key, expires });
        announce = true;
        await waitForReceipt(signal);
        if (!live(signal)) return;
        receipt = await protocol.read(profileId, version, signal, receipt.request_key);
        continue;
      }
      const unknown = receipt.state === "unknown";
      setUncertain(unknown);
      if (!applied) {
        remember(unknown || (receipt.state === "ready" && protocol.retainReadyPointer)
          ? { key: receipt.request_key, expires } : null);
      }
      if (receipt.state === "ready" && acceptsResult(receipt) && !applied) {
        const ready = receipt;
        setResult(previous => previous?.id === ready.id ? previous : ready);
        if (announce && protocol.readyMessage) sileo.success({ title: i18n.t(`nodiaCv:${protocol.readyMessage}`) });
      } else if (unknown && announce) {
        sileo.error({ title: i18n.t(`nodiaCv:${protocol.messages}.uncertain`) });
      } else if (receipt.state === "failed" && announce) {
        const issue = { kind: "receipt", code: receipt.error_code } as const;
        setFailure(issue);
        sileo.error({
          title: i18n.t(`nodiaCv:${protocol.messages}.failed`), description: linkedInOperationErrorMessage(issue, protocol.messages),
        });
      }
      return;
    }
    if (live(signal)) setUncertain(false);
  }, [acceptsResult, live, profileId, protocol, remember, version]);

  const check = useCallback(() => run(async signal => {
    const key = pointer.current?.applied ? undefined : pointer.current?.key;
    await observe(await protocol.read(profileId, version, signal, key), signal, { announce: Boolean(key) });
  }, "checking"), [observe, profileId, protocol, run, version]);

  useEffect(() => {
    if (!storageKey) return;
    pointer.current = receiptPointer(storageKey);
    void check();
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [check, storageKey]);

  const start = (intent: Input, onRejected?: (error: unknown) => void) => run(async signal => {
    if (uncertain) return;
    remember({ key: intent.request_key, expires: Date.now() + unobservedReceiptLifetime });
    let receipt: Result | null;
    try {
      receipt = await mutate({ intent, signal });
    } catch (error) {
      if (!live(signal)) return;
      if (!profileWriteMayHaveCommitted(error)) {
        remember(null);
        onRejected?.(error);
        throw error;
      }
      // The operation can already be running. Read the original key exactly once, with no POST replay.
      notifyHttpError(error);
      receipt = await protocol.read(profileId, version, signal, intent.request_key);
    }
    await observe(receipt, signal, { intent, announce: true });
  }, "working");

  function markApplied(receipt: Result) {
    if (session() && !uncertain) {
      remember({ key: receipt.request_key, expires: Date.parse(receipt.expires_at), applied: true });
    }
  }

  return { pending: activity !== null, activity, failure, uncertain, result, check, start, markApplied, session };
}
