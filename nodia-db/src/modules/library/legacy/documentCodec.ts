import { isEntityId } from "../../editor/domain/schemaUtils";
import { conditionOperators, formatViewConditionValue, type ConditionOperator } from "../../editor/domain/views";
import {
  stableDiagramJson,
  type DiagramArea,
  type DiagramContent,
  type DiagramDocument,
  type DiagramEntityId,
  type DiagramEnum,
  type DiagramField,
  type DiagramIndex,
  type DiagramMetadata,
  type DiagramNote,
  type DiagramPosition,
  type DiagramRelationship,
  type DiagramTable,
  type DiagramType,
  type DiagramUniqueConstraint,
  type DiagramView,
  type DiagramViewport,
  type DocumentKind,
  type LegacyJsonObject,
  type LegacyJsonValue,
  type RelationshipFields,
} from "../domain/document";
export { sameDiagramContent } from "../domain/document";

export type LegacyDocumentFormat = "folder" | "exchange" | "zip";

type LegacyErrorCode = "invalid-value" | "alias-conflict" | "unsafe-member" | "invalid-reference";

export class LegacyDocumentError extends Error {
  readonly code: LegacyErrorCode;
  readonly path: string;

  constructor(code: LegacyErrorCode, path: string) {
    super(`${code} at ${path}`);
    this.name = "LegacyDocumentError";
    this.code = code;
    this.path = path;
  }
}

export type DecodeLegacyDocumentOptions = {
  readonly kind?: DocumentKind;
  readonly sourceKey?: string;
  readonly fallbackName?: string;
};

const MAX_JSON_DEPTH = 64;
const unsafeMembers = new Set(["__proto__", "constructor", "prototype"]);
const exchangeProjectionKey = "nodiaDbExchangeProjection";
const legacyEntityColor = "#4f46e5";
const legacyNoteColor = "#fcf7ac";
const documentKeys = new Set([
  "id", "diagramId", "templateId", "name", "title", "database",
  "lastModified", "custom", "gistId", "loadedFromGistId",
  "tables", "references", "relationships", "notes", "areas", "subjectAreas",
  "views", "types", "enums", "transform", "pan", "zoom", "fitOnOpen",
]);

function invalid(path: string): never {
  throw new LegacyDocumentError("invalid-value", path);
}

function copyJson(value: unknown, path: string, depth = 0): LegacyJsonValue {
  if (depth > MAX_JSON_DEPTH) return invalid(path);
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "object" || value === null) return invalid(path);

  if (Array.isArray(value)) {
    const copied: LegacyJsonValue[] = [];
    for (let index = 0; index < value.length; index++) {
      const entryPath = `${path}[${index}]`;
      const item = Object.getOwnPropertyDescriptor(value, String(index));
      if (!item || !("value" in item)) return invalid(entryPath);
      copied.push(copyJson(item.value, entryPath, depth + 1));
    }
    return copied;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return invalid(path);

  const copied: Record<string, LegacyJsonValue> = {};
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
    if (!descriptor.enumerable) continue;
    const memberPath = `${path}.${key}`;
    if (unsafeMembers.has(key)) throw new LegacyDocumentError("unsafe-member", memberPath);
    if (!("value" in descriptor)) return invalid(memberPath);
    copied[key] = copyJson(descriptor.value, memberPath, depth + 1);
  }
  return copied;
}

function isRecord(value: LegacyJsonValue | undefined): value is LegacyJsonObject {
  return value !== undefined && value !== null && typeof value === "object" && !Array.isArray(value);
}

function record(value: LegacyJsonValue | undefined, path: string): LegacyJsonObject {
  return isRecord(value) ? value : invalid(path);
}

