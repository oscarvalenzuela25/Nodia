import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { ConstraintDialog, FieldDialog, TableCommentDialog, TableDialog } from "../../../../modules/editor/components/TableDialogs";
import { applyEditorCommand, createField, createTable, type EditorCommand } from "../../../../modules/editor/domain/commands";
import { createEmptyDiagram } from "../../../../modules/library/domain/document";
import editor from "../../../../translate/en/editor.json";
import workspace from "../../../../translate/en/workspace.json";

const i18n = createInstance();
await i18n.init({ lng: "en", resources: { en: { editor, workspace } } });

function setupDiagram() {
  const document = createEmptyDiagram({ id: "document", database: "postgresql", name: "Sample" });
  const field = { ...createField("field", "quantity", "INTEGER"), default: 0 };
  const table = {
    ...createTable("table", "orders", { x: 0, y: 0 }),
    color: "#125689cc",
    width: 340,
    fields: [field],
  };
  return { document: { ...document, content: { ...document.content, tables: [table] } }, table, field };
}

it.each([
  ["#125689cc", "#125689"],
  ["#AbC", "#aabbcc"],
  ["legacy-color-token", "#1976d2"],
])("keeps custom width and historical color %s when a table is renamed", async (color, swatch) => {
  const user = userEvent.setup();
  const { document, table } = setupDiagram();
  table.color = color;
  const onClose = vi.fn();
  const commit = vi.fn((command: EditorCommand) => {
    expect(applyEditorCommand(document, command).content.tables[0]).toMatchObject({
      name: "invoices", color, width: 340,
    });
    return true;
  });
  render(
    <I18nextProvider i18n={i18n}>
      <TableDialog document={document} table={table} commit={commit} onClose={onClose} />
    </I18nextProvider>,
  );

  const dialog = within(screen.getByRole("dialog", { name: editor.table_edit }));
  const name = dialog.getByRole("textbox", { name: editor.name });
  expect(dialog.queryByRole("spinbutton", { name: editor.width })).toBeNull();
  expect(dialog.getByRole("textbox", { name: editor.color })).toHaveValue(color);
  expect(dialog.getByLabelText(editor.choose_color)).toHaveValue(swatch);
  await user.clear(name);
  await user.type(name, "invoices");
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(commit).toHaveBeenCalledOnce();
});

it("syncs the native picker and typed color while preserving a rejected draft", async () => {
  const user = userEvent.setup();
  const { document, table } = setupDiagram();
  const onClose = vi.fn();
  const commit = vi.fn(() => false);
  render(
    <I18nextProvider i18n={i18n}>
      <TableDialog document={document} table={table} commit={commit} onClose={onClose} />
    </I18nextProvider>,
  );
  const dialog = within(screen.getByRole("dialog", { name: editor.table_edit }));
  const picker = dialog.getByLabelText(editor.choose_color);
  expect(picker).toHaveAttribute("type", "color");
  const text = dialog.getByRole("textbox", { name: editor.color });
  expect(text).toHaveAttribute("dir", "ltr");
  await user.clear(text);
  await user.type(text, "#f3z");
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  expect(await dialog.findByRole("alert")).toHaveTextContent(editor.color_invalid);
  expect(text).toHaveFocus();
  expect(text).toHaveValue("#f3z");
  expect(commit).not.toHaveBeenCalled();
  await user.clear(text);
  await user.type(text, "#f30");
  expect(picker).toHaveValue("#ff3300");
  await waitFor(() => expect(text).not.toHaveAttribute("aria-invalid", "true"));

  fireEvent.change(picker, { target: { value: "#14a26b" } });
  expect(text).toHaveValue("#14a26b");
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  await waitFor(() => expect(commit).toHaveBeenCalledWith(expect.objectContaining({
    changes: expect.objectContaining({ color: "#14a26b" }),
  })));
  expect(onClose).not.toHaveBeenCalled();
  expect(text).toHaveValue("#14a26b");

  await user.click(dialog.getByRole("button", { name: workspace.close_dialog }));
  expect(onClose).toHaveBeenCalledOnce();
});

