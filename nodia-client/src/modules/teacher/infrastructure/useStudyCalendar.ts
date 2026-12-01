import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryFilters, type QueryKey } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import type { z } from "zod";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import { notifyHttpError } from "../../../config/httpFeedback";
import { demoStorageErrorKey, notifyDemoChange } from "../../../demo/demoQuerySync";
import { isDemoPreviewEnabled } from "../../../routes/demoPolicy";
import i18n from "../../../translate";
import { readTeacherData } from "./services";
import {
  calendarCategoriesSchema, calendarDaySchema, calendarPlanSchema, calendarPlansSchema, calendarSummarySchema,
  type CalendarCategory, type CalendarPlan, type CalendarPlanStatus, type CalendarPlanUpdate, type CalendarSummary, type DayUpdate,
} from "./studyCalendar";
import {
  createCalendarCategory, createStudyCalendar, deleteStudyCalendar, updateCalendarCategory, updateCalendarPlan, updateStudyDay,
  type CalendarCreate,
} from "./studyCalendarServices";
import {
  demoCalendarRuleKey, listDemoCalendars, listDemoCalendarCategories, readDemoCalendar, readDemoCalendarDay,
  writeDemoCalendar, type CalendarWriteIntent,
} from "./studyCalendarDemo";
import type { StudyCalendarImportPlan } from "./studyCalendarImport";

const plansPath = "calendar/plans";
const planPath = (planId?: string) => "calendar/plans/" + planId;
const dayPath = (planId?: string, dayId?: string) => planPath(planId) + "/days/" + dayId;
const demoCalendarScope = ["demo", "teacher-calendar"] as const;

function useCalendarQuery<T>(
  path: string, schema: z.ZodType<T>, params: Record<string, unknown> | undefined,
  enabled: boolean, demo: boolean, readDemo: (signal: AbortSignal) => Promise<T>,
) {
  const userId = useAuthStore(state => state.user?.id);
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const status = useAuthStore(state => state.sessionStatus);
  const query = useQuery({
    queryKey: demo ? [...demoCalendarScope, path, params] : ["teacher", userId, sessionVersion, path, params],
    queryFn: ({ signal }) => demo ? readDemo(signal) : readTeacherData(path, signal, params),
    select: data => schema.parse(data),
    enabled: enabled && (demo ? isDemoPreviewEnabled(status === "anonymous") : Boolean(userId && status === "authenticated")),
    retry: false,
    ...(demo && { networkMode: "always" as const, meta: { errorNotification: "handled-locally" } }),
  });
  useEffect(() => { if (query.error && !demo) notifyHttpError(query.error); }, [query.error, demo]);
  return query;
}

export const useStudyCalendarPlans = (page: number, categoryId: string, status: CalendarPlanStatus, enabled: boolean, demo = false) =>
  useCalendarQuery(plansPath, calendarPlansSchema, { page, category_id: categoryId || undefined, status }, enabled, demo,
    signal => listDemoCalendars(page, categoryId, status, signal));
export const useStudyCalendarPlan = (planId: string | undefined, enabled: boolean, demo = false) =>
  useCalendarQuery(planPath(planId), calendarPlanSchema, undefined, Boolean(enabled && planId), demo,
    signal => readDemoCalendar(planId ?? "", signal));
export const useStudyCalendarDay = (planId: string | undefined, dayId: string | undefined, enabled: boolean, demo = false) =>
  useCalendarQuery(dayPath(planId, dayId), calendarDaySchema, undefined, Boolean(enabled && planId && dayId), demo,
    signal => readDemoCalendarDay(planId ?? "", dayId ?? "", signal));
export const useStudyCalendarCategories = (enabled: boolean, demo = false) =>
  useCalendarQuery("calendar/categories", calendarCategoriesSchema, undefined, enabled, demo, listDemoCalendarCategories);

