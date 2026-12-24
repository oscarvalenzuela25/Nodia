import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import type { CanvasEntity } from "../../../../modules/editor/components/DiagramCanvas";
import EditorInspector, { type StructureState } from "../../../../modules/editor/components/EditorInspector";
import { applyEditorCommand, createField, createRelationship, createTable, type EditorCommand } from "../../../../modules/editor/domain/commands";
import { createEmptyDiagram, type DiagramDocument } from "../../../../modules/library/domain/document";
import en from "../../../../translate/en/editor.json";

const i18n = createInstance();
await i18n.init({ lng: "en", resources: { en: { editor: en } }, defaultNS: "editor", ns: ["editor"] });

const base = createEmptyDiagram({ id: "schema", name: "Store", database: "postgresql" });
const parent = {
  ...createTable(7, "customers", { x: 300, y: 80 }),
  fields: [{ ...createField(0, "id", "INT"), primary: true }],
};
const child = {
  ...createTable("7", "orders", { x: -100, y: 0 }),
  color: "#124f78cc",
  fields: [createField(0, "id", "INT"), createField(1, "customer_id", "INT")],
  indices: [{ id: 1, fields: ["customer_id"], name: "idx_customer", unique: false }],
};
const fixture: DiagramDocument = {
  ...base, content: {
    ...base.content, tables: [parent, child],
    relationships: [{
      ...createRelationship("link", child.id, parent.id, [{ startFieldId: 1, endFieldId: 0 }]),
      name: "fk_customer",
    }],
  },
};

function setup(initialSelection: CanvasEntity[] = []) {
  const user = userEvent.setup();
  const commit = vi.fn<(command: EditorCommand) => void>();
  const select = vi.fn<(entity: CanvasEntity) => void>();
  const locate = vi.fn<(entity: CanvasEntity) => void>();
  const open = vi.fn();
  function Panel() {
    const [document, setDocument] = useState(fixture);
    const [selection, setSelection] = useState(initialSelection);
    const [state, setState] = useState<StructureState>({ kind: "table", filter: "" });
    return <EditorInspector document={document} customTypes={[]} selection={selection} state={state} onStateChange={setState}
      readOnly={false} select={(entity) => { select(entity); setSelection([entity]); }} locate={locate}
      add={vi.fn()} toggleVisibility={vi.fn()} open={open} duplicate={vi.fn()} remove={vi.fn()} confirmRemove={vi.fn()}
      commit={(command) => {
        commit(command);
        try {
          setDocument(applyEditorCommand(document, command));
          return true;
        } catch {
          return false;
        }
      }} />;
  }
  render(<I18nextProvider i18n={i18n}><Panel /></I18nextProvider>);
  return { user, select, commit, locate, open };
}