function projectExchangeFields(item: LegacyJsonObject, fields: Readonly<Record<string, string | number>>): LegacyJsonObject {
  const changes = Object.entries(fields).filter(([key, value]) => item[key] !== value);
  if (!changes.length) return item;
  return {
    ...item,
    ...Object.fromEntries(changes),
    [exchangeProjectionKey]: {
      version: 1,
      fields: Object.fromEntries(changes.map(([key, value]) => [key, { original: item[key], value }])),
      ...(item[exchangeProjectionKey] === undefined ? {} : { previous: item[exchangeProjectionKey] }),
    },
  };
}

function restoreExchangeFields(item: LegacyJsonObject, allowed: readonly ("color" | "id" | "value")[]): LegacyJsonObject {
  const projection = item[exchangeProjectionKey];
  if (!isRecord(projection) || projection.version !== 1 || !isRecord(projection.fields)) return item;
  const fields = Object.entries(projection.fields);
  if (!fields.length) return item;
  const restored = { ...item };
  for (const [key, change] of fields) {
    if ((key !== "color" && key !== "id" && key !== "value") || !allowed.includes(key) || !isRecord(change)) return item;
    if (key === "color" && (typeof change.original !== "string" || typeof change.value !== "string")) return item;
    if (key === "id" && (!isEntityId(change.original) || !isEntityId(change.value))) return item;
    if (key === "value" && (typeof change.value !== "string" ||
      !(change.original === null || typeof change.original === "boolean" || Array.isArray(change.original)))) return item;
    // Keep changes that were made in the legacy editor after the export.
    if (item[key] === change.value && change.original !== undefined) restored[key] = change.original;
  }
  delete restored[exchangeProjectionKey];
  if (projection.previous !== undefined) restored[exchangeProjectionKey] = projection.previous;
  return restored;
}

function legacyColor(color: string, fallback = legacyEntityColor): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) return "#" + [...color.slice(1)].map((character) => character.repeat(2)).join("");
  return fallback;
}

function text(value: LegacyJsonValue | undefined, path: string): string {
  return typeof value === "string" ? value : invalid(path);
}

function number(value: LegacyJsonValue | undefined, path: string): number {
  return typeof value === "number" && Number.isFinite(value) ? value : invalid(path);
}

function flag(value: LegacyJsonValue | undefined, path: string): boolean {
  return typeof value === "boolean" ? value : invalid(path);
}

function entityId(value: LegacyJsonValue | undefined, path: string): DiagramEntityId {
  if (typeof value === "string" && value.trim() !== "") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  return invalid(path);
}

function mapped<T>(
  value: LegacyJsonValue | undefined,
  path: string,
  read: (item: LegacyJsonValue, path: string) => T,
): T[] {
  if (!Array.isArray(value)) return invalid(path);
  return (value as readonly LegacyJsonValue[]).map((item, index) => read(item, `${path}[${index}]`));
}

function identified<T extends { readonly id: DiagramEntityId }>(
  value: LegacyJsonValue | undefined,
  path: string,
  read: (item: LegacyJsonValue, path: string) => T,
): T[] {
  const ids = new Set<DiagramEntityId>();
  return mapped(value, path, (item, itemPath) => {
    const entry = read(item, itemPath);
    if (ids.has(entry.id)) return invalid(`${itemPath}.id`);
    ids.add(entry.id);
    return entry;
  });
}

function readAlias<T extends LegacyJsonValue>(
  primary: LegacyJsonValue | undefined,
  primaryPath: string,
  alternative: LegacyJsonValue | undefined,
  alternativePath: string,
  read: (item: LegacyJsonValue, path: string) => T,
): T | undefined {
  if (primary === undefined) {
    return alternative === undefined ? undefined : read(alternative, alternativePath);
  }
  const decoded = read(primary, primaryPath);
  if (alternative !== undefined && stableDiagramJson(decoded) !== stableDiagramJson(read(alternative, alternativePath))) {
    throw new LegacyDocumentError("alias-conflict", primaryPath);
  }
  return decoded;
}

function readPosition(item: LegacyJsonObject, path: string): DiagramPosition {
  return { x: number(item.x, `${path}.x`), y: number(item.y, `${path}.y`) };
}

