/// <reference types="node" />

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  applyEditorCommand as apply, createArea, createField, createNote, createRelationship, createTable, createView,
  createTableWithPrimaryKey, detectRelationships, EditorCommandError, type EditorCommand,
} from "../../../modules/editor/domain/commands";
import { baseDataType, diagnoseDiagram, dialectIds, getDialect, planDialectChange } from "../../../modules/editor/domain/dialects";
import { placeDiagramEntity } from "../../../modules/editor/domain/geometry";
import { buildViewQuery, type ViewCondition, type ViewJoin } from "../../../modules/editor/domain/views";
import {
  createEmptyDiagram, type DiagramDocument, type DiagramEntityId, type DiagramTable,
} from "../../../modules/library/domain/document";
import { decodeLegacyDocument, encodeLegacyDocument } from "../../../modules/library/legacy/documentCodec";

function fresh(database = "postgresql") {
  return createEmptyDiagram({ id: "test", name: "Lab editor", database });
}

function applyAll(document: DiagramDocument, ...commands: EditorCommand[]) {
  return commands.reduce((current, command) => apply(current, command), document);
}

function fixture() {
  const path = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../ops/lab/nodia-db/folder/Levantamiento de campo.json");
  const content: unknown = JSON.parse(readFileSync(path, "utf8"));
  return decodeLegacyDocument(content, { sourceKey: "folder:field-test" });
}

function baseTable(id: DiagramEntityId, name: string, fieldNames: readonly string[]): DiagramTable {
  return {
    ...createTable(id, name, { x: 20, y: 25 }),
    fields: fieldNames.map((fieldName, index) => createField(index, fieldName, "INTEGER")),
  };
}

