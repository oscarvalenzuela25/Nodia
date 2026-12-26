import type { ProductLogEntity } from "../../../../../../infrastructure/types";

export const HISTORY_TIME_ZONE = "America/Santiago";

const recordedFields = [
  "name", "alias", "code", "barcode", "measurement_unit",
  "cost_price", "cost_price_tax", "sale_price", "offer_price", "is_offer_enabled",
  "stock", "track_stock", "allow_zero_stock_sales", "has_stock",
  "price_update_rule", "price_update_divisor", "ocr_price_division", "ocr_stock_multiplier", "is_publish",
] as const;
const unrecordedFields = ["is_active", "provider_id", "business_id"] as const;
const historyFields = [...recordedFields, ...unrecordedFields] as const;

type RecordedField = typeof recordedFields[number];
type HistoryField = typeof historyFields[number];
type FieldValue = ProductLogEntity[RecordedField];
type HistoryChange = { field: HistoryField; before: FieldValue; after: FieldValue };
type EventKind = "create" | "update" | "price_rule" | "publication" | "image_saved" | "image_removed" | "image_record" | "record";

type HistoryEvent = Pick<ProductLogEntity, "id" | "created_at"> & {
  kind: EventKind;
  changes: HistoryChange[];
  previousPageNeeded: boolean;
};
type HistoryDay = { key: string; day: string; events: HistoryEvent[] };
type HistoryVersionIndex = Map<number, ProductLogEntity | null>;

const isRecordedField = (field: HistoryField): field is RecordedField =>
  recordedFields.some((name) => name === field);

function versionOf(log: ProductLogEntity): number | undefined {
  return log.event_type === "manual" || log.event_type === "legacy" || log.event_type === "publication"
    ? undefined
    : log.product_version ?? undefined;
}

function eventKind(log: ProductLogEntity): EventKind {
  switch (log.event_type) {
    case "create":
    case "update":
    case "price_rule":
    case "publication":
      return log.event_type;
    case "image":
      return log.image_id === undefined ? "image_record" : log.image_id ? "image_saved" : "image_removed";
    default:
      // Earlier demo snapshots persisted versions without event types.
      if (!log.event_type && versionOf(log) !== undefined) return log.product_version === 1 ? "create" : "update";
      return "record";
  }
}

function eventValue(log: ProductLogEntity | undefined, field: HistoryField): FieldValue {
  if (!log || !isRecordedField(field)) return undefined;
  // This historical flag was persisted only when included in the write.
  if (field === "has_stock" && log.has_stock == null) return undefined;
  if (field === "is_publish" && log.is_publish == null) return undefined;
  return log[field];
}

function comparableValue(value: FieldValue): string | number | boolean | null | undefined {
  if (!value || typeof value !== "object") return value;
  const fields = [...value.fields].sort().join(",");
  return "divisor" in value ? `${value.divisor}:${fields}` : `${value.target_product_id}:${fields}`;
}

function changesFor(log: ProductLogEntity, previous: ProductLogEntity | undefined, kind: EventKind): HistoryChange[] {
  if (kind === "image_saved" || kind === "image_removed" || kind === "image_record") return [];
  const selectedFields = kind === "record" || !log.changed_fields
    ? recordedFields
    : historyFields.filter((field) => log.changed_fields?.includes(field));
  const changes: HistoryChange[] = [];
  for (const field of selectedFields) {
    const after = eventValue(log, field);
    // The server marks is_publish only when the boolean actually changed.
    const publicationTransition = field === "is_publish" && typeof after === "boolean" &&
      (kind === "update" || kind === "publication") && log.changed_fields?.includes(field);
    const before = publicationTransition ? !after : after === undefined ? undefined : eventValue(previous, field);
    if (after === undefined && (kind === "create" || kind === "record" || !log.changed_fields)) continue;
    if ((kind === "create" || kind === "record") && after === null) continue;
    if (after !== undefined && before !== undefined && comparableValue(after) === comparableValue(before)) continue;
    changes.push({ field, before, after });
  }
  return changes;
}

/** The immediately preceding version must be available and unambiguous to show a before value. */
export function groupProductHistory(logs: ProductLogEntity[], hasMore: boolean): HistoryDay[] {
  const entries = [...new Map(logs.map((log) => [log.id, log])).values()];
  const versions: HistoryVersionIndex = new Map();
  for (const log of entries) {
    const version = versionOf(log);
    if (version !== undefined) versions.set(version, versions.has(version) ? null : log);
  }
  const dayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: HISTORY_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const days = new Map<string, HistoryDay>();
  const lastInstant = entries.at(-1)?.created_at;
  for (const log of entries) {
    const kind = eventKind(log);
    const version = versionOf(log);
    const candidate = version !== undefined && version > 1 ? versions.get(version - 1) : undefined;
    const previous = candidate?.product_id === log.product_id && Date.parse(candidate.created_at) <= Date.parse(log.created_at)
      ? candidate
      : undefined;
    const event: HistoryEvent = {
      id: log.id, created_at: log.created_at, kind, changes: changesFor(log, previous, kind),
      previousPageNeeded: hasMore && candidate === undefined && version !== undefined && version > 1 &&
        (kind === "update" || kind === "price_rule") && log.created_at === lastInstant,
    };
    const key = dayKey.format(new Date(log.created_at));
    const group = days.get(key);
    if (group) group.events.push(event);
    else days.set(key, { key, day: log.created_at, events: [event] });
  }
  return [...days.values()];
}