function readConstraint(value: LegacyJsonValue, path: string): DiagramUniqueConstraint {
  const item = record(value, path);
  if (item.id !== undefined) entityId(item.id, `${path}.id`);
  return {
    ...item,
    name: text(item.name, `${path}.name`),
    fields: mapped(item.fields, `${path}.fields`, text),
  };
}

function readIndex(value: LegacyJsonValue, path: string): DiagramIndex {
  const item = readConstraint(value, path);
  return { ...item, unique: flag(item.unique, `${path}.unique`) };
}

function readField(value: LegacyJsonValue, path: string): DiagramField {
  const item = record(value, path);
  const defaultValue = item.default === undefined ? "" : item.default;
  if (typeof defaultValue !== "string" && typeof defaultValue !== "number" && typeof defaultValue !== "boolean") {
    return invalid(`${path}.default`);
  }
  const size = item.size;
  if (size !== undefined && typeof size !== "number" && typeof size !== "string") return invalid(`${path}.size`);
  return {
    ...item,
    id: entityId(item.id, `${path}.id`),
    name: text(item.name, `${path}.name`),
    type: text(item.type, `${path}.type`),
    default: defaultValue,
    check: item.check === undefined ? "" : text(item.check, `${path}.check`),
    primary: item.primary === undefined ? false : flag(item.primary, `${path}.primary`),
    unique: item.unique === undefined ? false : flag(item.unique, `${path}.unique`),
    notNull: item.notNull === undefined ? false : flag(item.notNull, `${path}.notNull`),
    increment: item.increment === undefined ? false : flag(item.increment, `${path}.increment`),
    comment: item.comment === undefined ? "" : text(item.comment, `${path}.comment`),
    ...(item.values === undefined ? {} : { values: mapped(item.values, `${path}.values`, text) }),
  };
}

function readTable(value: LegacyJsonValue, path: string): DiagramTable {
  const item = restoreExchangeFields(record(value, path), ["color"]);
  return {
    ...item,
    ...readPosition(item, path),
    id: entityId(item.id, `${path}.id`),
    name: text(item.name, `${path}.name`),
    color: text(item.color, `${path}.color`),
    fields: identified(item.fields, `${path}.fields`, readField),
    indices: mapped(item.indices === undefined ? [] : item.indices, `${path}.indices`, readIndex),
    comment: item.comment === undefined ? "" : text(item.comment, `${path}.comment`),
    ...(item.uniqueConstraints === undefined
      ? {}
      : { uniqueConstraints: mapped(item.uniqueConstraints, `${path}.uniqueConstraints`, readConstraint) }),
    ...(item.inherits === undefined ? {} : { inherits: mapped(item.inherits, `${path}.inherits`, text) }),
  };
}

function readRelationshipFields(value: LegacyJsonValue, path: string): RelationshipFields {
  const item = record(value, path);
  return {
    ...item,
    startFieldId: entityId(item.startFieldId, `${path}.startFieldId`),
    endFieldId: entityId(item.endFieldId, `${path}.endFieldId`),
  };
}

function readRelationship(value: LegacyJsonValue, path: string): DiagramRelationship {
  const item = record(value, path);
  const { fields, startFieldId, endFieldId, ...other } = item;
  const pairs = fields === undefined ? [] : mapped(fields, `${path}.fields`, readRelationshipFields);
  const [first, ...rest] = pairs;
  const start = startFieldId === undefined && first ? first.startFieldId : entityId(startFieldId, `${path}.startFieldId`);
  const end = endFieldId === undefined && first ? first.endFieldId : entityId(endFieldId, `${path}.endFieldId`);
  if (first && first.startFieldId !== start) throw new LegacyDocumentError("alias-conflict", `${path}.startFieldId`);
  if (first && first.endFieldId !== end) throw new LegacyDocumentError("alias-conflict", `${path}.endFieldId`);

  return {
    ...other,
    id: entityId(item.id, `${path}.id`),
    name: text(item.name, `${path}.name`),
    startTableId: entityId(item.startTableId, `${path}.startTableId`),
    endTableId: entityId(item.endTableId, `${path}.endTableId`),
    fields: [first ?? { startFieldId: start, endFieldId: end }, ...rest],
    cardinality: text(item.cardinality, `${path}.cardinality`),
    updateConstraint: text(item.updateConstraint, `${path}.updateConstraint`),
    deleteConstraint: text(item.deleteConstraint, `${path}.deleteConstraint`),
  };
}

