import { Temporal } from "temporal-polyfill";
import { z } from "zod";
import { DemoStorageError, readDemoRecord, writeDemoAggregate } from "../../../demo/demoStorage";
import {
  calendarActivityProgress, calendarCategoriesSchema, calendarColors, calendarDaySchema, calendarMaxActivities,
  calendarMaxActivityText, calendarMaxCategories, calendarMaxCategoryName, calendarMaxDays, calendarMaxMinutes,
  calendarMaxNotes, calendarMaxSourceLabel, calendarMaxTitle, calendarRangeLength, calendarScheduleSchema, validSourceUrl,
  type CalendarCategory, type CalendarDay, type CalendarPlan, type CalendarPlanStatus,
  type CalendarPlanUpdate, type CalendarSummary, type DayUpdate,
} from "./studyCalendar";
import {
  calendarCategoryKey, fitsStudyCalendarImportRequest, normalizeCalendarCategoryName, parseStudyCalendarImport,
  type StudyCalendarImportPlan,
} from "./studyCalendarImport";
import type { CalendarCategoryUpdate, CalendarCreate } from "./studyCalendarServices";

export type CalendarWriteIntent =
  | { kind: "create"; payload: CalendarCreate }
  | { kind: "duplicate"; id: string; title: string }
  | { kind: "plan-update"; id: string; update: CalendarPlanUpdate }
  | { kind: "plan-delete"; id: string }
  | { kind: "day"; planId: string; dayId: string; update: DayUpdate }
  | { kind: "category-create"; payload: Pick<CalendarCategory, "name" | "color"> }
  | { kind: "category-update"; id: string; payload: CalendarCategoryUpdate };

type CalendarWriteResult =
  | { kind: "create"; data: CalendarPlan }
  | { kind: "duplicate"; data: CalendarPlan }
  | { kind: "plan-update"; data: CalendarPlan }
  | { kind: "plan-delete"; id: string }
  | { kind: "day"; data: CalendarDay }
  | { kind: "category-create" | "category-update"; data: CalendarCategory };

const calendarStore = "teacherCalendars";
const pageSize = 20;
const maxDayRevision = 2147483647;
const storedPlanSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(calendarMaxTitle),
  active: z.boolean(),
  categoryIds: z.array(z.uuid()).max(calendarMaxCategories),
  schedule: calendarScheduleSchema,
  days: z.array(calendarDaySchema).min(1).max(calendarMaxDays),
});
const calendarStateSchema = z.object({
  version: z.literal(1),
  categories: calendarCategoriesSchema,
  plans: z.array(storedPlanSchema),
}).refine(({ categories, plans }) => {
  const categoryIds = new Set(categories.map(category => category.id));
  const planIds = new Set(plans.map(plan => plan.id));
  return categoryIds.size === categories.length && planIds.size === plans.length &&
    new Set(categories.map(category => calendarCategoryKey(category.name))).size === categories.length &&
    plans.every(plan => new Set(plan.categoryIds).size === plan.categoryIds.length &&
      plan.categoryIds.every(id => categoryIds.has(id)) &&
      plan.days.length === planDayCount(plan.schedule) &&
      plan.days.every((day, index) => day.ordinal === index + 1 &&
        day.date === (plan.schedule.kind === "dated" ? civilDay(plan.schedule.start, index) : null)) &&
      new Set(plan.days.map(day => day.id)).size === plan.days.length);
});

type CalendarState = z.infer<typeof calendarStateSchema>;
type StoredPlan = z.infer<typeof storedPlanSchema>;
type CalendarRule = "calendar_invalid_input" | "calendar_category_duplicate" | "calendar_category_inactive" | "calendar_category_required" | "not_found";

export class DemoCalendarRuleError extends DemoStorageError {
  readonly rule: CalendarRule;

  constructor(rule: CalendarRule) {
    super("invalid");
    this.rule = rule;
  }
}

export function demoCalendarRuleKey(error: unknown) {
  return error instanceof DemoCalendarRuleError ? `teacher:${error.rule}` : undefined;
}

