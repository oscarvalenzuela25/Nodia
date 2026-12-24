import {
  stableDiagramJson,
  type DiagramContent, type DiagramDocument, type DiagramEntityId, type DiagramField, type DiagramTable,
  type DiagramUniqueConstraint,
} from "../../library/domain/document";
import { canIncrement, getDialect, isKnownDataType, type EditorDomainOptions } from "./dialects";
import { editorError } from "./editorError";
import { isEntityId, nameKey, replaceAt, requireId, requireName, requirePosition, requireSize, requireUniqueName, type Position } from "./schemaUtils";
import { pruneViewReferences } from "./views";

export type TableChanges = Partial<Pick<DiagramTable, "name" | "comment" | "color" | "indices" | "uniqueConstraints" | "inherits">> & {
  readonly locked?: boolean;
  readonly collapsed?: boolean;
  readonly hidden?: boolean;
  readonly width?: number;
};

export type FieldChanges = Partial<Pick<DiagramField, "name" | "type" | "default" | "check" | "primary" | "unique" | "notNull" | "increment" | "comment" | "size" | "values">> & {
  readonly isArray?: boolean;
  readonly unsigned?: boolean;
};

export function createTable(id: DiagramEntityId, name: string, position: Position): DiagramTable {
  return { id, name, ...position, color: "", comment: "", fields: [], indices: [], uniqueConstraints: [], inherits: [] };
}

export function createField(id: DiagramEntityId, name: string, type: string): DiagramField {
  return { id, name, type, default: "", check: "", comment: "", primary: false, unique: false, notNull: false, increment: false };
}

export function createTableWithPrimaryKey(
  id: DiagramEntityId, name: string, position: Position, primaryKeyId: DiagramEntityId,
): DiagramTable {
  const primaryKey = { ...createField(primaryKeyId, "id", "INTEGER"), primary: true };
  return { ...createTable(id, name, position), fields: [primaryKey] };
}

export function withContent(document: DiagramDocument, changes: Partial<DiagramContent>): DiagramDocument {
  const keys = Object.keys(changes) as (keyof DiagramContent)[];
  return keys.some((key) => document.content[key] !== changes[key])
    ? { ...document, content: { ...document.content, ...changes } }
    : document;
}

function tableIndex(document: DiagramDocument, id: DiagramEntityId): number {
  const index = document.content.tables.findIndex((table) => table.id === id);
  if (index < 0) editorError("missing-entity");
  return index;
}

function fieldIndex(table: DiagramTable, id: DiagramEntityId): number {
  const index = table.fields.findIndex((field) => field.id === id);
  if (index < 0) editorError("missing-entity");
  return index;
}

function validateConstraints(constraints: readonly DiagramUniqueConstraint[], table: DiagramTable) {
  const names = new Set<string>();
  const ids = new Set<DiagramEntityId>();
  const fields = new Set(table.fields.map((field) => nameKey(field.name)));
  for (const constraint of constraints) {
    if (constraint.name !== "") {
      const key = nameKey(requireName(constraint.name));
      if (names.has(key)) editorError("duplicate-name", constraint.name);
      names.add(key);
    }
    if (constraint.id !== undefined) {
      requireId(constraint.id);
      if (ids.has(constraint.id)) editorError("duplicate-id");
      ids.add(constraint.id);
    }
    const columns = constraint.fields.map(nameKey);
    if (!columns.length || new Set(columns).size !== columns.length || columns.some((column) => !fields.has(column))) {
      editorError("invalid-reference", constraint.name);
    }
  }
}

function validateInheritance(table: DiagramTable, tables: readonly DiagramTable[]) {
  const byName = new Map(tables.map((record) => [nameKey(record.name), record]));
  const queue = [...(table.inherits ?? [])].map(nameKey);
  if (queue.some((name) => !byName.has(name)) || queue.length !== new Set(queue).size) editorError("invalid-reference");
  const seen = new Set<string>();
  for (let index = 0; index < queue.length; index++) {
    const name = queue[index];
    if (name === nameKey(table.name)) editorError("invalid-reference");
    if (seen.has(name)) continue;
    seen.add(name);
    for (const ancestor of byName.get(name)?.inherits ?? []) queue.push(nameKey(ancestor));
  }
}

export function isFieldSizeValid(database: string, size: NonNullable<DiagramField["size"]>): boolean {
  if (typeof size === "number") return Number.isInteger(size) && size > 0;
  return size === "" || /^[1-9]\d*(?:\s*,\s*-?\d+)?$/.test(size)
    || (getDialect(database).id === "transactsql" && /^max$/i.test(size));
}

