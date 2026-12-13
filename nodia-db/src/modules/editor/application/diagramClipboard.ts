import { create } from "zustand";
import type {
  DiagramContent, DiagramDocument, DiagramEntityId, DiagramTable, LegacyJsonObject,
} from "../../library/domain/document";
import { decodeLegacyDocument } from "../../library/legacy/documentCodec";
import type { CanvasEntity } from "../components/DiagramCanvas/types";
import type { EditorCommand } from "../domain/commands";
import { placeDiagramEntity } from "../domain/geometry";
import { defaultTableWidth, linkedFieldsByTable, positiveSize, tableHeight, viewHeight, visibleTableFields } from "../domain/nodeDimensions";
import { isEntityId, isJsonObject, nameKey } from "../domain/schemaUtils";

export type DiagramClipboard = Pick<DiagramContent, "tables" | "relationships" | "notes" | "areas" | "views">;

type ClipboardState = { data: DiagramClipboard | null; set: (data: DiagramClipboard) => void };

export const useDiagramClipboard = create<ClipboardState>((set) => ({ data: null, set: (data) => set({ data }) }));

const clipboardFormat = "nodia-db-clipboard";
const clipboardVersion = 1;
const maxClipboardBytes = 2 * 1024 * 1024;
const clipboardCollections = ["tables", "relationships", "notes", "areas", "views"] as const;

export function copyDiagramSelection(content: DiagramContent, selection: readonly CanvasEntity[]): DiagramClipboard {
  const ids = {
    table: new Set<DiagramEntityId>(), note: new Set<DiagramEntityId>(),
    area: new Set<DiagramEntityId>(), view: new Set<DiagramEntityId>(),
  };
  for (const { kind, id } of selection) if (kind !== "relationship") ids[kind].add(id);
  const tables = content.tables.filter(({ id }) => ids.table.has(id));
  const tableIds = new Set(tables.map(({ id }) => id));
  return {
    tables,
    relationships: content.relationships.filter(({ startTableId, endTableId }) => tableIds.has(startTableId) && tableIds.has(endTableId)),
    notes: content.notes.filter(({ id }) => ids.note.has(id)),
    areas: content.areas.filter(({ id }) => ids.area.has(id)),
    views: content.views.filter(({ id }) => ids.view.has(id)),
  };
}

function fitsClipboard(text: string) {
  return text.length <= maxClipboardBytes && new TextEncoder().encode(text).byteLength <= maxClipboardBytes;
}

export function serializeDiagramClipboard(data: DiagramClipboard): string {
  const { tables, relationships, notes, areas, views } = data;
  const text = JSON.stringify({ format: clipboardFormat, version: clipboardVersion, data: { tables, relationships, notes, areas, views } });
  if (!fitsClipboard(text)) throw new RangeError("Diagram clipboard is larger than 2 MiB");
  return text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function legacyCollection(value: Record<string, unknown>): typeof clipboardCollections[number] | undefined {
  const has = (key: string) => Object.hasOwn(value, key);
  if (has("fields")) return "tables";
  if (has("baseTableId") || has("joins") || has("columns") || has("conditions")) return "views";
  if (has("title") || has("content")) return "notes";
  if (has("width") && has("height")) return "areas";
  return undefined;
}

export function parseDiagramClipboard(text: string): DiagramClipboard | null {
  if (!fitsClipboard(text)) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (!isRecord(value)) return null;
    let payload: Record<string, unknown>;
    if (value.format === clipboardFormat) {
      const data = value.data;
      if (value.version !== clipboardVersion || !isRecord(data) || !clipboardCollections.every((key) => Array.isArray(data[key]))) {
        return null;
      }
      payload = Object.fromEntries(clipboardCollections.map((key) => [key, data[key]]));
    } else {
      const collection = legacyCollection(value);
      if (!collection) return null;
      payload = { tables: [], [collection]: [value] };
    }
    const { tables, relationships, notes, areas, views } = decodeLegacyDocument(payload, { sourceKey: clipboardFormat }).content;
    return tables.length || notes.length || areas.length || views.length ? { tables, relationships, notes, areas, views } : null;
  } catch {
    return null;
  }
}

function allocateNames(used: readonly string[]) {
  const names = new Set(used.map(nameKey));
  const nextSuffix = new Map<string, number>();
  return (name: string) => {
    const prefix = name.trim() + "_copy";
    const key = nameKey(prefix);
    let counter = nextSuffix.get(key) ?? 1;
    let candidate = counter === 1 ? prefix : prefix + "_" + counter;
    while (names.has(nameKey(candidate))) {
      counter += 1;
      candidate = prefix + "_" + counter;
    }
    nextSuffix.set(key, counter + 1);
    names.add(nameKey(candidate));
    return candidate;
  };
}