function readNote(value: LegacyJsonValue, path: string): DiagramNote {
  const item = restoreExchangeFields(record(value, path), ["id", "color"]);
  if (item.width !== undefined) number(item.width, `${path}.width`);
  return {
    ...item,
    ...readPosition(item, path),
    id: entityId(item.id, `${path}.id`),
    title: text(item.title, `${path}.title`),
    content: text(item.content, `${path}.content`),
    height: number(item.height, `${path}.height`),
    color: text(item.color, `${path}.color`),
  };
}

function readArea(value: LegacyJsonValue, path: string): DiagramArea {
  const item = restoreExchangeFields(record(value, path), ["id", "color"]);
  return {
    ...item,
    ...readPosition(item, path),
    id: entityId(item.id, `${path}.id`),
    name: text(item.name, `${path}.name`),
    width: number(item.width, `${path}.width`),
    height: number(item.height, `${path}.height`),
    color: text(item.color, `${path}.color`),
  };
}

function readViewEntry(value: LegacyJsonValue, path: string): LegacyJsonObject {
  const item = record(value, path);
  if (item.id !== undefined) entityId(item.id, `${path}.id`);
  for (const key of ["tableId", "fieldId"] as const) {
    if (item[key] !== undefined && item[key] !== null) entityId(item[key], `${path}.${key}`);
  }
  return item;
}

function readViewJoin(value: LegacyJsonValue, path: string): LegacyJsonObject {
  const item = readViewEntry(value, path);
  text(item.type, `${path}.type`);
  if (item.on !== undefined && item.on !== null) {
    const on = record(item.on, `${path}.on`);
    for (const key of ["leftTableId", "leftFieldId", "rightFieldId"] as const) {
      if (on[key] !== undefined && on[key] !== null) entityId(on[key], `${path}.on.${key}`);
    }
  }
  return item;
}

function readView(value: LegacyJsonValue, path: string): DiagramView {
  const item = restoreExchangeFields(record(value, path), ["color"]);
  return {
    ...item,
    ...readPosition(item, path),
    id: entityId(item.id, `${path}.id`),
    name: text(item.name, `${path}.name`),
    color: text(item.color, `${path}.color`),
    baseTableId: item.baseTableId == null ? null : entityId(item.baseTableId, `${path}.baseTableId`),
    joins: mapped(item.joins === undefined ? [] : item.joins, `${path}.joins`, readViewJoin),
    columns: mapped(item.columns === undefined ? [] : item.columns, `${path}.columns`, readViewEntry),
    conditions: mapped(item.conditions === undefined ? [] : item.conditions, `${path}.conditions`,
      (value, conditionPath) => readViewEntry(restoreExchangeFields(record(value, conditionPath), ["value"]), conditionPath)),
  };
}

function readTypeField(value: LegacyJsonValue, path: string): LegacyJsonObject {
  const item = restoreExchangeFields(record(value, path), ["id"]);
  text(item.name, `${path}.name`);
  text(item.type, `${path}.type`);
  if (item.id !== undefined) entityId(item.id, `${path}.id`);
  return item;
}

function readType(value: LegacyJsonValue, path: string): DiagramType {
  const item = restoreExchangeFields(record(value, path), ["id"]);
  if (item.id !== undefined) entityId(item.id, `${path}.id`);
  return {
    ...item,
    name: text(item.name, `${path}.name`),
    fields: mapped(item.fields, `${path}.fields`, readTypeField),
    comment: item.comment === undefined ? "" : text(item.comment, `${path}.comment`),
  };
}