async function writeCalendar(intent: Exclude<CalendarWriteIntent, { kind: "duplicate" }>) {
  switch (intent.kind) {
    case "create": return { kind: intent.kind, data: await createStudyCalendar(intent.payload) } as const;
    case "plan-update": return { kind: intent.kind, data: await updateCalendarPlan(intent.id, intent.update) } as const;
    case "plan-delete":
      await deleteStudyCalendar(intent.id);
      return { kind: intent.kind, id: intent.id } as const;
    case "day": return { kind: intent.kind, data: await updateStudyDay(intent.planId, intent.dayId, intent.update) } as const;
    case "category-create": return { kind: intent.kind, data: await createCalendarCategory(intent.payload) } as const;
    case "category-update": return { kind: intent.kind, data: await updateCalendarCategory(intent.id, intent.payload) } as const;
  }
}

function matchesPlanFilter(plan: CalendarSummary, value: unknown) {
  const filters = value && typeof value === "object" ? value : {};
  const status = "status" in filters ? filters.status : undefined;
  const categoryId = "category_id" in filters ? filters.category_id : undefined;
  return (status === "all" || plan.active === (status !== "inactive")) &&
    (!categoryId || plan.categories.some(category => category.id === categoryId));
}

function reconcileCachedPlanLists(cache: QueryClient, listKey: QueryKey, planId: string, plan?: CalendarPlan) {
  const summary = plan && calendarSummarySchema.parse(plan);
  for (const [key, raw] of cache.getQueriesData({ queryKey: listKey })) {
    const parsed = calendarPlansSchema.safeParse(raw);
    if (!parsed.success || !parsed.data.data.some(row => row.id === planId)) continue;
    const list = parsed.data;
    const data = summary && matchesPlanFilter(summary, key[listKey.length])
      ? list.data.map(row => row.id === planId ? summary : row)
      : list.data.filter(row => row.id !== planId);
    // Refresh these server aggregates and let the server fill any gap in the page.
    cache.setQueryData(key, { ...list, data });
  }
}

function uncertainCreateError(error: unknown) {
  return !isAxiosError(error) || !error.response || error.response.status === 408 || error.response.status >= 500;
}

