import { useContext } from "react";
import { FinanceOwnerContext } from "./FinanceOwnerContext";
import {
  useInfiniteQuery,
  hashKey,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ZodError } from "zod";
import { sileo, type SileoPosition } from "sileo";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../demo/demoQuerySync";
import useAuthStore from "../../../store/authStore";
import { notifyHttpError, notifyHttpErrorAtPosition } from "../../../config/httpFeedback";
import i18n from "../../../translate";
import type {
  FinanceActive,
  FinanceMutationInput,
  FinancePage,
  FinanceQuery,
  FinanceRecordMap,
  FinanceResource,
} from "../types";
import {
  getFinanceList,
  getFinanceOverview,
  getFinanceRecord,
  getFinanceSummary,
  saveFinanceRecord,
  deleteFinanceRecord,
} from "./services";
import { financeLocalErrorKey } from "./financeDemoFeedback";

const demoScope = ["demo", "finance"] as const;
const localQueries = {
  networkMode: "always",
  meta: { errorNotification: "handled-locally" },
} as const;

function sameScope(
  key: readonly unknown[] | undefined,
  actorId: string | undefined,
  ownerId: string | undefined,
) {
  const query = key?.at(-1);
  const previousOwner =
    query && typeof query === "object" && "owner_id" in query
      ? query.owner_id
      : undefined;
  return key?.[1] === actorId && previousOwner === ownerId;
}
export const financeKeys = {
  scope: (userId: string | undefined) => ["finance", userId] as const,
  list: (
    userId: string | undefined,
    resource: FinanceResource,
    query: FinanceQuery,
  ) => ["finance", userId, "list", resource, query] as const,
  detail: (
    userId: string | undefined,
    resource: FinanceResource,
    id: string | undefined,
  ) => ["finance", userId, "detail", resource, id] as const,
};

function useFinanceActor() {
  const { ownerId, demo } = useContext(FinanceOwnerContext);
  const userId = useAuthStore((state) => state.user?.id);
  const status = useAuthStore((state) => state.sessionStatus);
  return {
    userId,
    ownerId,
    demo,
    scope: demo ? demoScope : financeKeys.scope(userId),
    enabled: demo ? status === "anonymous" : Boolean(userId && status === "authenticated"),
  };
}

export function useFinanceList<R extends FinanceResource>(
  resource: R,
  query: FinanceQuery,
  options: { enabled?: boolean } = {},
) {
  const actor = useFinanceActor();
  return useQuery<FinancePage<FinanceRecordMap[R]>>({
    ...(actor.demo && localQueries),
    queryKey: actor.demo ? [...demoScope, "list", resource, query] : financeKeys.list(actor.userId, resource, {
      ...query,
      ...(actor.ownerId ? { owner_id: actor.ownerId } : {}),
    }),
    queryFn: ({ signal }) =>
      actor.demo ? actor.demo.getFinanceList(resource, query, signal) : getFinanceList(
        resource,
        { ...query, ...(actor.ownerId ? { owner_id: actor.ownerId } : {}) },
        signal,
      ),
    enabled: actor.enabled && options.enabled !== false,
    placeholderData: (previous, previousQuery) =>
      (actor.demo ? previousQuery?.queryKey[0] === "demo" : sameScope(previousQuery?.queryKey, actor.userId, actor.ownerId))
        ? previous
        : undefined,
  });
}

export function useFinanceRecord<R extends FinanceResource>(
  resource: R,
  id?: string,
  enabled = true,
) {
  const actor = useFinanceActor();
  return useQuery<FinanceRecordMap[R]>({
    ...(actor.demo && localQueries),
    queryKey: actor.demo ? [...demoScope, "detail", resource, id] : [
      ...financeKeys.detail(actor.userId, resource, id),
      ...(actor.ownerId ? ["owner", actor.ownerId] : []),
    ],
    queryFn: ({ signal }) =>
      actor.demo ? actor.demo.getFinanceRecord(resource, id!, signal) : getFinanceRecord(resource, id!, signal, actor.ownerId),
    enabled: actor.enabled && Boolean(id) && enabled,
  });
}

