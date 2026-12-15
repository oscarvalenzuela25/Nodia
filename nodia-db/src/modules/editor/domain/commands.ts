import {
  stableDiagramJson,
  type DiagramArea, type DiagramDocument, type DiagramEntityId, type DiagramEnum,
  type DiagramField, type DiagramNote, type DiagramRelationship, type DiagramTable, type DiagramType, type DiagramView,
  type DiagramViewport, type LegacyJsonObject,
} from "../../library/domain/document";
import { getDialect, planDialectChange, type EditorDomainOptions } from "./dialects";
import { editorError } from "./editorError";
import { arrangeTables, moveEntities, type EditorEntityPosition } from "./geometry";
import { detectRelationships, flipRelationship, validateRelationship } from "./relationships";
import { removeNamedType, saveEnum, saveType } from "./schemaTypes";
import { replaceAt, requireId, requireName, requirePosition, requireSize, requireUniqueName, type Position } from "./schemaUtils";
import {
  addField, addTable, duplicateTable, patchField, patchTable, removeField, removeTables, reorderField, reorderTable, withContent,
  type TableChanges, type FieldChanges,
} from "./tables";
import { buildViewQuery } from "./views";

export { EditorCommandError, type EditorErrorCode } from "./editorError";
export { cardinalities, createRelationship, detectRelationships } from "./relationships";
export { createTable, createTableWithPrimaryKey, createField, type TableChanges, type FieldChanges } from "./tables";

export type EditorCommand =
  | { readonly type: "table.add"; readonly table: DiagramTable }
  | { readonly type: "table.patch"; readonly id: DiagramEntityId; readonly changes: TableChanges }
  | { readonly type: "table.remove"; readonly ids: readonly DiagramEntityId[] }
  | { readonly type: "table.reorder"; readonly id: DiagramEntityId; readonly toIndex: number }
  | { readonly type: "table.duplicate"; readonly id: DiagramEntityId; readonly newId: DiagramEntityId; readonly name?: string }
  | { readonly type: "field.add"; readonly tableId: DiagramEntityId; readonly field: DiagramField }
  | { readonly type: "field.patch"; readonly tableId: DiagramEntityId; readonly fieldId: DiagramEntityId; readonly changes: FieldChanges }
  | { readonly type: "field.remove"; readonly tableId: DiagramEntityId; readonly fieldId: DiagramEntityId }
  | { readonly type: "field.reorder"; readonly tableId: DiagramEntityId; readonly fieldId: DiagramEntityId; readonly toIndex: number }
  | { readonly type: "relationship.save"; readonly relationship: DiagramRelationship }
  | { readonly type: "relationship.remove"; readonly id: DiagramEntityId }
  | { readonly type: "relationship.flip"; readonly id: DiagramEntityId }
  | { readonly type: "relationship.detect" }
  | { readonly type: "entities.move"; readonly positions: readonly EditorEntityPosition[] }
  | { readonly type: "layout.arrange" }
  | { readonly type: "viewport.set"; readonly viewport: DiagramViewport }
  | { readonly type: "database.change"; readonly database: string }
  | { readonly type: "view.save"; readonly view: DiagramView }
  | { readonly type: "view.remove"; readonly id: DiagramEntityId }
  | { readonly type: "note.save"; readonly note: DiagramNote }
  | { readonly type: "note.remove"; readonly id: DiagramEntityId }
  | { readonly type: "area.save"; readonly area: DiagramArea }
  | { readonly type: "area.remove"; readonly id: DiagramEntityId }
  | { readonly type: "enum.save"; readonly value: DiagramEnum; readonly previousName?: string }
  | { readonly type: "enum.remove"; readonly name: string }
  | { readonly type: "type.save"; readonly value: DiagramType; readonly previousName?: string }
  | { readonly type: "type.remove"; readonly name: string };

export type EditorCommandOptions = EditorDomainOptions & { readonly targetCustomTypes?: readonly string[] };

export function createView(id: DiagramEntityId, name: string, position: Position): DiagramView {
  return { id, name, ...position, color: "", baseTableId: null, joins: [], columns: [], conditions: [], materialized: false, comment: "" };
}

export function createNote(id: DiagramEntityId, title: string, position: Position): DiagramNote {
  return { id, title, ...position, color: "", content: "", width: 200, height: 140 };
}

export function createArea(id: DiagramEntityId, name: string, position: Position): DiagramArea {
  return { id, name, ...position, color: "", width: 320, height: 240 };
}

type Identified = LegacyJsonObject & { readonly id: DiagramEntityId };

function saveRecord<T extends Identified>(
  records: readonly T[], incoming: T, validate: (value: T, previous?: T) => T,
): readonly T[] {
  requireId(incoming.id);
  const index = records.findIndex((record) => record.id === incoming.id);
  const previous = records[index] as T | undefined;
  const candidate = validate(previous ? { ...previous, ...incoming } : incoming, previous);
  if (!previous) return [...records, candidate];
  return stableDiagramJson(previous) === stableDiagramJson(candidate) ? records : replaceAt(records, index, candidate);
}

function removeRecord<T extends Identified>(records: readonly T[], id: DiagramEntityId) {
  const index = records.findIndex((record) => record.id === id);
  if (index < 0) editorError("missing-entity");
  return records.toSpliced(index, 1);
}

