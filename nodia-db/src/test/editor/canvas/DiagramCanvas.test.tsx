import { fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { createRef, useState } from "react";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import DiagramCanvas from "../../../modules/editor/components/DiagramCanvas";
import type { CanvasEntity, CanvasOptions, DiagramCanvasHandle } from "../../../modules/editor/components/DiagramCanvas";
import english from "../../../modules/editor/components/DiagramCanvas/locales/en.json";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import type { DiagramField, DiagramRelationship, DiagramTable, DiagramViewport } from "../../../modules/library/domain/document";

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

async function setup(options?: CanvasOptions, {
  viewport = document.viewport, nodes = tables, wires = [relationship], shortcutsEnabled = true, editorTools,
}: {
  viewport?: DiagramViewport;
  nodes?: DiagramTable[];
  wires?: DiagramRelationship[];
  shortcutsEnabled?: boolean;
  editorTools?: ReactNode;
} = {}) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(620);
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { canvas: english } }, ns: ["canvas"], interpolation: { escapeValue: false } });
  const onMove = vi.fn();
  const onConnect = vi.fn();
  const onResize = vi.fn();
  const onViewportChange = vi.fn();
  const onActivate = vi.fn();
  const canvas = createRef<DiagramCanvasHandle>();
  function CanvasFixture({ options }: { options?: CanvasOptions }) {
    const [selection, setSelection] = useState<CanvasEntity[]>([]);
    return (
      <section data-diagram-workbench="">
        <button type="button">Table list item</button>
        <input aria-label="Filter tables" />
        <DiagramCanvas
          document={{ ...document, viewport, content: { ...document.content, tables: nodes, relationships: wires } }}
          ref={canvas}
          selection={selection} onSelectionChange={setSelection}
          onMove={onMove} onConnect={onConnect} onResize={onResize} onViewportChange={onViewportChange}
          onActivate={onActivate}
          options={options} shortcutsEnabled={shortcutsEnabled} editorTools={editorTools}
        />
      </section>
    );
  }
  const view = (options?: CanvasOptions) => <I18nextProvider i18n={i18n}><CanvasFixture options={options} /></I18nextProvider>;
  const { container, rerender } = render(view(options));
  await screen.findByRole("button", { name: "Select orders" });
  return { canvas, onMove, onConnect, onResize, onViewportChange, onActivate, container,
    setOptions: (options: CanvasOptions) => rerender(view(options)) };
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

