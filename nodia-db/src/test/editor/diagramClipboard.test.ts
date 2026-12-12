import { describe, expect, it } from "vitest";
import {
  buildPasteCommands, copyDiagramSelection, parseDiagramClipboard, serializeDiagramClipboard,
} from "../../modules/editor/application/diagramClipboard";
import {
  applyEditorCommand, createArea, createField, createNote, createRelationship, createTable, createView,
} from "../../modules/editor/domain/commands";
import { createEmptyDiagram, type DiagramDocument } from "../../modules/library/domain/document";

const empty = createEmptyDiagram({ id: "clipboard-test", name: "Clipboard", database: "postgresql" });
const parent = {
  ...createTable(0, "parents", { x: 32, y: 70 }), locked: true,
  fields: [createField(0, "id", "INTEGER"), createField("code", "code", "INTEGER")],
};
const child = {
  ...createTable("0", "children", { x: 320, y: 70 }), hidden: true,
  fields: [createField(0, "parent_id", "INTEGER"), createField("code", "parent_code", "INTEGER")],
};
const link = createRelationship("link", child.id, parent.id, [
  { startFieldId: 0, endFieldId: 0 },
  { startFieldId: "code", endFieldId: "code" },
]);
const note = { ...createNote(0, "Notes", { x: 32, y: 280 }), content: "Taken at ground level", locked: true };
const area = { ...createArea(0, "Survey", { x: 8, y: 40 }), height: 410 };
const view = {
  ...createView(0, "parent_view", { x: 335, y: 270 }), baseTableId: parent.id,
  joins: [{ id: "j", tableId: child.id, type: "INNER", on: { leftTableId: parent.id, leftFieldId: 0, rightFieldId: 0 } }],
  columns: [{ id: "c", tableId: child.id, fieldId: "code" }],
  conditions: [{ id: "where", tableId: parent.id, fieldId: 0, connector: "AND", operator: ">", value: 0 }],
};
const source: DiagramDocument = {
  ...empty,
  content: { ...empty.content, tables: [parent, child], relationships: [link], notes: [note], areas: [area], views: [view] },
};

describe("diagram clipboard", () => {
  it("round trips a mixed selection between documents with scoped IDs and a compound FK", () => {
    const copied = copyDiagramSelection(source.content, [
      { kind: "table", id: 0 }, { kind: "table", id: "0" }, { kind: "note", id: 0 }, { kind: "area", id: 0 }, { kind: "view", id: 0 },
    ]);
    const payload = parseDiagramClipboard(serializeDiagramClipboard(copied));
    expect(payload).toEqual(copied);
    if (!payload) throw new Error("Clipboard fixture did not decode");

    const destination: DiagramDocument = { ...source, id: "paste-destination" };
    const result = buildPasteCommands(destination, payload);
    const pasted = result.commands.reduce((document, command) => applyEditorCommand(document, command), destination);
    const [newParent, newChild] = pasted.content.tables.slice(2);
    const newNote = pasted.content.notes[1];
    const newArea = pasted.content.areas[1];
    const newView = pasted.content.views[1];
    expect(result.selection).toEqual([
      { kind: "table", id: newParent.id }, { kind: "table", id: newChild.id },
      { kind: "view", id: newView.id }, { kind: "note", id: newNote.id }, { kind: "area", id: newArea.id },
    ]);
    expect(new Set(result.selection.map(({ id }) => id)).size).toBe(5);
    expect(newParent).toMatchObject({ name: "parents_copy", fields: parent.fields, locked: false });
    expect(newChild).toMatchObject({ name: "children_copy", fields: child.fields, hidden: false });
    expect(newNote).toMatchObject({ content: note.content, locked: false });
    expect(newNote.x - newArea.x).toBe(note.x - area.x);
    expect(newNote.y - newArea.y).toBe(note.y - area.y);
    expect(pasted.content.relationships[1]).toMatchObject({
      startTableId: newChild.id, endTableId: newParent.id, fields: link.fields,
    });
    expect(newView).toMatchObject({
      baseTableId: newParent.id,
      joins: [{ tableId: newChild.id, on: { leftTableId: newParent.id, leftFieldId: 0, rightFieldId: 0 } }],
      columns: [{ tableId: newChild.id, fieldId: "code" }],
      conditions: [{ tableId: newParent.id, fieldId: 0, value: 0 }],
    });
    expect(newView.joins[0].id).not.toBe("j");
    expect(pasted.content.tables[0]).toBe(parent);
  });

  it("preserves references when only the view is copied and leaves validation to the destination commands", () => {
    const copied = copyDiagramSelection(source.content, [{ kind: "view", id: 0 }]);
    const result = buildPasteCommands(source, copied);
    expect(result.commands).toHaveLength(1);
    const pasted = applyEditorCommand(source, result.commands[0]);
    expect(pasted.content.views[1]).toMatchObject({ baseTableId: 0, joins: [{ tableId: "0" }] });
    expect(() => applyEditorCommand(empty, result.commands[0])).toThrow("invalid-reference");
  });

  it("pastes inherited tables after copied ancestors and avoids names already used by views", () => {
    const inherited: DiagramDocument = {
      ...source, content: { ...source.content, tables: [{ ...child, inherits: ["parents"] }, parent] },
    };
    const destination: DiagramDocument = {
      ...empty, content: { ...empty.content, views: [createView("taken", "PARENTS_COPY", { x: 0, y: 0 })] },
    };
    const copied = copyDiagramSelection(inherited.content, [{ kind: "table", id: "0" }, { kind: "table", id: 0 }]);
    const { commands } = buildPasteCommands(destination, copied);
    const pasted = commands.reduce((document, command) => applyEditorCommand(document, command), destination);
    expect(pasted.content.tables[0].name).toBe("parents_copy_2");
    expect(pasted.content.tables[1].inherits).toEqual(["parents_copy_2"]);
  });

  it("does not copy a relationship whose endpoints were not selected", () => {
    const copied = copyDiagramSelection(source.content, [{ kind: "relationship", id: link.id }, { kind: "table", id: 0 }]);
    expect(copied.tables.map(({ id }) => id)).toEqual([0]);
    expect(copied.relationships).toEqual([]);
  });

  it.each([["tables", parent], ["notes", note], ["areas", area], ["views", view]] as const)(
    "reads the legacy single-object shape for %s",
    (collection, original) => {
      expect(parseDiagramClipboard(JSON.stringify(original))?.[collection]).toEqual([original]);
    },
  );

  it("rejects unmarked diagrams, unknown versions, dangling relationships and text above the byte limit", () => {
    const copied = copyDiagramSelection(source.content, [{ kind: "table", id: 0 }, { kind: "table", id: "0" }]);
    expect(parseDiagramClipboard(JSON.stringify(source))).toBeNull();
    expect(parseDiagramClipboard(serializeDiagramClipboard(copied).replace('"version":1', '"version":2'))).toBeNull();
    expect(parseDiagramClipboard(serializeDiagramClipboard({ ...copied, tables: [parent] }))).toBeNull();
    const largeNote = { ...note, content: "é".repeat(1024 * 1024) };
    expect(parseDiagramClipboard(JSON.stringify(largeNote))).toBeNull();
    expect(() => serializeDiagramClipboard({ ...copied, notes: [largeNote] })).toThrow(RangeError);
  });
});