function keepRowExtras(rows: readonly LegacyJsonObject[], previous: readonly LegacyJsonObject[] | undefined) {
  if (!previous?.length) return rows;
  const byId = new Map(previous.filter((row) => row.id !== undefined).map((row) => [row.id, row]));
  return rows.map((row) => ({ ...byId.get(row.id), ...row }));
}

function saveView(document: DiagramDocument, view: DiagramView) {
  const views = saveRecord(document.content.views, view, (value, previous) => {
    requirePosition(value);
    const name = requireName(value.name);
    if (name !== previous?.name) {
      requireUniqueName(name, [...document.content.tables, ...document.content.views.filter((record) => record.id !== view.id)]);
    }
    const dialect = getDialect(document.database);
    if (value.materialized === true && previous?.materialized !== true && !dialect.hasMaterializedViews) {
      editorError("unsupported-feature", "materialized");
    }
    const joins = keepRowExtras(value.joins, previous?.joins);
    const columns = keepRowExtras(value.columns, previous?.columns);
    const conditions = keepRowExtras(value.conditions, previous?.conditions);
    const next = { ...value, name, joins, columns, conditions };
    const projectionChanged = !previous ||
      stableDiagramJson([joins, columns, conditions, value.baseTableId]) !==
      stableDiagramJson([previous.joins, previous.columns, previous.conditions, previous.baseTableId]);
    const hasProjection = value.baseTableId !== null || joins.length || columns.length || conditions.length;
    if (hasProjection && projectionChanged && buildViewQuery(next, document.content.tables, dialect.id).issues.length) {
      editorError("invalid-reference");
    }
    return next;
  });
  return withContent(document, { views });
}

function saveLink(document: DiagramDocument, relationship: DiagramRelationship) {
  const relationships = saveRecord(document.content.relationships, relationship, (value, previous) => {
    const [first, ...rest] = value.fields;
    const merge = (pair: typeof first) => ({
      ...previous?.fields.find((entry) => entry.startFieldId === pair.startFieldId && entry.endFieldId === pair.endFieldId),
      ...pair,
    });
    if (!first) editorError("invalid-reference");
    return validateRelationship(document, { ...value, fields: [merge(first), ...rest.map(merge)] }, previous);
  });
  return withContent(document, { relationships });
}

export function applyEditorCommand(document: DiagramDocument, command: EditorCommand, options: EditorCommandOptions = {}): DiagramDocument {
  switch (command.type) {
    case "table.add": return addTable(document, command.table, options);
    case "table.patch": return patchTable(document, command.id, command.changes);
    case "table.remove": return removeTables(document, command.ids);
    case "table.reorder": return reorderTable(document, command.id, command.toIndex);
    case "table.duplicate": return duplicateTable(document, command.id, command.newId, command.name);
    case "field.add": return addField(document, command.tableId, command.field, options);
    case "field.patch": return patchField(document, command.tableId, command.fieldId, command.changes, options);
    case "field.remove": return removeField(document, command.tableId, command.fieldId);
    case "field.reorder": return reorderField(document, command.tableId, command.fieldId, command.toIndex);
    case "relationship.save": return saveLink(document, command.relationship);
    case "relationship.remove": return withContent(document, { relationships: removeRecord(document.content.relationships, command.id) });
    case "relationship.flip": {
      const previous = document.content.relationships.find((item) => item.id === command.id);
      if (!previous) editorError("missing-entity");
      return saveLink(document, flipRelationship(previous));
    }
    case "relationship.detect": {
      const detected = detectRelationships(document);
      return detected.length ? withContent(document, { relationships: [...document.content.relationships, ...detected] }) : document;
    }
    case "entities.move": return moveEntities(document, command.positions);
    case "layout.arrange": return arrangeTables(document);
    case "viewport.set": {
      const { viewport } = command;
      requirePosition(viewport.pan);
      requireSize(viewport.zoom);
      const next: DiagramViewport = { zoom: viewport.zoom, pan: { ...document.viewport.pan, ...viewport.pan } };
      return stableDiagramJson(next) === stableDiagramJson(document.viewport) ? document : { ...document, viewport: next };
    }
    case "database.change": return planDialectChange(document, command.database, { customTypes: options.targetCustomTypes }).document;
    case "view.save": return saveView(document, command.view);
    case "view.remove": return withContent(document, { views: removeRecord(document.content.views, command.id) });
    case "note.save": {
      const notes = saveRecord(document.content.notes, command.note, (note) => {
        requirePosition(note);
        requireSize(note.height);
        if (note.width !== undefined) requireSize(note.width);
        return { ...note, title: requireName(note.title) };
      });
      return withContent(document, { notes });
    }
    case "note.remove": return withContent(document, { notes: removeRecord(document.content.notes, command.id) });
    case "area.save": {
      const areas = saveRecord(document.content.areas, command.area, (area) => {
        requirePosition(area);
        requireSize(area.width);
        requireSize(area.height);
        return { ...area, name: requireName(area.name) };
      });
      return withContent(document, { areas });
    }
    case "area.remove": return withContent(document, { areas: removeRecord(document.content.areas, command.id) });
    case "enum.save": return saveEnum(document, command.value, command.previousName);
    case "enum.remove": return removeNamedType(document, "enums", command.name);
    case "type.save": return saveType(document, command.value, command.previousName, options);
    case "type.remove": return removeNamedType(document, "types", command.name);
  }
}