function validateField(
  document: DiagramDocument, field: DiagramField, existing: readonly DiagramField[],
  options: EditorDomainOptions, previous?: DiagramField,
): DiagramField {
  requireId(field.id);
  const name = field.name === previous?.name ? field.name : requireName(field.name);
  if (name !== previous?.name) requireUniqueName(name, existing.filter((item) => item.id !== field.id));
  const type = field.type.trim();
  if (field.type !== previous?.type && (!type || !isKnownDataType(document, type, options))) editorError("invalid-type", field.type);
  if (field.size !== undefined && field.size !== previous?.size && !isFieldSizeValid(document.database, field.size)) {
    editorError("invalid-size");
  }
  if (typeof field.default === "number" && !Number.isFinite(field.default)) editorError("invalid-value");
  const profile = getDialect(document.database);
  const array = field.isArray === true || /\[\s*\]/.test(field.type);
  if (!profile.hasArrays && array && (field.isArray !== previous?.isArray || field.type !== previous?.type)) {
    editorError("unsupported-feature", "array");
  }
  const unsigned = field.unsigned === true || /\bUNSIGNED\b/i.test(field.type);
  if (!profile.hasUnsignedTypes && unsigned && (field.unsigned !== previous?.unsigned || field.type !== previous?.type)) {
    editorError("unsupported-feature", "unsigned");
  }
  if (field.increment && (!canIncrement(document.database, type) || array || (profile.id === "sqlite" && !field.primary))
    && (field.increment !== previous?.increment || field.type !== previous?.type || field.isArray !== previous?.isArray || field.primary !== previous?.primary)) {
    editorError("unsupported-feature", "increment");
  }
  return name === field.name && type === field.type ? field : { ...field, name, type };
}

function renameConstraints<T extends DiagramUniqueConstraint>(
  constraints: readonly T[], from: string, to: string,
): readonly T[] {
  const key = nameKey(from);
  return constraints.map((constraint) => constraint.fields.some((name) => nameKey(name) === key)
    ? { ...constraint, fields: constraint.fields.map((name) => nameKey(name) === key ? to : name) }
    : constraint);
}

function compact<T extends object>(record: T): T {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)) as T;
}

export function addTable(document: DiagramDocument, table: DiagramTable, options: EditorDomainOptions): DiagramDocument {
  requireId(table.id);
  requirePosition(table);
  const old = document.content.tables;
  if (old.some(({ id }) => id === table.id)) editorError("duplicate-id");
  const name = requireName(table.name);
  requireUniqueName(name, [...old, ...document.content.views]);
  if (table.width !== undefined) {
    if (typeof table.width !== "number") editorError("invalid-size");
    requireSize(table.width);
  }
  const ids = new Set<DiagramEntityId>();
  const fields: DiagramField[] = [];
  for (const field of table.fields) {
    if (ids.has(field.id)) editorError("duplicate-id");
    ids.add(field.id);
    fields.push(validateField(document, field, fields, options));
  }
  const next = { ...table, name, fields };
  validateConstraints([...next.indices, ...(next.uniqueConstraints ?? [])], next);
  if (next.inherits?.length) {
    if (!getDialect(document.database).hasInheritance) editorError("unsupported-feature", "inherits");
    validateInheritance(next, [...old, next]);
  }
  return withContent(document, { tables: [...old, next] });
}

export function patchTable(document: DiagramDocument, id: DiagramEntityId, changes: TableChanges): DiagramDocument {
  const old = document.content.tables;
  const index = tableIndex(document, id);
  const current = old[index];
  const next = compact({ ...current, ...changes });
  const renamed = next.name !== current.name;
  if (renamed) {
    next.name = requireName(next.name);
    requireUniqueName(next.name, [...old.filter((table) => table.id !== id), ...document.content.views]);
  }
  if (changes.width !== undefined) requireSize(changes.width);
  if (changes.indices !== undefined || changes.uniqueConstraints !== undefined) {
    validateConstraints([...next.indices, ...(next.uniqueConstraints ?? [])], next);
  }
  let tables = replaceAt(old, index, stableDiagramJson(next) === stableDiagramJson(current) ? current : next);
  if (renamed) {
    tables = tables.map((table) => table.inherits?.some((name) => nameKey(name) === nameKey(current.name))
      ? { ...table, inherits: table.inherits.map((name) => nameKey(name) === nameKey(current.name) ? next.name : name) }
      : table);
  }
  if (changes.inherits !== undefined) {
    if (changes.inherits.length && !getDialect(document.database).hasInheritance) editorError("unsupported-feature", "inherits");
    validateInheritance(tables[index], tables);
  }
  return withContent(document, { tables });
}

export function removeTables(document: DiagramDocument, ids: readonly DiagramEntityId[]): DiagramDocument {
  const selected = new Set(ids);
  if (!selected.size) return document;
  const removing = document.content.tables.filter((table) => selected.has(table.id));
  if (removing.length !== selected.size) editorError("missing-entity");
  const names = new Set(removing.map((table) => nameKey(table.name)));
  const tables = document.content.tables.filter((table) => !selected.has(table.id)).map((table) => {
    if (!table.inherits) return table;
    const inherits = table.inherits.filter((name) => !names.has(nameKey(name)));
    return inherits.length === table.inherits.length ? table : { ...table, inherits };
  });
  const relationships = document.content.relationships.filter((link) => !selected.has(link.startTableId) && !selected.has(link.endTableId));
  const views = pruneViewReferences(document.content.views, (tableId) => isEntityId(tableId) && selected.has(tableId));
  return withContent(document, { tables, relationships, views });
}