function inheritanceOrder(tables: readonly DiagramTable[]) {
  const records = new Map(tables.map((table) => [nameKey(table.name), table]));
  const remaining = new Map<DiagramTable, number>();
  const children = new Map<DiagramTable, DiagramTable[]>();
  const ready: DiagramTable[] = [];
  for (const table of tables) {
    let count = 0;
    for (const name of table.inherits ?? []) {
      const parent = records.get(nameKey(name));
      if (!parent) continue;
      const group = children.get(parent) ?? [];
      group.push(table);
      children.set(parent, group);
      count += 1;
    }
    remaining.set(table, count);
    if (!count) ready.push(table);
  }
  for (let i = 0; i < ready.length; i++) {
    for (const child of children.get(ready[i]) ?? []) {
      const count = (remaining.get(child) ?? 1) - 1;
      remaining.set(child, count);
      if (!count) ready.push(child);
    }
  }
  return [...ready, ...tables.filter((table) => remaining.get(table))];
}

function clipboardPlacement(document: DiagramDocument, data: DiagramClipboard) {
  const linked = linkedFieldsByTable(data.relationships);
  const bounds = [
    ...data.tables.map((table) => ({
      x: table.x, y: table.y, width: positiveSize(table.width, defaultTableWidth),
      height: tableHeight(visibleTableFields(table, linked.get(table.id)).length, table.collapsed === true),
    })),
    ...data.views.map(({ x, y, width }) => ({ x, y, width: positiveSize(width, defaultTableWidth), height: viewHeight })),
    ...data.notes.map(({ x, y, width, height }) => ({ x, y, width: positiveSize(width, 240), height })),
    ...data.areas,
  ];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { x, y, width, height } of bounds) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  const anchor = placeDiagramEntity(document, right - left, bottom - top);
  return ({ x, y }: { x: number; y: number }) => ({
    x: anchor.x + x - left, y: anchor.y + y - top, locked: false, hidden: false,
  });
}

export function buildPasteCommands(document: DiagramDocument, data: DiagramClipboard): { commands: EditorCommand[]; selection: CanvasEntity[] } {
  const commands: EditorCommand[] = [];
  const selection: CanvasEntity[] = [];
  if (!data.tables.length && !data.notes.length && !data.areas.length && !data.views.length) return { commands, selection };

  const { content } = document;
  const schemaName = allocateNames([...content.tables, ...content.views].map(({ name }) => name));
  const relationshipName = allocateNames(content.relationships.map(({ name }) => name));
  const noteTitle = allocateNames(content.notes.map(({ title }) => title));
  const areaName = allocateNames(content.areas.map(({ name }) => name));
  const placed = clipboardPlacement(document, data);
  const tableIds = new Map<DiagramEntityId, DiagramEntityId>();
  const tableNames = new Map<string, string>();
  const tables = data.tables.map((item) => {
    const id = crypto.randomUUID();
    const name = schemaName(item.name);
    tableIds.set(item.id, id);
    tableNames.set(nameKey(item.name), name);
    selection.push({ kind: "table", id });
    return { ...item, ...placed(item), id, name };
  }).map((table) => table.inherits?.length ? {
    ...table, inherits: table.inherits.map((name) => tableNames.get(nameKey(name)) ?? name),
  } : table);
  for (const table of inheritanceOrder(tables)) commands.push({ type: "table.add", table });

  for (const item of data.relationships) {
    const startTableId = tableIds.get(item.startTableId);
    const endTableId = tableIds.get(item.endTableId);
    if (startTableId === undefined || endTableId === undefined) continue;
    const id = crypto.randomUUID();
    const relationship = {
      ...item, id, name: relationshipName(item.name), startTableId, endTableId, locked: false, hidden: false,
    };
    commands.push({ type: "relationship.save", relationship });
  }

  function remap(record: LegacyJsonObject, key: string): LegacyJsonObject {
    const old = record[key];
    const changed = isEntityId(old) ? tableIds.get(old) : undefined;
    return changed === undefined ? record : { ...record, [key]: changed };
  }
  const cloneRow = (item: LegacyJsonObject) => ({ ...remap(item, "tableId"), id: crypto.randomUUID() });
  for (const item of data.views) {
    const id = crypto.randomUUID();
    const view = {
      ...item, ...placed(item), id, name: schemaName(item.name),
      baseTableId: item.baseTableId === null ? null : tableIds.get(item.baseTableId) ?? item.baseTableId,
      joins: item.joins.map((row) => isJsonObject(row.on)
        ? { ...cloneRow(row), on: remap(remap(row.on, "leftTableId"), "rightTableId") }
        : cloneRow(row)),
      columns: item.columns.map(cloneRow), conditions: item.conditions.map(cloneRow),
    };
    commands.push({ type: "view.save", view });
    selection.push({ kind: "view", id });
  }
  for (const item of data.notes) {
    const id = crypto.randomUUID();
    commands.push({ type: "note.save", note: { ...item, ...placed(item), id, title: noteTitle(item.title) } });
    selection.push({ kind: "note", id });
  }
  for (const item of data.areas) {
    const id = crypto.randomUUID();
    commands.push({ type: "area.save", area: { ...item, ...placed(item), id, name: areaName(item.name) } });
    selection.push({ kind: "area", id });
  }
  return { commands, selection };
}