function readEnum(value: LegacyJsonValue, path: string): DiagramEnum {
  const item = record(value, path);
  if (item.id !== undefined) entityId(item.id, `${path}.id`);
  return {
    ...item,
    name: text(item.name, `${path}.name`),
    values: mapped(item.values, `${path}.values`, text),
  };
}

function assertRelationshipReferences(tables: readonly DiagramTable[], relationships: readonly DiagramRelationship[], path: string) {
  const fieldIds = new Map(tables.map((table) => [table.id, new Set(table.fields.map((field) => field.id))]));

  relationships.forEach((relationship, index) => {
    const relationshipPath = `${path}[${index}]`;
    const startFields = fieldIds.get(relationship.startTableId);
    const endFields = fieldIds.get(relationship.endTableId);
    if (!startFields) throw new LegacyDocumentError("invalid-reference", `${relationshipPath}.startTableId`);
    if (!endFields) throw new LegacyDocumentError("invalid-reference", `${relationshipPath}.endTableId`);

    relationship.fields.forEach((pair, pairIndex) => {
      const pairPath = `${relationshipPath}.fields[${pairIndex}]`;
      if (!startFields.has(pair.startFieldId)) throw new LegacyDocumentError("invalid-reference", `${pairPath}.startFieldId`);
      if (!endFields.has(pair.endFieldId)) throw new LegacyDocumentError("invalid-reference", `${pairPath}.endFieldId`);
    });
  });
}

function readContent(root: LegacyJsonObject): DiagramContent {
  const tables = identified(root.tables, "$.tables", readTable);
  const relationships = readAlias(
    root.relationships, "$.relationships", root.references, "$.references",
    (value, path) => identified(value, path, readRelationship),
  ) ?? [];
  assertRelationshipReferences(tables, relationships, root.relationships === undefined ? "$.references" : "$.relationships");

  return {
    tables,
    relationships,
    notes: identified(root.notes === undefined ? [] : root.notes, "$.notes", readNote),
    areas: readAlias(
      root.subjectAreas, "$.subjectAreas", root.areas, "$.areas",
      (value, path) => identified(value, path, readArea),
    ) ?? [],
    views: identified(root.views === undefined ? [] : root.views, "$.views", readView),
    types: mapped(root.types === undefined ? [] : root.types, "$.types", readType),
    enums: mapped(root.enums === undefined ? [] : root.enums, "$.enums", readEnum),
  };
}

function readPan(value: LegacyJsonValue, path: string): DiagramPosition {
  const pan = record(value, path);
  return { ...pan, ...readPosition(pan, path) };
}

function readZoom(value: LegacyJsonValue, path: string): number {
  const zoom = number(value, path);
  return zoom > 0 ? zoom : invalid(path);
}

function readViewport(root: LegacyJsonObject, transform: LegacyJsonObject): DiagramViewport {
  const pan = readAlias(root.pan, "$.pan", transform.pan, "$.transform.pan", readPan);
  const zoom = readAlias(root.zoom, "$.zoom", transform.zoom, "$.transform.zoom", readZoom);
  const fitOnOpen = root.fitOnOpen === undefined
    ? pan === undefined && zoom === undefined
    : flag(root.fitOnOpen, "$.fitOnOpen");
  return {
    pan: pan ?? { x: 0, y: 0 },
    zoom: zoom ?? 1,
    ...(fitOnOpen ? { fitOnOpen: true } : {}),
  };
}

function readLastModified(value: LegacyJsonValue | undefined): string | null {
  if (value == null) return null;
  const date = text(value, "$.lastModified");
  return Number.isFinite(Date.parse(date)) ? date : invalid("$.lastModified");
}

function rootExtras(root: LegacyJsonObject): LegacyJsonObject {
  return Object.fromEntries(Object.entries(root).filter(([key]) => !documentKeys.has(key)));
}

