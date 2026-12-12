import { fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import DiagramCanvas from "../../../modules/editor/components/DiagramCanvas";
import type { CanvasEntity, CanvasOptions } from "../../../modules/editor/components/DiagramCanvas";
import english from "../../../modules/editor/components/DiagramCanvas/locales/en.json";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import type { DiagramField, DiagramRelationship, DiagramTable } from "../../../modules/library/domain/document";

const field: DiagramField = {
  id: 1, name: "account_id", type: "INTEGER", default: 0, check: "", primary: false, unique: false,
  notNull: true, increment: false, comment: "Account owning the order",
};
const document = createEmptyDiagram({ id: "canvas", name: "Canvas", database: "generic" });
const tables: DiagramTable[] = [
  { id: 1, name: "orders", x: 0, y: 0, color: "", comment: "Placed orders", fields: [field], indices: [] },
  { id: "1", name: "accounts", x: 340, y: 0, color: "", comment: "", fields: [{ ...field, name: "id", primary: true }], indices: [] },
  { id: "locked", name: "locked table", x: 20, y: 120, color: "", comment: "", fields: [], indices: [], locked: true },
];
const relationship: DiagramRelationship = {
  id: 1, name: "Order account", startTableId: 1, endTableId: "1", fields: [{ startFieldId: 1, endFieldId: 1 }],
  cardinality: "many_to_one", updateConstraint: "no_action", deleteConstraint: "no_action",
};

afterEach(() => vi.restoreAllMocks());

async function setup(options?: CanvasOptions) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(620);
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { canvas: english } }, ns: ["canvas"], interpolation: { escapeValue: false } });
  const onMove = vi.fn();
  const onConnect = vi.fn();
  const onResize = vi.fn();
  const onViewportChange = vi.fn();
  function CanvasFixture({ options }: { options?: CanvasOptions }) {
    const [selection, setSelection] = useState<CanvasEntity[]>([]);
    return (
      <DiagramCanvas
        document={{ ...document, content: { ...document.content, tables, relationships: [relationship] } }}
        selection={selection} onSelectionChange={setSelection}
        onMove={onMove} onConnect={onConnect} onResize={onResize} onViewportChange={onViewportChange}
        options={options}
      />
    );
  }
  const view = (options?: CanvasOptions) => <I18nextProvider i18n={i18n}><CanvasFixture options={options} /></I18nextProvider>;
  const { container, rerender } = render(view(options));
  await screen.findByRole("button", { name: "Inspect orders" });
  return { onMove, onConnect, onResize, onViewportChange, container, setOptions: (options: CanvasOptions) => rerender(view(options)) };
}

it("commits one move after release and discards a canceled pointer", async () => {
  const { onMove } = await setup();
  const grip = screen.getByRole("button", { name: "Move orders with the arrow keys" });
  expect(screen.queryByRole("button", { name: "Move locked table with the arrow keys" })).toBeNull();
  fireEvent.pointerDown(grip, { pointerId: 4, clientX: 21, clientY: 30, button: 0 });
  fireEvent.pointerMove(grip, { pointerId: 4, clientX: 41, clientY: 35 });
  expect(onMove).not.toHaveBeenCalled();
  fireEvent.pointerCancel(grip, { pointerId: 4 });
  fireEvent.pointerUp(grip, { pointerId: 4, clientX: 51, clientY: 50 });
  expect(onMove).not.toHaveBeenCalled();

  fireEvent.pointerDown(grip, { pointerId: 5, clientX: 21, clientY: 30, button: 0 });
  fireEvent.pointerMove(grip, { pointerId: 5, clientX: 40, clientY: 31 });
  fireEvent.pointerUp(grip, { pointerId: 5, clientX: 51, clientY: 50 });
  expect(onMove).toHaveBeenCalledExactlyOnceWith([{ entity: { kind: "table", id: 1 }, x: 30, y: 20 }]);
});

it("offers clickable movement and keeps number IDs distinct from text IDs", async () => {
  const { onMove } = await setup({ multiSelect: true, snap: true });
  fireEvent.click(screen.getByRole("button", { name: "Inspect orders" }));
  fireEvent.click(screen.getByRole("button", { name: "Inspect accounts" }));
  expect(screen.getByRole("button", { name: "Inspect orders" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Inspect accounts" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Move right" }));
  expect(onMove).toHaveBeenCalledExactlyOnceWith([
    { entity: { kind: "table", id: 1 }, x: 24, y: 0 },
    { entity: { kind: "table", id: "1" }, x: 364, y: 0 },
  ]);
});

it("links from the chosen source field to the referenced field through two button activations", async () => {
  const { onConnect } = await setup({ tool: "link" });
  const source = screen.getByRole("button", { name: "Link account_id in orders" });
  const target = screen.getByRole("button", { name: "Link id in accounts" });
  fireEvent.click(source);
  expect(source).toHaveAttribute("aria-pressed", "true");
  fireEvent.keyDown(source, { key: "Escape" });
  expect(source).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(source);
  fireEvent.click(target);
  expect(onConnect).toHaveBeenCalledExactlyOnceWith({ tableId: 1, fieldId: 1 }, { tableId: "1", fieldId: 1 });
  expect(source).toHaveAttribute("aria-pressed", "false");
});

it("switches canvas details and labels without moving the relationship anchors", async () => {
  const { container, setOptions } = await setup();
  const wire = screen.getByRole("button", { name: "Inspect relationship Order account" });
  const path = wire.getAttribute("d");
  expect(container.querySelector("[data-wire-cardinality]")).toBeInTheDocument();
  expect(screen.getByText("Order account")).toBeInTheDocument();
  expect(screen.getAllByText("INTEGER")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Comment for orders" })).not.toBeInTheDocument();

  const row = screen.getByText("account_id").closest("li")!;
  expect(row.tabIndex).toBe(0);
  fireEvent.mouseOver(row);
  const summary = await screen.findByRole("tooltip");
  expect(summary).toHaveTextContent("accounts.id");
  expect(summary).toHaveTextContent("Default value: 0");

  setOptions({
    showComments: true, showDebugCoordinates: true, showCardinality: false,
    showRelationshipLabels: false, showDataTypes: false, showFieldSummary: false,
  });
  expect(screen.queryByText("accounts.id")).not.toBeInTheDocument();
  expect(screen.queryByText("INTEGER")).not.toBeInTheDocument();
  expect(screen.queryByText("Order account")).not.toBeInTheDocument();
  expect(container.querySelector("[data-wire-cardinality]")).not.toBeInTheDocument();
  expect(wire.getAttribute("d")).toBe(path);
  expect(screen.getByText("X 340.00 · Y 0.00")).toBeInTheDocument();
  const comment = screen.getByRole("button", { name: "Comment for orders" });
  vi.spyOn(comment, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 8, y: 8, width: 44, height: 44 }));
  fireEvent.click(comment);
  expect(await screen.findByText("Placed orders")).toBeInTheDocument();
});