function fail(rule: CalendarRule): never {
  throw new DemoCalendarRuleError(rule);
}

function decodeCalendarState(raw: unknown): CalendarState {
  if (raw === undefined) return { version: 1, categories: [], plans: [] };
  const parsed = calendarStateSchema.safeParse(raw);
  if (!parsed.success) throw new DemoStorageError("invalid");
  return parsed.data;
}

function civilDay(start: string, offset: number) {
  return Temporal.PlainDate.from(start).add({ days: offset }).toString();
}

function planDayCount(schedule: StoredPlan["schedule"]) {
  return schedule.kind === "numbered" ? schedule.days : calendarRangeLength(schedule.start, schedule.end);
}

function orderedCategories(items: CalendarCategory[]) {
  return items.toSorted((left, right) => calendarCategoryKey(left.name).localeCompare(calendarCategoryKey(right.name), "es") ||
    left.id.localeCompare(right.id));
}

function daySummary({ activities, notes, revision, ...summary }: CalendarDay) {
  void activities; void notes; void revision;
  return summary;
}

function planSummary(state: CalendarState, plan: StoredPlan): CalendarSummary {
  const categoryIds = new Set(plan.categoryIds);
  return {
    id: plan.id, title: plan.title, active: plan.active, schedule: plan.schedule,
    categories: orderedCategories(state.categories.filter(category => categoryIds.has(category.id))),
    day_count: plan.days.length, completed_count: plan.days.filter(day => day.completed).length,
  };
}

function planDetail(state: CalendarState, plan: StoredPlan): CalendarPlan {
  return { ...planSummary(state, plan), days: plan.days.map(daySummary) };
}

function requirePlan(state: CalendarState, id: string) {
  return state.plans.find(plan => plan.id === id) ?? fail("not_found");
}

export async function listDemoCalendars(page: number, categoryId: string, status: CalendarPlanStatus, signal: AbortSignal) {
  const state = decodeCalendarState(await readDemoRecord(calendarStore, "current", signal));
  const matching = state.plans.filter(plan => (status === "all" || plan.active === (status === "active")) &&
    (!categoryId || plan.categoryIds.includes(categoryId)));
  const offset = (page - 1) * pageSize;
  return {
    data: matching.slice(offset, offset + pageSize).map(plan => planSummary(state, plan)),
    meta: { page, total_pages: Math.ceil(matching.length / pageSize), total: matching.length },
  };
}

export async function readDemoCalendar(id: string, signal: AbortSignal) {
  const state = decodeCalendarState(await readDemoRecord(calendarStore, "current", signal));
  return planDetail(state, requirePlan(state, id));
}

export async function readDemoCalendarDay(planId: string, dayId: string, signal: AbortSignal) {
  const state = decodeCalendarState(await readDemoRecord(calendarStore, "current", signal));
  return requirePlan(state, planId).days.find(day => day.id === dayId) ?? fail("not_found");
}

export async function listDemoCalendarCategories(signal: AbortSignal) {
  const state = decodeCalendarState(await readDemoRecord(calendarStore, "current", signal));
  return orderedCategories(state.categories);
}

function trimmedText(value: string, max: number, emptyAllowed = false) {
  const normalized = value.trim();
  if (normalized.length > max || (!emptyAllowed && !normalized) || normalized.includes("\0") || /\p{Surrogate}/u.test(normalized)) {
    fail("calendar_invalid_input");
  }
  return normalized;
}

function allowedPlanCategories(state: CalendarState, ids: string[], previous: string[] = []) {
  if (ids.length > calendarMaxCategories || new Set(ids).size !== ids.length) fail("calendar_invalid_input");
  for (const id of ids) {
    const category = state.categories.find(item => item.id === id);
    if (!category) fail("not_found");
    if (!category.active && !previous.includes(id)) fail("calendar_category_inactive");
  }
  return ids;
}

function categoryInput(name: string) {
  return trimmedText(normalizeCalendarCategoryName(name), calendarMaxCategoryName);
}

