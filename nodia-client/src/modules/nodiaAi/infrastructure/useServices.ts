import { hashKey, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InfiniteData, MutateOptions, QueryClient, QueryKey } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import useAuth from "../../../hooks/useAuth";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import { claimHttpErrorNotification, notifyHttpError } from "../../../config/httpFeedback";
import i18n from "../../../translate";
import { isNodiaAiRateLimited, nodiaAiReadRecovery, readNodiaAi, rememberNodiaAiRateLimit } from "./readRecovery";
import type { NodiaAiSessionScope as Scope } from "./readRecovery";
import {
  admitNodiaAiMessage, createNodiaAiConversation, getNodiaAiCatalog, getNodiaAiConversation,
  getNodiaAiConversations, getNodiaAiEligibility, getNodiaAiMessages, setNodiaAiRouting, setNodiaAiSelection, updateNodiaAiConversation,
} from "./services";
import type {
  NodiaAiAdmitInput, NodiaAiCreateInput, NodiaAiListParams,
  NodiaAiDetail, NodiaAiRoutingInput, NodiaAiRunState, NodiaAiSelection, NodiaAiSelectionInput, NodiaAiExecutionStatus,
  NodiaAiConversation, NodiaAiConversationUpdateInput, NodiaAiPage,
} from "./types";

export const isNodiaAiRunActive = (state: NodiaAiRunState | undefined): boolean =>
  state === "queued" || state === "running" || state === "cancel_requested";
export const isNodiaAiExecutionActive = (state: NodiaAiExecutionStatus["state"] | undefined): boolean =>
  state === "queued" || state === "running" || state === "waiting_for_user" || state === "cancel_requested" || state === "unknown";

export const nodiaAiKeys = {
  all: (scope: Scope) => ["nodia-ai", ...scope] as const,
  lists: (scope: Scope) => [...nodiaAiKeys.all(scope), "conversations"] as const,
  list: (scope: Scope, params: NodiaAiListParams) => [...nodiaAiKeys.lists(scope), params] as const,
  detail: (scope: Scope, id: string | null) => [...nodiaAiKeys.all(scope), "detail", id] as const,
  messages: (scope: Scope, id: string | null) => [...nodiaAiKeys.all(scope), "messages", id] as const,
  catalog: (scope: Scope) => [...nodiaAiKeys.all(scope), "connections"] as const,
  eligibility: (scope: Scope, selection: NodiaAiSelection | null) => [...nodiaAiKeys.all(scope), "eligibility", selection] as const,
};
const useScope = () => {
  const { user, sessionVersion, isSessionActive } = useAuth();
  return { scope: [user?.id ?? null, sessionVersion] as const, enabled: isSessionActive && Boolean(user?.id) };
};

// Shared by observers of the same Query; setQueryData is not an authorized GET.
// Weak keys retain no chat payload and disappear with the Query itself.
let detailReadSequence = 0;
const completedDetailReads = new WeakMap<object, number>();

export const isNodiaAiAccessDenied = (error: unknown): boolean =>
  isAxiosError(error) && [401, 403, 404, 410].includes(error.response?.status ?? 0);

/** Remove rejected content without requesting or replaying anything. In-flight
 * readers are cancelled first so an older response cannot restore that content. */
async function discardRejectedContent(client: QueryClient, scope: Scope, source: QueryKey, conversationId?: string) {
  const sourceHash = hashKey(source);
  const chatKinds = new Set(["detail", "messages", "events", "run", "attachment", "proposal", "proposal-review"]);
  const unboundKinds = new Set(["observation", "execution"]);
  const matching = (key: QueryKey) => {
    const kind = String(key[3]);
    return (chatKinds.has(kind) && (conversationId === undefined || key[4] === conversationId)) || unboundKinds.has(kind);
  };
  await client.cancelQueries({ queryKey: nodiaAiKeys.all(scope), predicate: query => query.queryHash !== sourceHash
    && (matching(query.queryKey) || query.queryKey[3] === "conversations") });
  client.setQueriesData<InfiniteData<NodiaAiPage<NodiaAiConversation>>>({ queryKey: nodiaAiKeys.lists(scope) }, cached => cached ? {
    ...cached, pages: cached.pages.map(page => ({ ...page, items: conversationId === undefined ? [] : page.items.filter(chat => chat.conversation_id !== conversationId),
      ...(conversationId === undefined ? { next_cursor: null } : {}) })),
  } : cached);
  for (const query of client.getQueryCache().findAll({ queryKey: nodiaAiKeys.all(scope), predicate: item => matching(item.queryKey) })) {
    if (query.queryKey[3] === "detail") client.setQueryData(query.queryKey, null);
    else if (query.queryKey[3] === "messages") client.setQueryData(query.queryKey, { pages: [], pageParams: [] });
    else client.removeQueries({ queryKey: query.queryKey, exact: true });
  }
}