export function useFinanceOptions(
  resource: "categories" | "category-groups" | "obligations",
  search: string,
  enabled = true,
  active: FinanceActive = "active",
) {
  const actor = useFinanceActor();
  return useInfiniteQuery({
    ...(actor.demo && localQueries),
    queryKey: actor.demo ? [...demoScope, "options", resource, search, active] : [
      "finance",
      actor.userId,
      "options",
      resource,
      search,
      active,
      ...(actor.ownerId ? ["owner", actor.ownerId] : []),
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => {
      const query = { page: pageParam, limit: 20, active, ...(search.trim() ? { q: { name_cont: search.trim() } } : {}) };
      return actor.demo ? actor.demo.getFinanceList(resource, query, signal)
        : getFinanceList(resource, { ...query, ...(actor.ownerId ? { owner_id: actor.ownerId } : {}) }, signal);
    },
    getNextPageParam: (last) =>
      last.meta.page < last.meta.total_pages ? last.meta.page + 1 : undefined,
    enabled: actor.enabled && enabled,
  });
}

export function useFinanceOverview(query: FinanceQuery) {
  const actor = useFinanceActor();
  return useQuery({
    ...(actor.demo && localQueries),
    queryKey: actor.demo ? [...demoScope, "overview", query] : [
      "finance",
      actor.userId,
      "overview",
      { ...query, ...(actor.ownerId ? { owner_id: actor.ownerId } : {}) },
    ],
    queryFn: ({ signal }) =>
      actor.demo ? actor.demo.getFinanceOverview(query, signal) : getFinanceOverview(
        { ...query, ...(actor.ownerId ? { owner_id: actor.ownerId } : {}) },
        signal,
      ),
    enabled: actor.enabled,
  });
}

function summaryCriteria(query: FinanceQuery) {
  const criteria = { ...query };
  delete criteria.page;
  delete criteria.limit;
  return hashKey([criteria]);
}

export function useFinanceSummary(
  kind: "categories" | "category-groups",
  query: FinanceQuery,
) {
  const actor = useFinanceActor();
  const scopedQuery = { ...query, ...(actor.ownerId ? { owner_id: actor.ownerId } : {}) };
  return useQuery({
    ...(actor.demo && localQueries),
    queryKey: actor.demo ? [...demoScope, "summary", kind, query] : [
      "finance",
      actor.userId,
      "summary",
      kind,
      scopedQuery,
    ],
    queryFn: ({ signal }) =>
      actor.demo ? actor.demo.getFinanceSummary(kind, query, signal) : getFinanceSummary(kind, scopedQuery, signal),
    enabled: actor.enabled,
    placeholderData: (previous, previousQuery) => {
      const key = previousQuery?.queryKey;
      const previousCriteria = key?.at(-1) as FinanceQuery | undefined;
      const sameSummary = actor.demo
        ? key?.[0] === "demo" && key[1] === "finance"
        : sameScope(key, actor.userId, actor.ownerId);
      return sameSummary && key?.[2] === "summary" && key[3] === kind && previousCriteria &&
        summaryCriteria(previousCriteria) === summaryCriteria(scopedQuery) ? previous : undefined;
    },
  });
}

export function isFinanceWriteUncertain(error: unknown): boolean {
  return (
    error instanceof ZodError ||
    (isAxiosError(error) && !error.response && error.code !== "ERR_CANCELED")
  );
}

export function useFinanceMutation<R extends FinanceResource>(resource: R) {
  const actor = useFinanceActor();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: actor.scope,
    retry: false,
    ...(actor.demo && { networkMode: "always" as const }),
    mutationFn: (input: FinanceMutationInput<R>): Promise<FinanceRecordMap[R]> => {
      if (actor.demo) return actor.demo.saveFinanceRecord(resource, input);
      if (!actor.enabled || useAuthStore.getState().user?.id !== actor.userId)
        throw new Error("finance:session_changed");
      return actor.ownerId
        ? saveFinanceRecord(resource, input, actor.ownerId)
        : saveFinanceRecord(resource, input);
    },
    onSuccess: async (_record, input) => {
      if (actor.demo) {
        if (!canUseDemoData()) return;
        await notifyDemoChange(client);
        if (!canUseDemoData()) return;
      } else if (useAuthStore.getState().user?.id !== actor.userId) return;
      sileo.success({
        title: i18n.t(
          input.id === undefined
            ? "finance:created_success"
            : "finance:updated_success",
        ),
      });
      if (!actor.demo) await client.invalidateQueries({ queryKey: actor.scope });
    },
    onError: (error) => {
      if (actor.demo) {
        const key = financeLocalErrorKey(error) ?? demoStorageErrorKey(error);
        if (canUseDemoData() && key) sileo.error({ title: i18n.t(key) });
        return;
      }
      if (useAuthStore.getState().user?.id !== actor.userId) return;
      if (isFinanceWriteUncertain(error))
        sileo.error({
          title: i18n.t("finance:uncertain_title"),
          description: i18n.t("finance:uncertain_description"),
        });
      else notifyHttpError(error);
    },
  });
  const review = useMutation({
    mutationKey: actor.scope,
    retry: false,
    mutationFn: async () => {
      if (actor.demo) return;
      if (useAuthStore.getState().user?.id !== actor.userId)
        throw new Error("finance:session_changed");
      await client.invalidateQueries(
        { queryKey: financeKeys.scope(actor.userId) },
        { throwOnError: true },
      );
    },
    onSuccess: () => mutation.reset(),
    onError: notifyHttpError,
  });
  return {
    ...mutation,
    isUncertain: !actor.demo && isFinanceWriteUncertain(mutation.error),
    isReviewing: review.isPending,
    reviewResult: review.mutateAsync,
  };
}