function makeCategory(state: CalendarState, fields: Pick<CalendarCategory, "name" | "color">) {
  const name = categoryInput(fields.name);
  if (state.categories.some(category => calendarCategoryKey(category.name) === calendarCategoryKey(name))) {
    fail("calendar_category_duplicate");
  }
  if (!calendarColors.includes(fields.color)) fail("calendar_invalid_input");
  const category = { id: crypto.randomUUID(), name, color: fields.color, active: true };
  state.categories.push(category);
  return category;
}

function updateCategory(state: CalendarState, id: string, fields: CalendarCategoryUpdate) {
  const category = state.categories.find(item => item.id === id) ?? fail("not_found");
  if (fields.name !== undefined) {
    const name = categoryInput(fields.name);
    const key = calendarCategoryKey(name);
    if (state.categories.some(item => item.id !== id && calendarCategoryKey(item.name) === key)) fail("calendar_category_duplicate");
    category.name = name;
  }
  if (fields.color !== undefined) {
    if (!calendarColors.includes(fields.color)) fail("calendar_invalid_input");
    category.color = fields.color;
  }
  if (fields.active !== undefined) category.active = fields.active;
  return category;
}

function resolveImportCategories(state: CalendarState, names: string[], newCategories: string[]) {
  if (newCategories.length > calendarMaxCategories) fail("calendar_invalid_input");
  const allowedKeys = new Set(newCategories.map(name => calendarCategoryKey(categoryInput(name))));
  const keys = new Set(names.map(calendarCategoryKey));
  if (allowedKeys.size !== newCategories.length || [...allowedKeys].some(key => !keys.has(key))) fail("calendar_invalid_input");
  return names.map(name => {
    const key = calendarCategoryKey(name);
    const existing = state.categories.find(category => calendarCategoryKey(category.name) === key);
    if (existing && !existing.active) fail("calendar_category_inactive");
    if (existing) return existing.id;
    if (!allowedKeys.has(key)) fail("calendar_category_required");
    return makeCategory(state, { name, color: "violet" }).id;
  });
}

function withProgress(day: Omit<CalendarDay, "activity_count" | "completed_activity_count" | "completed">): CalendarDay {
  const progress = calendarActivityProgress(day.activities);
  return { ...day, activity_count: progress.total, completed_activity_count: progress.done, completed: progress.complete };
}

function importDays(plan: StudyCalendarImportPlan, dayCount: number) {
  const imported = new Map<string | number, NonNullable<StudyCalendarImportPlan["days"]>[number]>();
  for (const entry of plan.days ?? []) imported.set("day" in entry ? entry.day : entry.date, entry);
  const start = plan.schedule.kind === "dated" ? plan.schedule.start : null;
  return Array.from({ length: dayCount }, (_, index) => {
    const ordinal = index + 1;
    const date = start ? civilDay(start, index) : null;
    const entry = imported.get(date ?? ordinal);
    return withProgress({
      id: crypto.randomUUID(), ordinal, date, revision: 1, title: entry?.title || null, notes: entry?.notes || null,
      minutes: entry?.minutes ?? null, activities: entry?.activities?.map(activity => ({
        ...activity, id: crypto.randomUUID(), completed: false,
      })) ?? [],
    });
  });
}

function createPlan(state: CalendarState, { plan, new_categories = [] }: CalendarCreate) {
  const parsed = parseStudyCalendarImport(JSON.stringify(plan));
  if (!parsed.ok || !fitsStudyCalendarImportRequest(parsed.plan, new_categories)) fail("calendar_invalid_input");
  const { plan: validated, dayCount } = parsed;
  const categoryIds = resolveImportCategories(state, validated.categories ?? [], new_categories);
  const stored = {
    id: crypto.randomUUID(), title: validated.title, active: true, schedule: validated.schedule,
    categoryIds, days: importDays(validated, dayCount),
  };
  state.plans.unshift(stored);
  return planDetail(state, stored);
}