function readMetadata(root: LegacyJsonObject, kind: DocumentKind, extraTransform: LegacyJsonObject): DiagramMetadata {
  const custom = root.custom;
  if (custom !== undefined && typeof custom !== "number" && typeof custom !== "boolean") return invalid("$.custom");

  return {
    lastModified: readLastModified(root.lastModified),
    ...(root.id === undefined ? {} : { legacyLocalId: entityId(root.id, "$.id") }),
    ...(custom === undefined && kind === "diagram" ? {} : { custom: custom ?? 1 }),
    ...(root.gistId === undefined ? {} : { gistId: text(root.gistId, "$.gistId") }),
    ...(root.loadedFromGistId === undefined ? {} : { loadedFromGistId: text(root.loadedFromGistId, "$.loadedFromGistId") }),
    extras: {
      ...rootExtras(root),
      ...(Object.keys(extraTransform).length ? { transform: extraTransform } : {}),
    },
  };
}

function determineKind(root: LegacyJsonObject, requested: DocumentKind | undefined): DocumentKind {
  if (root.diagramId !== undefined && root.templateId !== undefined) {
    throw new LegacyDocumentError("alias-conflict", "$.templateId");
  }
  if (requested === "diagram" && root.templateId !== undefined) {
    throw new LegacyDocumentError("alias-conflict", "$.templateId");
  }
  if (requested === "template" && root.diagramId !== undefined) {
    throw new LegacyDocumentError("alias-conflict", "$.diagramId");
  }
  return requested ?? (root.templateId === undefined ? "diagram" : "template");
}

function readDocumentId(value: LegacyJsonValue, path: string): string {
  const id = text(value, path);
  if (id.trim() === "" || id === "." || id === ".." || id.includes("/") || id.includes("\\") || /[\uD800-\uDFFF]/u.test(id)) {
    return invalid(path);
  }
  return id;
}

function legacyId(kind: DocumentKind, localId: DiagramEntityId | undefined, sourceKey: string | undefined, fallback: LegacyJsonObject): string {
  if (typeof localId === "number") return `legacy-${kind}-number-${localId}`;

  const identity = localId !== undefined ? ["id", localId] : sourceKey ? ["source", sourceKey] : ["content", fallback];
  const canonical = stableDiagramJson(identity);
  let low = 0x811c9dc5;
  let high = 0x9e3779b9;
  for (let index = 0; index < canonical.length; index++) {
    const unit = canonical.charCodeAt(index);
    low = Math.imul(low ^ unit, 0x01000193);
    high = Math.imul(high ^ unit, 0x5bd1e995);
  }
  const hex = (hash: number) => (hash >>> 0).toString(16).padStart(8, "0");
  return `legacy-${kind}-${hex(high)}${hex(low)}`;
}

/** Accepts parsed JSON. Byte and archive-entry limits belong to the file reader. */
export function decodeLegacyDocument(input: unknown, options: DecodeLegacyDocumentOptions = {}): DiagramDocument {
  const root = record(copyJson(input, "$"), "$");
  const kind = determineKind(root, options.kind);
  const name = readAlias(root.name, "$.name", root.title, "$.title", text) ?? options.fallbackName ?? "";
  const database = root.database === undefined ? "generic" : text(root.database, "$.database");
  if (database.trim() === "") return invalid("$.database");
  const transform = root.transform === undefined ? {} : record(root.transform, "$.transform");
  const extraTransform = Object.fromEntries(Object.entries(transform).filter(([key]) => key !== "pan" && key !== "zoom"));
  const viewport = readViewport(root, transform);
  const content = readContent(root);
  const metadata = readMetadata(root, kind, extraTransform);
  const idKey = kind === "template" ? "templateId" : "diagramId";
  // A missing camera used to hash as the default pan and zoom. Keep the library identity
  // for those same files when their initial framing behavior changes.
  const identityViewport = { pan: viewport.pan, zoom: viewport.zoom };
  const id = root[idKey] === undefined
    ? legacyId(kind, metadata.legacyLocalId, options.sourceKey,
      { name, database, viewport: identityViewport, content, extras: metadata.extras })
    : readDocumentId(root[idKey], `$.${idKey}`);

  return { schemaVersion: 1, id, kind, name, database, metadata, content, viewport };
}