export function useFinanceBusy(): boolean {
  const { scope } = useFinanceActor();
  return useIsMutating({ mutationKey: scope }) > 0;
}

export function useFinanceDelete(
  resource: FinanceResource,
  expectedRevision?: string,
  errorPosition?: SileoPosition,
) {
  const actor = useFinanceActor();
  const client = useQueryClient();
  const requireActor = () => {
    if (!actor.enabled || useAuthStore.getState().user?.id !== actor.userId)
      throw new Error("finance:session_changed");
  };
  const invalidate = () =>
    client.invalidateQueries({ queryKey: actor.scope });
  const success = () =>
    sileo.success({ title: i18n.t("finance:deleted_success") });
  const notifyError = (error: unknown) => notifyHttpErrorAtPosition(error, errorPosition);
  const mutation = useMutation({
    mutationKey: actor.scope,
    retry: false,
    ...(actor.demo && { networkMode: "always" as const }),
    mutationFn: async (id: string) => {
      if (actor.demo) return actor.demo.deleteFinanceRecord(resource, id, expectedRevision);
      requireActor();
      await (actor.ownerId
        ? deleteFinanceRecord(resource, id, actor.ownerId)
        : deleteFinanceRecord(resource, id));
      requireActor();
    },
    onSuccess: async () => {
      if (actor.demo) {
        if (!canUseDemoData()) return;
        await notifyDemoChange(client);
        if (canUseDemoData()) success();
        return;
      }
      success();
      await invalidate();
    },
    onError: (error) => {
      if (actor.demo) {
        const key = financeLocalErrorKey(error) ?? demoStorageErrorKey(error);
        if (canUseDemoData() && key) sileo.error({ title: i18n.t(key), ...(errorPosition && { position: errorPosition }) });
        return;
      }
      if (useAuthStore.getState().user?.id !== actor.userId) return;
      if (isFinanceWriteUncertain(error))
        sileo.error({
          title: i18n.t("finance:uncertain_title"),
          description: i18n.t("finance:uncertain_description"),
          ...(errorPosition && { position: errorPosition }),
        });
      else notifyError(error);
    },
  });
  const review = useMutation({
    mutationKey: actor.scope,
    retry: false,
    mutationFn: async (id: string) => {
      if (actor.demo) return false;
      requireActor();
      let deleted = false;
      try {
        await (actor.ownerId
          ? getFinanceRecord(resource, id, undefined, actor.ownerId)
          : getFinanceRecord(resource, id));
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404)
          deleted = true;
        else throw error;
      }
      requireActor();
      await invalidate();
      requireActor();
      return deleted;
    },
    onSuccess: (deleted) => {
      mutation.reset();
      if (deleted) success();
    },
    onError: notifyError,
  });
  return {
    ...mutation,
    isUncertain: !actor.demo && isFinanceWriteUncertain(mutation.error),
    isReviewing: review.isPending,
    reviewResult: review.mutateAsync,
  };
}