function duplicatePlan(state: CalendarState, id: string, title: string) {
  const source = requirePlan(state, id);
  const stored = {
    id: crypto.randomUUID(),
    title: trimmedText(title, calendarMaxTitle),
    active: true,
    schedule: source.schedule,
    categoryIds: allowedPlanCategories(state, source.categoryIds),
    days: source.days.map(day => withProgress({
      ...day, id: crypto.randomUUID(), revision: 1,
      activities: day.activities.map(activity => ({ ...activity, id: crypto.randomUUID(), completed: false })),
    })),
  };
  state.plans.unshift(stored);
  return planDetail(state, stored);
}

function updatePlan(state: CalendarState, id: string, update: CalendarPlanUpdate) {
  const plan = requirePlan(state, id);
  if (update.title !== undefined) plan.title = trimmedText(update.title, calendarMaxTitle);
  if (update.active !== undefined) plan.active = update.active;
  if (update.category_ids !== undefined) plan.categoryIds = allowedPlanCategories(state, update.category_ids, plan.categoryIds);
  return planDetail(state, plan);
}

function updateDay(plan: StoredPlan, id: string, update: DayUpdate) {
  const index = plan.days.findIndex(day => day.id === id);
  const existing = plan.days[index] ?? fail("not_found");
  if (update.revision !== existing.revision || existing.revision >= maxDayRevision) throw new DemoStorageError("conflict");
  const ids = new Set(existing.activities.map(activity => activity.id));
  const seen = new Set<string>();
  if (update.activities.length > calendarMaxActivities || (update.minutes !== null &&
      (!Number.isInteger(update.minutes) || update.minutes < 1 || update.minutes > calendarMaxMinutes))) fail("calendar_invalid_input");
  const activities = update.activities.map(activity => {
    const activityId = activity.id ?? crypto.randomUUID();
    if (activity.id && !ids.has(activity.id)) fail("not_found");
    if (seen.has(activityId)) fail("calendar_invalid_input");
    seen.add(activityId);
    const source = activity.source && { label: trimmedText(activity.source.label, calendarMaxSourceLabel), url: activity.source.url.trim() };
    if (source && !validSourceUrl(source.url)) fail("calendar_invalid_input");
    return { id: activityId, text: trimmedText(activity.text, calendarMaxActivityText), source, completed: activity.completed };
  });
  const day = withProgress({
    ...existing, revision: existing.revision + 1, minutes: update.minutes, activities,
    title: update.title === null ? null : trimmedText(update.title, calendarMaxTitle, true) || null,
    notes: update.notes === null ? null : trimmedText(update.notes, calendarMaxNotes, true) || null,
  });
  plan.days[index] = day;
  return day;
}

export function applyDemoCalendarWrite(raw: unknown, intent: CalendarWriteIntent) {
  const data = decodeCalendarState(raw);
  let result: CalendarWriteResult;
  switch (intent.kind) {
    case "create": result = { kind: intent.kind, data: createPlan(data, intent.payload) }; break;
    case "duplicate": result = { kind: intent.kind, data: duplicatePlan(data, intent.id, intent.title) }; break;
    case "plan-update": result = { kind: intent.kind, data: updatePlan(data, intent.id, intent.update) }; break;
    case "plan-delete":
      requirePlan(data, intent.id);
      data.plans = data.plans.filter(plan => plan.id !== intent.id);
      result = { kind: intent.kind, id: intent.id };
      break;
    case "day": result = { kind: intent.kind, data: updateDay(requirePlan(data, intent.planId), intent.dayId, intent.update) }; break;
    case "category-create": result = { kind: intent.kind, data: makeCategory(data, intent.payload) }; break;
    case "category-update": result = { kind: intent.kind, data: updateCategory(data, intent.id, intent.payload) }; break;
  }
  return { data, result };
}

export function writeDemoCalendar(intent: CalendarWriteIntent, signal?: AbortSignal) {
  return writeDemoAggregate(calendarStore, raw => applyDemoCalendarWrite(raw, intent), signal);
}