export function useNodiaAiConversations(params: NodiaAiListParams = {}) {
  const { scope, enabled } = useScope();
  const query = useInfiniteQuery({
    queryKey: nodiaAiKeys.list(scope, params), initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal, queryKey, client }) => {
      try { return await getNodiaAiConversations({ ...params, ...(pageParam ? { cursor: pageParam } : {}) }, signal); }
      catch (error) {
        if (isNodiaAiAccessDenied(error)) await discardRejectedContent(client, scope, queryKey);
        throw error;
      }
    },
    getNextPageParam: (page) => page.next_cursor ?? undefined, enabled, retry: false,
  });
  const accessRejected = isNodiaAiAccessDenied(query.error);
  return { data: accessRejected ? undefined : query.data, accessRejected, error: query.error,
    isLoading: query.isLoading, isFetching: query.isFetching, isError: query.isError, isSuccess: query.isSuccess,
    hasNextPage: query.hasNextPage, isFetchingNextPage: query.isFetchingNextPage, fetchNextPage: query.fetchNextPage, refetch: query.refetch };
}
export function useNodiaAiCatalog(active = true) {
  const { scope, enabled } = useScope();
  return useInfiniteQuery({
    queryKey: nodiaAiKeys.catalog(scope), initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getNodiaAiCatalog(pageParam, signal),
    getNextPageParam: (page) => page.next_cursor ?? undefined, enabled: enabled && active, retry: false,
  });
}
export function useNodiaAiConversation(id: string | null) {
  const { scope, enabled } = useScope();
  const client = useQueryClient();
  const [actorId, sessionVersion] = scope;
  const scopeKey = hashKey(nodiaAiKeys.detail(scope, id));
  const [validation, setValidation] = useState(() => ({ scopeKey, minimumRead: detailReadSequence + 1, refresh: false, suspended: document.visibilityState !== "visible" }));
  if (validation.scopeKey !== scopeKey) {
    setValidation({ scopeKey, minimumRead: detailReadSequence + 1, refresh: false, suspended: document.visibilityState !== "visible" });
  }
  const query = useQuery<NodiaAiDetail | null>({
    queryKey: nodiaAiKeys.detail(scope, id), queryFn: async ({ signal, queryKey, client }) => {
      const startedRead = ++detailReadSequence;
      try {
        const result = await readNodiaAi(client, scope, signal, () => getNodiaAiConversation(id!, signal));
        const current = client.getQueryCache().find({ queryKey, exact: true });
        if (!signal.aborted && current) completedDetailReads.set(current, Math.max(completedDetailReads.get(current) ?? 0, startedRead));
        return result;
      }
      catch (error) {
        if (id !== null && isNodiaAiAccessDenied(error)) await discardRejectedContent(client, scope, queryKey, id);
        throw error;
      }
    },
    enabled: enabled && id !== null, ...nodiaAiReadRecovery,
    refetchInterval: ({ state }) => {
      if (state.error) return false;
      const run = state.data?.current_run;
      if (isNodiaAiRunActive(run?.state) || isNodiaAiExecutionActive(state.data?.active_execution?.state)) return 2000;
      // The Worker can release an Agentic unknown turn without an action in this tab.
      return run?.state === "unknown" && run.selection.mode === "agentic" ? 5000 : false;
    },
  });
  // An authorized GET updates the detail query. Ignore unrelated cache registrations during render.
  const completedRead = useSyncExternalStore(listener => client.getQueryCache().subscribe(event => {
    if (event.type === "updated" && event.query.queryHash === scopeKey) listener();
  }), () => {
    const current = client.getQueryCache().get(scopeKey);
    return current ? completedDetailReads.get(current) ?? 0 : 0;
  }, () => 0);
  const refetch = query.refetch;
  useEffect(() => {
    const suspend = () => setValidation(current => ({ ...current, minimumRead: detailReadSequence + 1, refresh: false, suspended: true }));
    const resume = () => {
      if (document.visibilityState === "visible") setValidation(current => ({ ...current, minimumRead: detailReadSequence + 1, refresh: true, suspended: false }));
    };
    const visibility = () => document.visibilityState === "visible" ? resume() : suspend();
    window.addEventListener("blur", suspend);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", suspend);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!enabled || id === null || !validation.refresh) return;
    let current = true;
    // Even an initial GET begun before suspension must not satisfy this epoch.
    void client.cancelQueries({ queryKey: nodiaAiKeys.detail([actorId, sessionVersion], id), exact: true }).then(async () => {
      if (current) {
        await refetch({ cancelRefetch: false });
        if (current) setValidation(value => value === validation ? { ...value, refresh: false } : value);
      }
    });
    return () => { current = false; };
  }, [actorId, client, enabled, id, refetch, sessionVersion, validation]);
  useEffect(() => {
    // A later observer may deduplicate against a GET begun before it mounted.
    // Once that read settles, obtain a fresh GET for this observer's fence.
    if (enabled && id !== null && !validation.suspended && query.isSuccess && !query.isFetching && completedRead < validation.minimumRead)
      void refetch({ cancelRefetch: false });
  }, [completedRead, enabled, id, query.isFetching, query.isSuccess, refetch, validation.minimumRead, validation.suspended]);
  const accessRejected = isNodiaAiAccessDenied(query.error);
  const draftAuthorized = enabled && !validation.suspended && !accessRejected && query.isFetchedAfterMount && !!query.data && !query.data.conversation.read_only
    && validation.scopeKey === scopeKey && completedRead >= validation.minimumRead;
  return { data: accessRejected ? undefined : query.data ?? undefined, draftAuthorized, accessRejected, error: query.error,
    rateLimited: isNodiaAiRateLimited(query.failureReason),
    isLoading: query.isLoading, isFetching: query.isFetching, isError: query.isError, isSuccess: query.isSuccess, refetch: query.refetch };
}
export function useNodiaAiMessages(id: string | null, activeTurn = false) {
  const { scope, enabled } = useScope();
  const client = useQueryClient();
  const previous = useRef({ id, activeTurn });
  const [userId, sessionVersion] = scope;
  useEffect(() => {
    const before = previous.current;
    previous.current = { id, activeTurn };
    // Admission refreshes the transcript for the user message. The event feed
    // shows progress until the final assistant seal, which only needs one GET.
    if (enabled && id !== null && before.id === id && before.activeTurn && !activeTurn
      && client.getQueryData(nodiaAiKeys.detail([userId, sessionVersion], id)) !== null
      && !isNodiaAiAccessDenied(client.getQueryState(nodiaAiKeys.messages([userId, sessionVersion], id))?.error))
      void client.invalidateQueries({ queryKey: nodiaAiKeys.messages([userId, sessionVersion], id) });
  }, [activeTurn, client, enabled, id, userId, sessionVersion]);
  const query = useInfiniteQuery({
    queryKey: nodiaAiKeys.messages(scope, id), initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal, queryKey, client }) => {
      try { return await readNodiaAi(client, scope, signal, () => getNodiaAiMessages(id!, pageParam, signal)); }
      catch (error) {
        if (id !== null && isNodiaAiAccessDenied(error)) await discardRejectedContent(client, scope, queryKey, id);
        throw error;
      }
    },
    getNextPageParam: (page) => page.next_cursor ?? undefined, enabled: enabled && id !== null, ...nodiaAiReadRecovery,
  });
  const accessRejected = isNodiaAiAccessDenied(query.error);
  return { data: accessRejected ? undefined : query.data, accessRejected, error: query.error,
    rateLimited: isNodiaAiRateLimited(query.failureReason),
    isLoading: query.isLoading, isFetching: query.isFetching, isError: query.isError, isSuccess: query.isSuccess,
    hasNextPage: query.hasNextPage, isFetchingNextPage: query.isFetchingNextPage, fetchNextPage: query.fetchNextPage, refetch: query.refetch };
}
export function useNodiaAiEligibility(
  selection: NodiaAiSelection | null,
  activity?: { conversationId: string | null; active: boolean },
) {
  const { scope, enabled } = useScope();
  const client = useQueryClient();
  const [userId, sessionVersion] = scope;
  const key = hashKey(nodiaAiKeys.eligibility(scope, selection));
  const conversationId = activity?.conversationId ?? null;
  const active = activity?.active ?? false;
  const previous = useRef({ key, conversationId, active });
  const pendingRefresh = useRef<{ key: string; initial: boolean; additionalReads: number } | null>(null);
  const query = useQuery({
    queryKey: nodiaAiKeys.eligibility(scope, selection),
    queryFn: ({ signal }) => getNodiaAiEligibility(selection!, signal),
    enabled: enabled && selection !== null, retry: false, staleTime: 0, gcTime: 0,
  });
  useEffect(() => {
    const before = previous.current;
    previous.current = { key, conversationId, active };
    if (!enabled || active || before.key !== key || before.conversationId !== conversationId)
      pendingRefresh.current = null;
    // A preflight observed during a turn can report a busy profile. Read once
    // after its work ends; do not poll the provider or replay any operation.
    if (enabled && selection !== null && conversationId !== null && before.key === key
      && before.conversationId === conversationId && before.active && !active)
      pendingRefresh.current = { key, initial: true, additionalReads: 0 };
    // Let an earlier observation settle first: otherwise React Query can reuse
    // its initial promise and retain an observation taken while work was active.
    const refresh = pendingRefresh.current;
    if (!refresh || refresh.key !== key || query.isFetching || !enabled || selection === null) return;
    const invalidate = () => client.invalidateQueries({ queryKey: nodiaAiKeys.eligibility([userId, sessionVersion], selection), exact: true });
    if (refresh.initial) {
      refresh.initial = false;
      void invalidate();
      return;
    }
    // SQL completion precedes native acknowledgement. Only a definite busy
    // observation gets this short, bounded GET-only recovery window; HTTP and
    // credential failures are never retried, and no operation is resubmitted.
    // Own UI observation window (21 seconds), not a provider SLA: it spans the
    // current 5-second maintenance heartbeat and a nominal 15-second ACK step.
    const delays = [1000, 5000, 15000] as const;
    const delay = delays[refresh.additionalReads];
    if (query.isError || query.data?.available !== false || query.data.reason !== "nodia_ai:runtime_busy" || delay === undefined) {
      pendingRefresh.current = null;
      return;
    }
    const timer = setTimeout(() => {
      if (pendingRefresh.current !== refresh || !isCurrentScope([userId, sessionVersion])) return;
      refresh.additionalReads++;
      void invalidate();
    }, delay);
    return () => clearTimeout(timer);
  }, [active, client, conversationId, enabled, key, query.isFetching, query.isError, query.dataUpdatedAt, query.data, selection, sessionVersion, userId]);
  return query;
}