it("keeps numeric defaults and submits the selected field properties", async () => {
  const user = userEvent.setup();
  const { document, table, field } = setupDiagram();
  const onClose = vi.fn();
  const commit = vi.fn(() => true);
  render(
    <I18nextProvider i18n={i18n}>
      <FieldDialog document={document} table={table} field={field} commit={commit} onClose={onClose} customTypes={[]} />
    </I18nextProvider>,
  );
  const dialog = within(screen.getByRole("dialog", { name: editor.field_edit }));
  const properties = within(dialog.getByRole("group", { name: editor.field_properties }));
  await user.click(properties.getByRole("checkbox", { name: editor.not_null }));
  await user.click(dialog.getByRole("button", { name: editor.apply }));

  await waitFor(() => expect(commit).toHaveBeenCalledWith(expect.objectContaining({
    type: "field.patch", fieldId: field.id,
    changes: expect.objectContaining({ default: 0, notNull: true }),
  })));
  expect(onClose).toHaveBeenCalledOnce();
});

it("edits only the table comment and preserves the draft on a rejected update", async () => {
  const user = userEvent.setup();
  const { table } = setupDiagram();
  const onClose = vi.fn();
  const commit = vi.fn(() => false);
  render(
    <I18nextProvider i18n={i18n}>
      <TableCommentDialog table={{ ...table, comment: "Before" }} commit={commit} onClose={onClose} />
    </I18nextProvider>,
  );

  const dialog = within(screen.getByRole("dialog", { name: editor.table_comment_edit }));
  const comment = dialog.getByRole("textbox", { name: editor.comment });
  expect(comment).toHaveValue("Before");
  await user.clear(comment);
  await user.type(comment, "Documented");
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  await waitFor(() => expect(commit).toHaveBeenCalledExactlyOnceWith({
    type: "table.patch", id: table.id, changes: { comment: "Documented" },
  }));
  expect(comment).toHaveValue("Documented");
  expect(onClose).not.toHaveBeenCalled();
});

it.each([
  { add: "index", title: editor.index_add, count: [2, 1] },
  { add: "unique_constraint", title: editor.unique_constraint_add, count: [1, 2] },
] as const)("adds a $add without changing the other table constraints", async ({ add, title, count }) => {
  const user = userEvent.setup();
  const { document, table, field } = setupDiagram();
  const fields = [field.name];
  const oldIndex = { id: "saved-index", name: "saved_index", unique: false, fields };
  const oldConstraint = { id: "saved-constraint", name: "saved_constraint", fields };
  const checks = [{ name: "positive", expression: "quantity > 0" }];
  const existing = { ...table, indices: [oldIndex], uniqueConstraints: [oldConstraint], sqlTableChecks: checks };
  const current = { ...document, content: { ...document.content, tables: [existing] } };
  const onClose = vi.fn();
  const commit = vi.fn((command: EditorCommand) => {
    const updated = applyEditorCommand(current, command).content.tables[0];
    expect(updated.indices).toHaveLength(count[0]);
    expect(updated.uniqueConstraints).toHaveLength(count[1]);
    expect(updated.indices[0]).toEqual(oldIndex);
    expect(updated.uniqueConstraints?.[0]).toEqual(oldConstraint);
    expect(updated.sqlTableChecks).toEqual(checks);
    return true;
  });
  render(
    <I18nextProvider i18n={i18n}>
      <ConstraintDialog table={existing} add={add} commit={commit} onClose={onClose} />
    </I18nextProvider>,
  );

  const dialog = within(screen.getByRole("dialog", { name: title }));
  await user.type(dialog.getByRole("textbox", { name: editor.name }), "new_entry");
  await user.click(dialog.getByRole("combobox", { name: editor.columns }));
  await user.click(screen.getByRole("option", { name: field.name }));
  await user.keyboard("{Escape}");
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(commit).toHaveBeenCalledOnce();
});