describe("editor commands", () => {
  it("saves a camera explicitly without moving model entities or fitting again", () => {
    const opened = fixture();
    const unframed: DiagramDocument = { ...opened, viewport: { ...opened.viewport, fitOnOpen: true } };
    const next = apply(unframed, { type: "viewport.set", viewport: unframed.viewport });

    expect(next.content).toBe(opened.content);
    expect(next.viewport).toEqual(opened.viewport);
    expect(decodeLegacyDocument(encodeLegacyDocument(next)).viewport).toEqual(opened.viewport);
    expect(apply(next, { type: "viewport.set", viewport: next.viewport })).toBe(next);
  });

  it("creates an editable integer primary key for every supported dialect", () => {
    for (const database of dialectIds) {
      const document = fresh(database);
      const table = createTableWithPrimaryKey("table", "orders", { x: 0, y: 0 }, "initial-key");
      const added = apply(document, { type: "table.add", table });
      expect(added.content.tables[0].fields).toEqual([
        expect.objectContaining({ id: "initial-key", name: "id", type: "INTEGER", primary: true, increment: false }),
      ]);
      const edited = apply(added, {
        type: "field.patch", tableId: "table", fieldId: "initial-key", changes: { name: "reference", primary: false },
      });
      expect(edited.content.tables[0].fields[0]).toMatchObject({ id: "initial-key", name: "reference", primary: false });
    }
  });

  it("places new entities near the viewport without covering a wide, populated table", () => {
    const document = { ...fresh(), viewport: { zoom: 1, pan: { x: 40, y: 60 } } };
    const first = placeDiagramEntity(document, 320);
    const table = {
      ...createTable("first", "accounts", first), width: 320,
      fields: Array.from({ length: 6 }, (_, index) => createField(index, `field_${index}`, "INTEGER")),
    };
    const populated = apply(document, { type: "table.add", table });
    const second = placeDiagramEntity(populated);
    expect(first).toEqual({ x: -120, y: -30 });
    expect(second).toEqual({ x: -70, y: -238 });
    expect(second.y + 180).toBeLessThan(first.y);
    expect(populated.content.tables[0]).toMatchObject(first);
  });

  it("renames a field referenced by compound constraints and retains its ID and fixture metadata", () => {
    const before = fixture();
    const result = apply(before, { type: "field.patch", tableId: "sample", fieldId: "sample-sector", changes: { name: "Sector" } });
    expect(result.content.tables[1].indices[0].fields).toEqual(["Sector", "relay_id"]);
    expect(result.content.relationships).toBe(before.content.relationships);
    expect(result.content.notes).toBe(before.content.notes);
    expect(result.metadata).toBe(before.metadata);
    expect(result.viewport).toBe(before.viewport);
    expect(before.content.tables[1].indices[0].fields).toEqual(["sector_id", "relay_id"]);
    expect(decodeLegacyDocument(encodeLegacyDocument(result, "folder")).content).toEqual(result.content);
  });

  it("validates precision per dialect and preserves an unedited historical size", () => {
    const table = baseTable("accounts", "accounts", ["balance"]);
    const patch = (changes: Partial<typeof table.fields[number]>): EditorCommand =>
      ({ type: "field.patch", tableId: table.id, fieldId: 0, changes });
    const sqlServer = apply(fresh("transactsql"), { type: "table.add", table });
    const postgres = apply(fresh(), { type: "table.add", table });

    expect(apply(sqlServer, patch({ size: "MAX" })).content.tables[0].fields[0].size).toBe("MAX");
    expect(() => apply(postgres, patch({ size: "MAX" }))).toThrowError(EditorCommandError);
    expect(() => apply(postgres, patch({ size: "0" }))).toThrowError(EditorCommandError);
    expect(apply(postgres, patch({ size: "10,-2", default: 0 })).content.tables[0].fields[0])
      .toMatchObject({ size: "10,-2", default: 0 });

    const historical = { ...postgres, content: { ...postgres.content, tables: [
      { ...table, fields: [{ ...table.fields[0], size: 0 }] },
    ] } };
    expect(apply(historical, patch({ comment: "Revisado" })).content.tables[0].fields[0])
      .toMatchObject({ size: 0, comment: "Revisado" });
  });

  it("reorders the structure while keeping table positions and relationships intact", () => {
    const before = fixture();
    const [first, second] = before.content.tables;
    expect(apply(before, { type: "table.reorder", id: first.id, toIndex: 0 })).toBe(before);
    const reordered = apply(before, { type: "table.reorder", id: first.id, toIndex: 1 });
    expect(reordered.content.tables[0]).toBe(second);
    expect(reordered.content.tables[1]).toBe(first);
    expect(reordered.content.relationships).toBe(before.content.relationships);
    expect(reordered.viewport).toBe(before.viewport);
  });

  it("removes dependent compound FK, indices and view entries as one change", () => {
    const before = fixture();
    const edited = apply(before, { type: "field.remove", tableId: "sample", fieldId: "sample-sector" });
    expect(edited.content.relationships).toEqual([]);
    expect(edited.content.tables[1].indices).toEqual([]);
    expect(edited.content.views[0]).toBe(before.content.views[0]);
    const dropsViewField = apply(edited, { type: "field.remove", tableId: "sample", fieldId: "sample-value" });
    expect(dropsViewField.content.views[0].columns).toEqual([]);
    expect(dropsViewField.content.views[0].conditions).toEqual([]);
    expect(dropsViewField.content.views[0].baseTableId).toBe("sample");
    expect(dropsViewField.content.areas).toBe(before.content.areas);
  });

  it("compares both table and field IDs without coercion when deleting", () => {
    const left = { ...baseTable(0, "left_table", ["a"]), fields: [createField(1, "num", "INTEGER"), createField("1", "str", "INTEGER")] };
    const right = baseTable("0", "right_table", ["id"]);
    const before = applyAll(fresh(),
      { type: "table.add", table: left },
      { type: "table.add", table: right },
      {
        type: "relationship.save",
        relationship: createRelationship(0, 0, "0", [{ startFieldId: "1", endFieldId: 0 }]),
      },
    );
    const removedField = apply(before, { type: "field.remove", tableId: 0, fieldId: 1 });
    expect(removedField.content.tables[0].fields.map(({ id }) => id)).toEqual(["1"]);
    expect(removedField.content.relationships).toEqual(before.content.relationships);
    const removedTable = apply(removedField, { type: "table.remove", ids: [0] });
    expect(removedTable.content.tables.map(({ id }) => id)).toEqual(["0"]);
    expect(removedTable.content.relationships).toEqual([]);
  });

  it("preserves initial inheritance through a rename, rejects cycles and detaches children on deletion", () => {
    const before = applyAll(fresh(),
      { type: "table.add", table: baseTable("1", "parent", ["id"]) },
      { type: "table.add", table: { ...baseTable("2", "child", []), inherits: ["parent"] } },
    );
    expect(() => apply(before, { type: "table.patch", id: "1", changes: { inherits: ["child"] } }))
      .toThrowError(expect.objectContaining({ code: "invalid-reference" }));
    const renamed = apply(before, { type: "table.patch", id: "1", changes: { name: "renamed" } });
    expect(renamed.content.tables[1].inherits).toEqual(["renamed"]);
    expect(apply(renamed, { type: "table.remove", ids: ["1"] }).content.tables[0].inherits).toEqual([]);
  });

  it("accepts anonymous DBML indices and preserves composite primary-key order on duplication", () => {
    const table = baseTable("accounts", "accounts", ["id", "tenant_id"]);
    const added = apply(fresh(), {
      type: "table.add",
      table: {
        ...table, dbmlPrimaryOrder: [1, 0],
        fields: table.fields.map((field) => ({ ...field, primary: true })),
        indices: [{ name: "", fields: ["id", "tenant_id"], unique: true }],
      },
    });
    const result = apply(added, { type: "table.duplicate", id: "accounts", newId: "copy" });
    expect(result.content.tables[1].indices).toEqual(added.content.tables[0].indices);
    expect(result.content.tables[1].dbmlPrimaryOrder).toEqual(["copy:field:1", "copy:field:0"]);
  });

  it("duplicates with fresh field identities and keeps constraints by column name", () => {
    const before = fixture();
    const result = apply(before, { type: "table.duplicate", id: "sample", newId: "copy" });
    expect(result.content.tables.at(-1)?.name).toBe(before.content.tables[1].name + "_copy");
    expect(result.content.tables.at(-1)?.fields[0].id).not.toBe(before.content.tables[1].fields[0].id);
    expect(result.content.tables.at(-1)?.indices).toEqual(before.content.tables[1].indices);
    expect(result.content.relationships).toBe(before.content.relationships);
    const reordered = apply(result, { type: "field.reorder", tableId: "copy", fieldId: "copy:field:0", toIndex: 2 });
    expect(reordered.content.tables.at(-1)?.fields.map(({ id }) => id).slice(0, 3)).toEqual(["copy:field:1", "copy:field:2", "copy:field:0"]);
  });

  it("detects a complete composite FK in key order and is idempotent", () => {
    const parent = baseTable("accounts", "accounts", ["region", "id"]);
    const document = applyAll(fresh(),
      { type: "table.add", table: { ...parent, fields: parent.fields.map((field) => ({ ...field, primary: true })) } },
      { type: "table.add", table: baseTable("orders", "orders", ["account_id", "account_region"]) },
      { type: "table.add", table: baseTable("partial", "partial", ["account_id"]) },
    );
    expect(detectRelationships(document)).toHaveLength(1);
    const result = apply(document, { type: "relationship.detect" });
    expect(result.content.relationships[0].fields).toEqual([
      { startFieldId: 1, endFieldId: 0 }, { startFieldId: 0, endFieldId: 1 },
    ]);
    expect(result.content.relationships[0].startTableId).toBe("orders");
    expect(apply(result, { type: "relationship.detect" })).toBe(result);
    const flipped = apply(result, { type: "relationship.flip", id: result.content.relationships[0].id });
    expect(flipped.content.relationships[0]).toMatchObject({
      startTableId: "accounts", endTableId: "orders", cardinality: "one_to_many",
      fields: [{ startFieldId: 0, endFieldId: 1 }, { startFieldId: 1, endFieldId: 0 }],
    });
  });

  it("rejects incompatible FK endpoints, unsupported engine actions and repeated groups", () => {
    const target = baseTable("a", "accounts", ["id"]);
    const source = baseTable("b", "orders", ["account_id"]);
    const before = applyAll(fresh("mysql"), { type: "table.add", table: target }, { type: "table.add", table: source });
    const relation = createRelationship("fk", "b", "a", [{ startFieldId: 0, endFieldId: 0 }]);
    expect(() => apply(before, { type: "relationship.save", relationship: { ...relation, deleteConstraint: "Set default" } }))
      .toThrowError(expect.objectContaining({ code: "unsupported-action" }));
    const incompatible = apply(before, { type: "field.patch", tableId: "b", fieldId: 0, changes: { unsigned: true } });
    expect(() => apply(incompatible, { type: "relationship.save", relationship: relation }))
      .toThrowError(expect.objectContaining({ code: "incompatible-fields" }));
    const valid = apply(before, { type: "relationship.save", relationship: relation });
    expect(() => apply(valid, { type: "relationship.save", relationship: { ...relation, id: "second", name: "second" } }))
      .toThrowError(expect.objectContaining({ code: "duplicate-relationship" }));
  });

  it("applies one batch of geometry changes without moving a locked entity", () => {
    const before = applyAll(fresh(),
      { type: "table.add", table: { ...baseTable("locked", "locked_table", []), locked: true } },
      { type: "table.add", table: baseTable("free", "free_table", []) },
      { type: "area.save", area: createArea("zone", "Zone", { x: 10, y: 15 }) },
      { type: "note.save", note: { ...createNote("note", "Context", { x: 4, y: 4 }), content: "Source remains local" } },
    );
    const after = apply(before, { type: "entities.move", positions: [
      { kind: "table", id: "locked", x: 13, y: 14 },
      { kind: "area", id: "zone", x: 93, y: 94 },
      { kind: "note", id: "note", x: -2, y: -4 },
    ] });
    expect(after.content.tables).toBe(before.content.tables);
    expect(after.content.areas[0]).toMatchObject({ x: 93, y: 94 });
    expect(after.content.notes[0]).toMatchObject({ x: -2, y: -4, content: "Source remains local" });
    const arranged = apply(after, { type: "layout.arrange" });
    expect(arranged.content.tables[0]).toBe(after.content.tables[0]);
    expect(arranged.content.tables[1].x).toBeGreaterThan(260);
    expect(apply(arranged, { type: "layout.arrange" })).toBe(arranged);
  });
});

