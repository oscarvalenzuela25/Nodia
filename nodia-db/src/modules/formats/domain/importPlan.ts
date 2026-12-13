import { planDialectChange, type DialectChange, type EditorDiagnostic } from "../../editor/domain/dialects";
import { isEntityId, isJsonObject, nameKey } from "../../editor/domain/schemaUtils";
import { stableDiagramJson, type DiagramContent, type DiagramDocument, type DiagramEntityId, type LegacyJsonObject } from "../../library/domain/document";

export type ImportMode = "append" | "replace";
export type ImportConflict = { code: "types" | "database" | "complexity"; name?: string };

export interface ImportPlan {
  document: DiagramDocument;
  renamed: readonly { from: string; to: string }[];
  conversions: readonly DialectChange[];
  limitations: readonly EditorDiagnostic[];
  conflict?: ImportConflict;
}

const measure = {
  tables: 2_000,
  fields: 50_000,
  references: 15_000,
  annotations: 15_000,
};

export function fitsDiagram(content: DiagramContent): boolean {
  return content.tables.length <= measure.tables &&
    content.tables.reduce((count, { fields }) => count + fields.length, 0) <= measure.fields &&
    content.relationships.reduce((count, { fields }) => count + fields.length, 0) <= measure.references &&
    content.notes.length + content.areas.length + content.views.length + content.enums.length + content.types.length <= measure.annotations;
}

export function hasContent(content: DiagramContent): boolean {
  return Object.values(content).some((items) => items.length > 0);
}

function namedKey(item: { readonly name: string; readonly schemaName?: unknown }) {
  const schema = typeof item.schemaName === "string" ? item.schemaName : "";
  return nameKey(schema) + "\0" + nameKey(item.name);
}

function unionDefinitions<T extends LegacyJsonObject & { readonly name: string }>(existing: readonly T[], imported: readonly T[]) {
  const byKey = new Map(existing.map((item) => [namedKey(item), item]));
  for (const item of imported) {
    const key = namedKey(item);
    const previous = byKey.get(key);
    if (previous && stableDiagramJson(previous) !== stableDiagramJson(item)) {
      return { conflict: item.name, definitions: existing };
    }
    if (!previous) byKey.set(key, item);
  }
  return { definitions: [...byKey.values()] };
}

function idsFor<T extends { readonly id: DiagramEntityId }>(current: readonly T[], incoming: readonly T[]) {
  const used = new Set(current.map(({ id }) => id));
  const reserved = new Set(incoming.map(({ id }) => id));
  const ids = new Map<DiagramEntityId, DiagramEntityId>();
  for (const { id } of incoming) {
    if (!used.has(id)) ids.set(id, id);
    else {
      let replacement = crypto.randomUUID();
      while (used.has(replacement) || reserved.has(replacement)) replacement = crypto.randomUUID();
      used.add(replacement);
      ids.set(id, replacement);
    }
  }
  return (id: DiagramEntityId) => ids.get(id) ?? id;
}

function shiftIncoming(current: DiagramContent, incoming: DiagramContent) {
  const placed = [...current.tables, ...current.notes, ...current.areas, ...current.views];
  const moving = [...incoming.tables, ...incoming.notes, ...incoming.areas, ...incoming.views];
  if (!placed.length || !moving.length) return 0;
  const edge = placed.reduce((max, box) => Math.max(max, box.x + (typeof box.width === "number" ? box.width : 220)), -Infinity);
  const start = moving.reduce((min, box) => Math.min(min, box.x), Infinity);
  return edge + 100 - start;
}