it("offers explicit selection movement and keeps number IDs distinct from text IDs", async () => {
  const { onMove } = await setup({ multiSelect: true, snap: true });
  fireEvent.click(screen.getByRole("button", { name: "Select orders" }));
  fireEvent.click(screen.getByRole("button", { name: "Select accounts" }));
  expect(screen.getByRole("button", { name: "Select orders" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Select accounts" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Move selection" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Move right" }));
  expect(onMove).toHaveBeenCalledExactlyOnceWith([
    { entity: { kind: "table", id: 1 }, x: 24, y: 0 },
    { entity: { kind: "table", id: "1" }, x: 364, y: 0 },
  ]);
});

it("pans with the same direction from the arrow keys and buttons even with a selection", async () => {
  const { onMove, onViewportChange } = await setup();
  const table = screen.getByRole("button", { name: "Select orders" });
  fireEvent.click(table);
  const panRight = screen.getByRole("button", { name: "Pan view right" });
  expect(panRight).toHaveAttribute("aria-keyshortcuts", "ArrowRight");

  const sidebar = screen.getByRole("button", { name: "Table list item" });
  sidebar.focus();
  expect(fireEvent.keyDown(sidebar, { key: "ArrowRight" })).toBe(false);
  fireEvent.click(panRight);
  expect(onViewportChange.mock.calls).toEqual([
    [{ ...document.viewport, pan: { x: 48, y: 0 } }],
    [{ ...document.viewport, pan: { x: 48, y: 0 } }],
  ]);
  expect(onMove).not.toHaveBeenCalled();
  expect(table).toHaveAttribute("aria-pressed", "true");

  const filter = screen.getByRole("textbox", { name: "Filter tables" });
  filter.focus();
  expect(fireEvent.keyDown(filter, { key: "ArrowRight" })).toBe(true);
  expect(fireEvent.keyDown(filter, { key: " " })).toBe(true);
  expect(onViewportChange).toHaveBeenCalledTimes(2);
});

it("holds Space to pan a drag over a table and releases it before moving the node", async () => {
  const { onMove, onViewportChange } = await setup();
  const frame = screen.getByRole("region", { name: "Diagram canvas" });
  const grip = screen.getByRole("button", { name: "Move orders with the arrow keys" });
  frame.focus();
  expect(fireEvent.keyDown(frame, { key: " " })).toBe(false);
  fireEvent.pointerDown(grip, { pointerId: 7, clientX: 20, clientY: 30, button: 0 });
  fireEvent.pointerUp(grip, { pointerId: 7, clientX: 50, clientY: 50 });
  expect(onViewportChange).toHaveBeenCalledExactlyOnceWith({ ...document.viewport, pan: { x: -30, y: -20 } });
  expect(onMove).not.toHaveBeenCalled();

  fireEvent.keyUp(frame, { key: " " });
  fireEvent.pointerDown(grip, { pointerId: 8, clientX: 20, clientY: 30, button: 0 });
  fireEvent.pointerUp(grip, { pointerId: 8, clientX: 50, clientY: 50 });
  expect(onMove).toHaveBeenCalledExactlyOnceWith([{ entity: { kind: "table", id: 1 }, x: 30, y: 20 }]);
});

it("suspends arrow shortcuts for overlays and renders external tools without native navigation", async () => {
  const { onViewportChange } = await setup({ showControls: false }, {
    shortcutsEnabled: false,
    editorTools: <button type="button">Exit presentation</button>,
  });
  const frame = screen.getByRole("region", { name: "Diagram canvas" });
  expect(screen.getByRole("button", { name: "Exit presentation" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Fit diagram" })).not.toBeInTheDocument();
  expect(fireEvent.keyDown(frame, { key: "ArrowRight" })).toBe(true);
  expect(onViewportChange).not.toHaveBeenCalled();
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

it("highlights incident relationships on selection and opens editing only on request", async () => {
  const isolated = { ...tables[2], fields: [field] };
  const unrelated = { ...relationship, id: "self", name: "Independent", startTableId: isolated.id, endTableId: isolated.id };
  const { onActivate } = await setup(undefined, { nodes: [...tables.slice(0, 2), isolated], wires: [relationship, unrelated] });
  const header = screen.getByRole("button", { name: "Select orders" });
  const incident = screen.getByRole("button", { name: "Select relationship Order account" }).closest("g");
  const independent = screen.getByRole("button", { name: "Select relationship Independent" }).closest("g");
  fireEvent.click(header);
  expect(incident).toHaveAttribute("data-wire-state", "related");
  expect(independent).toHaveAttribute("data-wire-state", "muted");
  expect(onActivate).not.toHaveBeenCalled();
  fireEvent.doubleClick(header);
  expect(onActivate).toHaveBeenCalledExactlyOnceWith({ kind: "table", id: 1 });
});

it("frames a legacy file with signed fractional coordinates until the user establishes a view", async () => {
  const nodes = [
    { ...tables[0], x: -678.25, y: -449.125 }, { ...tables[1], x: 1400.875, y: 520.375 },
  ];
  const { canvas, onViewportChange } = await setup(undefined, { nodes, viewport: { ...document.viewport, fitOnOpen: true } });
  const opening = canvas.current!.getViewport();
  expect(opening.zoom).toBeLessThan(1);
  expect(opening.pan.x).toBe((nodes[0].x + nodes[1].x + 220) / 2);
  expect(screen.getByRole("article", { name: "Table orders" })).toHaveStyle({ left: "-678.25px", top: "-449.125px" });
  const accounts = screen.getByRole("article", { name: "Table accounts" });
  expect(Number.parseFloat(accounts.style.left)).toBeCloseTo(nodes[1].x, 1);
  expect(accounts).toHaveStyle({ top: "520.375px" });
  expect(onViewportChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Fit diagram" }));
  expect(onViewportChange).toHaveBeenCalledExactlyOnceWith(opening);
});

it("switches canvas details and labels without moving the relationship anchors", async () => {
  const { container, setOptions } = await setup();
  const wire = screen.getByRole("button", { name: "Select relationship Order account" });
  const path = wire.getAttribute("d");
  expect(container.querySelector("[data-wire-cardinality]")).toBeInTheDocument();
  expect(container.querySelector("[data-wire-label]")).toHaveTextContent("Order account");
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
  expect(container.querySelector("[data-wire-label]")).not.toBeInTheDocument();
  expect(container.querySelector("[data-wire-cardinality]")).not.toBeInTheDocument();
  expect(wire.getAttribute("d")).toBe(path);
  expect(screen.getByText("X 340.00 · Y 0.00")).toBeInTheDocument();
  const comment = screen.getByRole("button", { name: "Comment for orders" });
  vi.spyOn(comment, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 8, y: 8, width: 44, height: 44 }));
  fireEvent.click(comment);
  expect(await screen.findByText("Placed orders")).toBeInTheDocument();
});