export function useStudyCalendarWrites(demo = false) {
  const cache = useQueryClient();
  const userId = useAuthStore(state => state.user?.id);
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const active = useAuthStore(state => demo ? isDemoPreviewEnabled(state.sessionStatus === "anonymous") : hasActiveSession(state));
  const mutation = useMutation({
    mutationFn: (intent: CalendarWriteIntent) => {
      if (demo) return writeDemoCalendar(intent);
      if (intent.kind === "duplicate") throw new Error("invalid_calendar_action");
      return writeCalendar(intent);
    },
    retry: false,
    ...(demo && { networkMode: "always" as const }),
  });
  const inFlight = useRef(false);
  const pendingCreate = useRef<CalendarCreate>(null);
  const [uncertain, setUncertain] = useState(false);
  const writeOwner = ["teacher", userId, sessionVersion] as const;
  const listKey = [...writeOwner, plansPath] as const;
  const currentActor = () => {
    const state = useAuthStore.getState();
    return state.sessionVersion === sessionVersion && (demo ? isDemoPreviewEnabled(state.sessionStatus === "anonymous") : state.user?.id === userId);
  };
  const canWrite = () => !inFlight.current && currentActor() && (demo || hasActiveSession(useAuthStore.getState()));

  const write = async (intent: CalendarWriteIntent) => {
    if (!canWrite()) return null;
    inFlight.current = true;
    try {
      const result = await mutation.mutateAsync(intent);
      if (!currentActor()) return null;
      if (demo) {
        await notifyDemoChange(cache);
        if (!currentActor()) return null;
        sileo.success({ title: i18n.t(result.kind === "plan-delete" ? "teacher:calendar.plan_deleted" : "teacher:calendar.saved") });
        return result;
      }
      if (result.kind === "create") {
        pendingCreate.current = null;
        setUncertain(false);
        cache.setQueryData([...writeOwner, planPath(result.data.id), undefined], result.data);
      }
      if (result.kind === "day" && intent.kind === "day") {
        cache.setQueryData([...writeOwner, dayPath(intent.planId, intent.dayId), undefined], result.data);
      }
      if (result.kind === "plan-update" || result.kind === "plan-delete") {
        const planId = result.kind === "plan-update" ? result.data.id : result.id;
        const path = planPath(planId);
        const planQueries: QueryFilters = result.kind === "plan-delete"
          ? { queryKey: writeOwner, predicate: ({ queryKey: [, , , resource] }) =>
            typeof resource === "string" && (resource === path || resource.startsWith(path + "/days/")) }
          : { queryKey: [...writeOwner, path] };
        await Promise.all([cache.cancelQueries({ queryKey: listKey }), cache.cancelQueries(planQueries)]);
        if (!currentActor()) return null;
        if (result.kind === "plan-update") {
          cache.setQueryData([...writeOwner, path, undefined], result.data);
          reconcileCachedPlanLists(cache, listKey, planId, result.data);
        } else {
          cache.removeQueries(planQueries);
          reconcileCachedPlanLists(cache, listKey, planId);
        }
      }
      sileo.success({ title: i18n.t(result.kind === "plan-delete" ? "teacher:calendar.plan_deleted" : "teacher:calendar.saved") });
      void cache.invalidateQueries({ queryKey: listKey });
      if (intent.kind === "create" || intent.kind === "category-create" || intent.kind === "category-update") {
        void cache.invalidateQueries({ queryKey: [...writeOwner, "calendar/categories"] });
      }
      if (intent.kind === "day") {
        void cache.invalidateQueries({ queryKey: [...writeOwner, planPath(intent.planId)] });
      }
      if (intent.kind === "category-update") {
        void cache.invalidateQueries({ queryKey: writeOwner, predicate: query => typeof query.queryKey[3] === "string" && /^calendar\/plans\/[^/]+$/.test(query.queryKey[3]) });
      }
      return result;
    } catch (error) {
      if (!currentActor()) return null;
      if (demo) {
        const key = demoCalendarRuleKey(error) ?? demoStorageErrorKey(error);
        if (key) sileo.error({ title: i18n.t(key) });
        throw error;
      }
      if (intent.kind === "create") {
        const unknown = uncertainCreateError(error);
        if (!unknown) pendingCreate.current = null;
        setUncertain(unknown);
      }
      notifyHttpError(error);
      throw error;
    } finally {
      inFlight.current = false;
    }
  };

  const create = async (plan: StudyCalendarImportPlan, newCategories: string[] = []) => {
    if (!canWrite()) return null;
    const payload = { plan, new_categories: newCategories };
    if (demo) {
      const result = await write({ kind: "create", payload: { ...payload, request_key: crypto.randomUUID() } });
      return result?.kind === "create" ? result.data : null;
    }
    const existing = pendingCreate.current;
    if (existing && JSON.stringify({ plan: existing.plan, new_categories: existing.new_categories }) !== JSON.stringify(payload)) {
      sileo.error({ title: i18n.t("teacher:calendar.uncertain") });
      return null;
    }
    const request = existing ?? { ...structuredClone(payload), request_key: crypto.randomUUID() };
    pendingCreate.current = request;
    const result = await write({ kind: "create", payload: request });
    return result?.kind === "create" ? result.data : null;
  };

  return {
    busy: mutation.isPending || !active,
    uncertain,
    create,
    duplicate: async (id: string, title: string) => {
      if (!demo) return null;
      const result = await write({ kind: "duplicate", id, title });
      return result?.kind === "duplicate" ? result.data : null;
    },
    retryCreate: async () => {
      const request = pendingCreate.current;
      if (!request) return null;
      const result = await write({ kind: "create", payload: request });
      return result?.kind === "create" ? result.data : null;
    },
    updateDay: async (planId: string, dayId: string, update: DayUpdate) => {
      const result = await write({ kind: "day", planId, dayId, update });
      return result?.kind === "day" ? result.data : null;
    },
    patchPlan: async (id: string, update: CalendarPlanUpdate) => Boolean(await write({ kind: "plan-update", id, update })),
    deletePlan: async (id: string) => Boolean(await write({ kind: "plan-delete", id })),
    saveCategory: async (name: string, color: CalendarCategory["color"], id?: string) => Boolean(await write(id
      ? { kind: "category-update", id, payload: { name, color } }
      : { kind: "category-create", payload: { name, color } })),
    setCategoryActive: async (id: string, categoryActive: boolean) => Boolean(await write({ kind: "category-update", id, payload: { active: categoryActive } })),
  };
}