describe("dialects and view projection", () => {
  it.each([["varchar(20)", "VARCHAR"], ["INT UNSIGNED", "INT"], ["TEXT[]", "TEXT"], ["double   precision", "DOUBLE PRECISION"]])(
    "recognizes the base data type of %s", (input, expected) => expect(baseDataType(input)).toBe(expected),
  );

  it("converts unsupported types and options with an exact preview and retains model keys", () => {
    const before = applyAll(fresh(),
      { type: "table.add", table: baseTable("a", "source", ["payload"]) },
      { type: "field.patch", tableId: "a", fieldId: 0, changes: { type: "JSONB", isArray: true } },
    );
    const plan = planDialectChange(before, "sqlite");
    expect(plan.changes).toEqual([{ tableId: "a", fieldId: 0, from: "JSONB[]", to: "TEXT" }]);
    expect(plan.document.content.tables[0].fields[0]).toMatchObject({ id: 0, type: "TEXT", isArray: false });
    expect(plan.document.viewport).toBe(before.viewport);
    expect(apply(before, { type: "database.change", database: "sqlite" })).toEqual(plan.document);
    expect(getDialect("oracle").updateActions).toEqual(["No action"]);
    expect(getDialect("mssql").actions).not.toContain("Restrict");
  });

  it("uses the authorized local type catalog and keeps it outside the diagram", () => {
    const doc = apply(fresh(), { type: "table.add", table: baseTable(5, "events", []) });
    const command = { type: "field.add", tableId: 5, field: createField(2, "kind", "status_local") } as const;
    expect(() => apply(doc, command)).toThrowError(expect.objectContaining({ code: "invalid-type" }));
    const authorized = apply(doc, command, { customTypes: ["status_local"] });
    expect(authorized.content.types).toBe(doc.content.types);
    expect(diagnoseDiagram(authorized, { customTypes: ["status_local"] })).not.toContainEqual(expect.objectContaining({ code: "unknown-type" }));
    const changed = apply(authorized, { type: "database.change", database: "sqlite" });
    expect(changed.content.tables[0].fields[0].type).toBe("TEXT");
  });

  it("authors enum and domain, renames references and prevents removal of an in-use type", () => {
    const before = applyAll(fresh(),
      { type: "enum.save", value: { name: "status_enum", values: ["paid", "draft"] } },
      { type: "type.save", value: { name: "positive_cents", kind: "domain", baseType: "INTEGER", check: "VALUE > 0", fields: [] } },
      { type: "table.add", table: baseTable(4, "invoices", ["amount", "status"]) },
      { type: "field.patch", tableId: 4, fieldId: 0, changes: { type: "positive_cents" } },
      { type: "field.patch", tableId: 4, fieldId: 1, changes: { type: "status_enum[]" } },
    );
    const changed = apply(before, { type: "enum.save", previousName: "status_enum", value: { name: "state_enum", values: ["paid", "draft"] } });
    expect(changed.content.tables[0].fields[1].type).toBe("state_enum[]");
    expect(() => apply(changed, { type: "type.remove", name: "positive_cents" }))
      .toThrowError(expect.objectContaining({ code: "in-use" }));
    expect(() => apply(fresh("mysql"), { type: "enum.save", value: { name: "unsupported", values: ["paid"] } }))
      .toThrowError(EditorCommandError);
  });

  it("previews a scoped JOIN with identifier and literal quotes and cleans dependencies when removing a table", () => {
    const parent = baseTable(0, 'Order"lines', ["id"]);
    const joined = baseTable("0", "descriptions", ["code", "body"]);
    const join: ViewJoin = { id: "join", tableId: "0", type: "LEFT", on: { leftTableId: 0, leftFieldId: 0, rightFieldId: 0 } };
    const where: ViewCondition = { id: "filter", tableId: "0", fieldId: 1, connector: "AND", operator: "LIKE", value: "O'Brien" };
    const view = {
      ...createView("article", "preview", { x: 6, y: 6 }), baseTableId: 0, materialized: true,
      joins: [join], columns: [{ id: 2, tableId: "0", fieldId: 1, alias: 'report"text' }], conditions: [where],
    };
    const document = applyAll(fresh(), { type: "table.add", table: parent }, { type: "table.add", table: joined }, { type: "view.save", view });
    expect(buildViewQuery(document.content.views[0], document.content.tables, document.database)).toEqual({
      sql: [
        'SELECT "descriptions"."body" AS "report""text"',
        'FROM "Order""lines"',
        'LEFT JOIN "descriptions" ON "Order""lines"."id" = "descriptions"."code"',
        'WHERE "descriptions"."body" LIKE ' + "'O''Brien'",
      ].join("\n"),
      issues: [],
    });
    const removed = apply(document, { type: "table.remove", ids: ["0"] });
    expect(removed.content.views[0]).toMatchObject({ baseTableId: 0, joins: [], columns: [], conditions: [] });
  });
});