export function duplicateTable(document: DiagramDocument, id: DiagramEntityId, newId: DiagramEntityId, desiredName?: string): DiagramDocument {
  const current = document.content.tables[tableIndex(document, id)];
  requireId(newId);
  if (document.content.tables.some((table) => table.id === newId)) editorError("duplicate-id");
  const records = [...document.content.tables, ...document.content.views];
  const copyName = current.name + "_copy";
  const usedNames = new Set(records.map((table) => nameKey(table.name)));
  let name = desiredName === undefined ? copyName : requireName(desiredName);
  if (desiredName === undefined) {
    for (let suffix = 2; usedNames.has(nameKey(name)); suffix++) name = copyName + "_" + suffix;
  }
  requireUniqueName(name, records);
  const snapshot = structuredClone(current);
  const newFields = new Map<DiagramEntityId, string>();
  const fields = snapshot.fields.map((field, index) => {
    const id = String(newId) + ":field:" + index;
    newFields.set(field.id, id);
    return { ...field, id };
  });
  const order = Array.isArray(snapshot.dbmlPrimaryOrder) ? snapshot.dbmlPrimaryOrder.flatMap((key: unknown) => {
    const replacement = isEntityId(key) ? newFields.get(key) : undefined;
    return replacement === undefined ? [] : [replacement];
  }) : undefined;
  const copy: DiagramTable = {
    ...snapshot, id: newId, name, x: current.x + 28, y: current.y + 28,
    locked: false, hidden: false, fields,
    ...(order ? { dbmlPrimaryOrder: order } : {}),
  };
  return withContent(document, { tables: [...document.content.tables, copy] });
}

export function addField(document: DiagramDocument, tableId: DiagramEntityId, field: DiagramField, options: EditorDomainOptions) {
  const tables = document.content.tables;
  const index = tableIndex(document, tableId);
  const table = tables[index];
  if (table.fields.some(({ id }) => id === field.id)) editorError("duplicate-id");
  const next = validateField(document, field, table.fields, options);
  return withContent(document, { tables: replaceAt(tables, index, { ...table, fields: [...table.fields, next] }) });
}

export function patchField(
  document: DiagramDocument, tableId: DiagramEntityId, id: DiagramEntityId, changes: FieldChanges, options: EditorDomainOptions,
): DiagramDocument {
  const tables = document.content.tables;
  const index = tableIndex(document, tableId);
  const current = tables[index];
  const position = fieldIndex(current, id);
  const oldField = current.fields[position];
  const next = validateField(document, compact({ ...oldField, ...changes }), current.fields, options, oldField);
  if (stableDiagramJson(next) === stableDiagramJson(oldField)) return document;
  const table = { ...current, fields: replaceAt(current.fields, position, next) };
  if (next.name !== oldField.name) {
    table.indices = renameConstraints(table.indices, oldField.name, next.name);
    if (table.uniqueConstraints) table.uniqueConstraints = renameConstraints(table.uniqueConstraints, oldField.name, next.name);
  }
  return withContent(document, { tables: replaceAt(tables, index, table) });
}

export function removeField(document: DiagramDocument, tableId: DiagramEntityId, id: DiagramEntityId): DiagramDocument {
  const old = document.content.tables;
  const index = tableIndex(document, tableId);
  const table = old[index];
  const oldName = nameKey(table.fields[fieldIndex(table, id)].name);
  const keeps = (record: DiagramUniqueConstraint) => !record.fields.some((name) => nameKey(name) === oldName);
  const tables = replaceAt(old, index, {
    ...table, fields: table.fields.filter((field) => field.id !== id), indices: table.indices.filter(keeps),
    ...(table.uniqueConstraints ? { uniqueConstraints: table.uniqueConstraints.filter(keeps) } : {}),
  });
  const relationships = document.content.relationships.filter((link) => !link.fields.some((pair) =>
    (link.startTableId === tableId && pair.startFieldId === id) || (link.endTableId === tableId && pair.endFieldId === id),
  ));
  const views = pruneViewReferences(document.content.views, (table, field) => table === tableId && field === id);
  return withContent(document, { tables, relationships, views });
}

function reorderAt<T>(items: readonly T[], current: number, toIndex: number): readonly T[] {
  if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= items.length) editorError("invalid-value");
  if (current === toIndex) return items;
  return items.toSpliced(current, 1).toSpliced(toIndex, 0, items[current]);
}

export function reorderTable(document: DiagramDocument, id: DiagramEntityId, toIndex: number): DiagramDocument {
  const tables = document.content.tables;
  const next = reorderAt(tables, tableIndex(document, id), toIndex);
  return next === tables ? document : withContent(document, { tables: next });
}

export function reorderField(document: DiagramDocument, tableId: DiagramEntityId, id: DiagramEntityId, toIndex: number): DiagramDocument {
  const old = document.content.tables;
  const index = tableIndex(document, tableId);
  const table = old[index];
  const current = fieldIndex(table, id);
  const fields = reorderAt(table.fields, current, toIndex);
  return fields === table.fields ? document : withContent(document, { tables: replaceAt(old, index, { ...table, fields }) });
}