describe("diagram structure", () => {
  it("highlights canvas selection and edits the exact table opened by the outline despite matching string and numeric IDs", async () => {
    const { user, select, commit, locate } = setup([{ kind: "table", id: parent.id }]);

    expect(screen.getByText("customers").closest("summary")).toHaveAttribute("aria-current", "true");
    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();

    await user.click(screen.getByText("orders"));
    expect(select).toHaveBeenCalledWith({ kind: "table", id: child.id });
    expect(screen.getByText("customers").closest("summary")).not.toHaveAttribute("aria-current");
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveValue("orders");

    await user.clear(name);
    await user.type(name, "customer_orders{Enter}");
    expect(commit).toHaveBeenLastCalledWith({ type: "table.patch", id: child.id, changes: { name: "customer_orders" } });
    expect(screen.getByText("customer_orders")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Center customer_orders on canvas" }));
    expect(locate).toHaveBeenCalledWith({ kind: "table", id: child.id });
  });

  it("previews the native table color without changing historical opacity and commits the final selection once", async () => {
    const { user, commit } = setup();
    await user.click(screen.getByText("orders"));
    const picker = screen.getByLabelText(en.choose_color);
    expect(picker).toHaveAttribute("type", "color");
    expect(picker).toHaveValue("#124f78");
    fireEvent.change(picker, { target: { value: "#124f78" } });
    fireEvent.input(picker, { target: { value: "#2385bd" } });
    expect(commit).not.toHaveBeenCalled();

    fireEvent.change(picker, { target: { value: "#098077" } });
    expect(commit).toHaveBeenCalledExactlyOnceWith({
      type: "table.patch", id: child.id, changes: { color: "#098077" },
    });
    expect(picker).toHaveValue("#098077");
  });

  it("shows a disabled grip and puts table actions in the keyboard-accessible plus menu", async () => {
    const { user, open } = setup();
    await user.click(screen.getByText("customers"));
    const columns = within(screen.getByRole("list", { name: en.columns }));
    expect(columns.getByRole("button", { name: "Reorder id" })).toBeVisible();
    expect(columns.getByRole("button", { name: "Reorder id" })).toBeDisabled();
    expect(screen.queryByText("Indexes (0)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.field_add })).toBeEnabled();

    const trigger = screen.getByRole("button", { name: en.structure.table_add_actions });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const menu = within(screen.getByRole("menu", { name: en.structure.table_add_actions }));
    expect(menu.getByRole("menuitem", { name: en.table_comment_add })).toHaveFocus();
    expect(menu.getByRole("menuitem", { name: en.table_edit })).toBeVisible();
    expect(menu.getByRole("menuitem", { name: en.unique_constraint_add })).toBeEnabled();
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: en.index_add }));
    expect(open).toHaveBeenCalledExactlyOnceWith({ kind: "constraints", tableId: parent.id, add: "index" }, trigger);
  });

  it("keeps a rejected field-name draft local and applies the correct field by identity", async () => {
    const { user, commit, open } = setup();
    await user.click(screen.getByText("orders"));
    const name = screen.getByRole("textbox", { name: "Name of customer_id" });

    await user.clear(name);
    await user.type(name, "id{Enter}");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveValue("id");
    await user.keyboard("{Escape}");
    expect(name).toHaveValue("customer_id");

    const field = within(name.closest("li")!);
    await user.click(field.getByRole("button", { name: "Not null" }));
    expect(commit).toHaveBeenLastCalledWith({
      type: "field.patch", tableId: child.id, fieldId: 1, changes: { notNull: true },
    });
    expect(field.getByRole("button", { name: "Not null" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByText("Indexes (1)"));
    expect(screen.getByText("idx_customer")).toBeVisible();
    const constraints = screen.getByRole("button", { name: en.constraints });
    await user.click(constraints);
    expect(open).toHaveBeenLastCalledWith({ kind: "constraints", tableId: child.id }, constraints);
  });

  it("reorders a field from its keyboard-accessible grip menu", async () => {
    const { user, commit } = setup();
    await user.click(screen.getByText("orders"));
    const handle = screen.getByRole("button", { name: "Reorder customer_id" });
    handle.focus();
    await user.keyboard("{Enter}");
    const moveUp = screen.getByRole("menuitem", { name: "Move customer_id up" });
    expect(moveUp).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(commit).toHaveBeenLastCalledWith({ type: "field.reorder", tableId: child.id, fieldId: 1, toIndex: 0 });
    expect(within(screen.getByRole("list", { name: en.columns })).getAllByRole("textbox").map((input) =>
      input.getAttribute("aria-label"))).toEqual(["Name of customer_id", "Name of id"]);
  });

  it("applies field options together and restores focus to the field action", async () => {
    const { user, commit } = setup();
    await user.click(screen.getByText("orders"));
    const actions = screen.getByRole("button", { name: "Actions for customer_id" });
    await user.click(actions);
    const properties = within(screen.getByRole("dialog", { name: "Actions for customer_id" }));
    expect(properties.queryByRole("button", { name: /^Move customer_id/ })).not.toBeInTheDocument();
    await user.type(properties.getByRole("textbox", { name: en.default_value }), "0");
    await user.click(properties.getByRole("checkbox", { name: en.unique }));
    expect(commit).not.toHaveBeenCalled();

    await user.click(properties.getByRole("button", { name: en.apply }));
    expect(commit).toHaveBeenCalledExactlyOnceWith({
      type: "field.patch", tableId: child.id, fieldId: 1, changes: { default: "0", unique: true },
    });
    expect(actions).toHaveFocus();
    await user.click(actions);
    expect(screen.getByRole("textbox", { name: en.default_value })).toHaveValue("0");
    expect(screen.getByRole("checkbox", { name: en.unique })).toBeChecked();
  });

  it("edits an index in place while preserving its columns and identity", async () => {
    const { user, commit } = setup();
    await user.click(screen.getByText("orders"));
    await user.click(screen.getByText("Indexes (1)"));
    await user.click(screen.getByRole("button", { name: "Index settings for idx_customer" }));
    const properties = within(screen.getByRole("dialog", { name: "Index settings for idx_customer" }));
    await user.click(properties.getByRole("checkbox", { name: en.unique }));
    await user.click(properties.getByRole("button", { name: en.apply }));

    expect(commit).toHaveBeenCalledExactlyOnceWith({
      type: "table.patch", id: child.id, changes: { indices: [{ ...child.indices[0], unique: true }] },
    });
    expect(screen.queryByRole("dialog", { name: "Index settings for idx_customer" })).not.toBeInTheDocument();
  });

  it("reorders the intended table through the menu while the outline is filtered", async () => {
    const { user, commit } = setup();
    const filter = screen.getByRole("searchbox", { name: "Filter entities" });
    await user.type(filter, "orders");

    await user.click(screen.getByRole("button", { name: "Reorder orders" }));
    await user.click(screen.getByRole("menuitem", { name: "Move orders up" }));
    expect(commit).toHaveBeenLastCalledWith({ type: "table.reorder", id: child.id, toIndex: 0 });

    await user.clear(filter);
    const rows = within(screen.getByRole("tabpanel", { name: "Tables (2)" })).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector("summary")?.textContent)).toEqual(["orders", "customers"]);
  });

  it("filters tables by field and switches categories with keyboard navigation", async () => {
    const { user, select } = setup();
    await user.type(screen.getByRole("searchbox", { name: "Filter entities" }), "CUSTOMER_ID");
    expect(screen.getByText("orders")).toBeVisible();
    expect(screen.queryByText("customers")).not.toBeInTheDocument();

    const tabs = within(screen.getByRole("tablist", { name: "Schema entities" }));
    await user.click(tabs.getByRole("tab", { name: "Tables (2)" }));
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(tabs.getByRole("tab", { name: "Relationships (1)" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByText("fk_customer"));
    expect(select).toHaveBeenCalledWith({ kind: "relationship", id: "link" });
    expect(screen.getByText("orders.customer_id")).toBeVisible();
    expect(screen.getByText("customers.id")).toBeVisible();
  });
});