function appendContent(current: DiagramContent, incoming: DiagramContent) {
  const types = unionDefinitions(current.types, incoming.types);
  const enums = unionDefinitions(current.enums, incoming.enums);
  if (types.conflict || enums.conflict) {
    return { conflict: { code: "types", name: types.conflict ?? enums.conflict } as ImportConflict, content: current, renamed: [] };
  }
  const renamed: { from: string; to: string }[] = [];
  const used = new Set([...current.tables, ...current.views].map(namedKey));
  const names = new Map<string, string>();
  function allocateName<T extends LegacyJsonObject & { readonly name: string }>(item: T) {
    let name = item.name;
    let suffix = 1;
    while (used.has(namedKey({ ...item, name }))) {
      name = item.name + "_import" + (suffix === 1 ? "" : "_" + suffix);
      suffix += 1;
    }
    used.add(namedKey({ ...item, name }));
    if (name !== item.name) renamed.push({ from: item.name, to: name });
    return name;
  }

  const dx = shiftIncoming(current, incoming);
  const tableId = idsFor(current.tables, incoming.tables);
  const viewId = idsFor(current.views, incoming.views);
  const noteId = idsFor(current.notes, incoming.notes);
  const areaId = idsFor(current.areas, incoming.areas);
  const referenceId = idsFor(current.relationships, incoming.relationships);

  const incomingTables = incoming.tables.map((table) => {
    const name = allocateName(table);
    names.set(nameKey(table.name), name);
    return { ...table, id: tableId(table.id), name, x: table.x + dx };
  }).map((table) => table.inherits?.length ? {
    ...table, inherits: table.inherits.map((name) => names.get(nameKey(name)) ?? name),
  } : table);

  function remapRow(item: LegacyJsonObject, keys: readonly string[]): LegacyJsonObject {
    const updated = { ...item };
    for (const key of keys) if (isEntityId(updated[key])) updated[key] = tableId(updated[key]);
    return updated;
  }

  const content: DiagramContent = {
    tables: [...current.tables, ...incomingTables],
    relationships: [...current.relationships, ...incoming.relationships.map((reference) => ({
      ...reference, id: referenceId(reference.id),
      startTableId: tableId(reference.startTableId), endTableId: tableId(reference.endTableId),
    }))],
    views: [...current.views, ...incoming.views.map((view) => ({
      ...view, id: viewId(view.id), name: allocateName(view), x: view.x + dx,
      baseTableId: view.baseTableId === null ? null : tableId(view.baseTableId),
      columns: view.columns.map((row) => remapRow(row, ["tableId"])),
      conditions: view.conditions.map((row) => remapRow(row, ["tableId"])),
      joins: view.joins.map((row) => ({
        ...remapRow(row, ["tableId"]),
        ...(isJsonObject(row.on) ? { on: remapRow(row.on, ["leftTableId", "rightTableId"]) } : {}),
      })),
    }))],
    notes: [...current.notes, ...incoming.notes.map((item) => ({ ...item, id: noteId(item.id), x: item.x + dx }))],
    areas: [...current.areas, ...incoming.areas.map((item) => ({ ...item, id: areaId(item.id), x: item.x + dx }))],
    types: types.definitions,
    enums: enums.definitions,
  };
  return { content, renamed, conflict: undefined };
}

export function planImport(target: DiagramDocument, source: DiagramDocument, mode: ImportMode): ImportPlan {
  const unchanged = { document: target, renamed: [], conversions: [], limitations: [] };
  if (!fitsDiagram(source.content)) return { ...unchanged, conflict: { code: "complexity" } };
  if (mode === "replace" || !hasContent(target.content)) {
    return { ...unchanged, document: {
      ...target, database: source.database, content: source.content, viewport: source.viewport,
    } };
  }

  let incoming = source.content;
  let conversions: readonly DialectChange[] = [];
  let limitations: readonly EditorDiagnostic[] = [];
  if (source.database !== target.database) {
    try {
      const change = planDialectChange(source, target.database);
      incoming = change.document.content;
      conversions = change.changes;
      limitations = change.limitations;
    } catch {
      return { ...unchanged, conflict: { code: "database", name: target.database } };
    }
  }
  const combined = appendContent(target.content, incoming);
  if (combined.conflict) return { ...unchanged, conflict: combined.conflict };
  if (!fitsDiagram(combined.content)) return { ...unchanged, conflict: { code: "complexity" } };
  return { document: { ...target, content: combined.content }, renamed: combined.renamed, conversions, limitations };
}