function isCurrentScope(scope: Scope): boolean {
  const auth = useAuthStore.getState();
  return hasActiveSession(auth) && auth.user?.id === scope[0] && auth.sessionVersion === scope[1];
}
function requireScope(scope: Scope): void {
  if (!isCurrentScope(scope)) throw new Error("nodia_ai:session_changed");
}
function notifySuccess(key: string, scope: Scope) {
  if (isCurrentScope(scope)) sileo.success({ title: i18n.t(`nodiaAi:notifications.${key}`) });
}

interface BoundMutation<I> { conversationId: string | null; scope: Scope; input: I }
function useNodiaAiWrite<I, O>(
  id: string | null,
  execute: (id: string | null, input: I) => Promise<O>,
  successKey: string,
  invalidateMessages = false,
  onAccepted?: (data: O, variables: BoundMutation<I>) => void,
) {
  const { scope } = useScope();
  const client = useQueryClient();
  const mutation = useMutation<O, Error, BoundMutation<I>>({
    mutationFn: (variables) => {
      requireScope(variables.scope);
      return execute(variables.conversationId, variables.input);
    }, retry: false,
    onError: (error, variables) => {
      if (!isCurrentScope(variables.scope)) return;
      rememberNodiaAiRateLimit(client, variables.scope, error);
      const conflict = isAxiosError<{ error?: { code?: unknown } }>(error)
        && error.response?.status === 409 ? error.response.data?.error?.code : undefined;
      const feedbackKey = conflict === "nodia_ai:reconciliation_pending"
        ? "nodiaAi:admission_reconciliation_pending"
        : conflict === "nodia_ai:invoice_ocr_image_required" ? conflict : undefined;
      if (feedbackKey) {
        if (claimHttpErrorNotification(error)) {
          sileo.error({ title: i18n.t(feedbackKey) });
        }
        return;
      }
      notifyHttpError(error);
    },
    onSuccess: async (_data, variables) => {
      if (isCurrentScope(variables.scope)) onAccepted?.(_data, variables);
      notifySuccess(successKey, variables.scope);
      await Promise.all([
        client.invalidateQueries({ queryKey: nodiaAiKeys.lists(variables.scope) }),
        ...(variables.conversationId === null ? [] : [client.invalidateQueries({ queryKey: nodiaAiKeys.detail(variables.scope, variables.conversationId) })]),
        ...(invalidateMessages ? [client.invalidateQueries({ queryKey: nodiaAiKeys.messages(variables.scope, variables.conversationId) })] : []),
      ]);
    },
  });
  const mapOptions = (options?: MutateOptions<O, Error, I>): MutateOptions<O, Error, BoundMutation<I>> | undefined => options ? {
    onSuccess: (data, variables, context, mutationContext) => options.onSuccess?.(data, variables.input, context, mutationContext),
    onError: (error, variables, context, mutationContext) => options.onError?.(error, variables.input, context, mutationContext),
    onSettled: (data, error, variables, context, mutationContext) => options.onSettled?.(data, error, variables.input, context, mutationContext),
  } : undefined;
  // A previously captured operation must retain its chat and actor even when
  // TanStack updates this observer's options after browser navigation.
  return {
    ...mutation,
    variables: mutation.variables?.input,
    mutate: (input: I, options?: MutateOptions<O, Error, I>) => mutation.mutate({conversationId: id, scope, input}, mapOptions(options)),
    mutateAsync: (input: I, options?: MutateOptions<O, Error, I>) => mutation.mutateAsync({conversationId: id, scope, input}, mapOptions(options)),
  };
}
function requireConversation(id: string | null): string {
  if (id === null) throw new Error("nodia_ai:invalid_input");
  return id;
}
export function useCreateNodiaAiConversation() {
  return useNodiaAiWrite(null, (_id, input: NodiaAiCreateInput) => createNodiaAiConversation(input), "created");
}
export function useUpdateNodiaAiConversation(id: string | null) {
  const client = useQueryClient();
  return useNodiaAiWrite(id, (boundId, input: NodiaAiConversationUpdateInput) => updateNodiaAiConversation(requireConversation(boundId), input), "updated", false, (conversation, variables) => {
    client.setQueryData<NodiaAiDetail | null>(nodiaAiKeys.detail(variables.scope, variables.conversationId), cached =>
      cached && cached.conversation.conversation_id === conversation.conversation_id && cached.conversation.revision <= conversation.revision
        ? { ...cached, conversation } : cached);
  });
}
export function useAdmitNodiaAiMessage(id: string | null) {
  const client = useQueryClient();
  return useNodiaAiWrite(id, (boundId, input: NodiaAiAdmitInput) => admitNodiaAiMessage(requireConversation(boundId), input), "message_sent", true, (admission, variables) => {
    client.setQueryData<NodiaAiDetail>(nodiaAiKeys.detail(variables.scope, variables.conversationId), (cached) => {
      if (!cached || cached.conversation.conversation_id !== variables.conversationId || cached.conversation.revision > admission.conversation_revision)
        return cached;
      const latest = cached.current_run;
      if (latest && (Date.parse(latest.created_at) > Date.parse(admission.run.created_at)
        || (latest.run_id === admission.run.run_id && latest.revision > admission.run.revision)))
        return cached;
      // The durable 202 already proves these two values. Preserve that proof if
      // a following GET fails; no provider result or timestamp is fabricated.
      return {...cached, conversation: {...cached.conversation, revision: admission.conversation_revision}, current_run: admission.run};
    });
  });
}
export function useSetNodiaAiSelection(id: string | null) {
  return useNodiaAiWrite(id, (boundId, input: NodiaAiSelectionInput) => setNodiaAiSelection(requireConversation(boundId), input), "selection_saved");
}
export function useSetNodiaAiRouting(id: string | null) {
  return useNodiaAiWrite(id, (boundId, input: NodiaAiRoutingInput) => setNodiaAiRouting(requireConversation(boundId), input), "routing_saved");
}