function projectExchangeType(type: DiagramType): LegacyJsonObject {
  const asStringId = (item: LegacyJsonObject) =>
    typeof item.id === "number" ? projectExchangeFields(item, { id: String(item.id) }) : item;
  return { ...asStringId(type), comment: type.comment ?? "", fields: type.fields.map(asStringId) };
}

function projectExchangeView(
  view: DiagramView, tables: ReadonlyMap<DiagramEntityId, DiagramTable>, database: string,
): LegacyJsonObject {
  const conditions = view.conditions.map((condition) => {
    const { operator, value, tableId, fieldId } = condition;
    if (!(typeof value === "boolean" || value === null || Array.isArray(value)) ||
      !isEntityId(tableId) || !isEntityId(fieldId) || !conditionOperators.includes(operator as ConditionOperator)) return condition;
    const field = tables.get(tableId)?.fields.find(({ id }) => id === fieldId);
    const literal = field && formatViewConditionValue(operator as ConditionOperator, value, field, database);
    // The legacy view editor accepts a virtual SQL literal as text, including parenthesized IN lists.
    return literal === undefined ? condition : projectExchangeFields(condition, { value: literal.trim() });
  });
  return { ...projectExchangeFields(view, { color: legacyColor(view.color) }), conditions };
}

export function encodeLegacyDocument(document: DiagramDocument, format: LegacyDocumentFormat = "exchange"): LegacyJsonObject {
  const { metadata, viewport, content, id, name, kind, database } = document;
  const relationships = content.relationships.map((relationship) => ({
    ...relationship,
    startFieldId: relationship.fields[0].startFieldId,
    endFieldId: relationship.fields[0].endFieldId,
  }));
  const exchange = format === "exchange";
  const tables = exchange ? new Map(content.tables.map((table) => [table.id, table])) : undefined;
  const naming: LegacyJsonObject = exchange || (format === "zip" && kind === "template") ? { title: name } : { name };
  // The legacy editor uses the annotation ID as its index when editing or deleting it.
  const areas = exchange ? content.areas.map((item, id) => projectExchangeFields(item, { id, color: legacyColor(item.color) })) : content.areas;
  const relationshipsAndAreas: LegacyJsonObject = format === "folder"
    ? { references: relationships, areas }
    : { relationships, subjectAreas: areas };
  const transform = metadata.extras.transform;

  return {
    ...rootExtras(metadata.extras),
    ...(isRecord(transform) ? { transform: { ...transform, pan: viewport.pan, zoom: viewport.zoom } } : {}),
    ...naming,
    [kind === "template" ? "templateId" : "diagramId"]: id,
    ...(metadata.legacyLocalId === undefined ? {} : { id: metadata.legacyLocalId }),
    ...(metadata.lastModified === null ? {} : { lastModified: metadata.lastModified }),
    ...(metadata.custom === undefined ? {} : { custom: metadata.custom }),
    ...(metadata.gistId === undefined ? {} : { gistId: metadata.gistId }),
    ...(metadata.loadedFromGistId === undefined ? {} : { loadedFromGistId: metadata.loadedFromGistId }),
    database,
    tables: exchange ? content.tables.map((item) => projectExchangeFields(item, { color: legacyColor(item.color) })) : content.tables,
    notes: exchange ? content.notes.map((item, id) =>
      projectExchangeFields(item, { id, color: legacyColor(item.color, legacyNoteColor) })) : content.notes,
    views: tables ? content.views.map((item) => projectExchangeView(item, tables, database)) : content.views,
    types: exchange ? content.types.map(projectExchangeType) : content.types,
    enums: content.enums,
    ...relationshipsAndAreas,
    pan: viewport.pan,
    zoom: viewport.zoom,
    ...(viewport.fitOnOpen ? { fitOnOpen: true } : {}),
  };
}
