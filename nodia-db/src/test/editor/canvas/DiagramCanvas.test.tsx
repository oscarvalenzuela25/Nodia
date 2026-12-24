import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  viewport = document.viewport, nodes = tables, wires = [relationship], shortcutsEnabled = true, editorTools, gridHost,
}: {
  viewport?: DiagramViewport;
  nodes?: DiagramTable[];
  wires?: DiagramRelationship[];
  shortcutsEnabled?: boolean;
  editorTools?: ReactNode;
  gridHost?: HTMLElement;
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
  function CanvasFixture({ options, viewport }: { options?: CanvasOptions; viewport: DiagramViewport }) {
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
          options={options} shortcutsEnabled={shortcutsEnabled} editorTools={editorTools} gridHost={gridHost}
        />
      </section>
    );
  }
  const view = (options?: CanvasOptions, nextViewport = viewport) => (
    <I18nextProvider i18n={i18n}><CanvasFixture options={options} viewport={nextViewport} /></I18nextProvider>
  );
  const { container, rerender } = render(view(options));
  await screen.findByRole("button", { name: "Select orders" });
  return { canvas, onMove, onConnect, onResize, onViewportChange, onActivate, container,
    setOptions: (options: CanvasOptions) => rerender(view(options)),
    setViewport: (nextViewport: DiagramViewport) => rerender(view(options, nextViewport)) };
}

// jsdom registers one active mouse pointer. Dispatch the synthetic gesture on that pointer.
const mousePointerId = 1;

it("keeps table geometry in the overview and expands detail on focus, search or zoom", async () => {
  const nodes = [tables[0], { ...tables[1], collapsed: true, fields: [tables[1].fields[0], { ...field, id: 2 }] }];
  const { canvas, container, setViewport } = await setup(undefined, { nodes, viewport: { ...document.viewport, zoom: 0.1 } });
  const ordersTitle = screen.getByRole("button", { name: "Select orders" });
  const accountsTitle = screen.getByRole("button", { name: "Select accounts" });
  const orders = ordersTitle.closest("article")!;
  const accounts = accountsTitle.closest("article")!;
  const accountBounds = accounts.getAttribute("style");
  const accountWire = container.querySelector("[data-wire-hit]")?.getAttribute("d");
  expect(within(orders).queryByText("account_id")).toBeNull();
  expect(within(accounts).queryByText("id")).toBeNull();

  act(() => ordersTitle.focus());
  expect(ordersTitle).toHaveFocus();
  expect(within(orders).getByText("account_id")).toBeVisible();

  act(() => canvas.current!.focus({ tableId: "1", fieldId: 1 }));
  expect(accounts.querySelector("[data-diagram-field]")).toHaveFocus();
  expect(accounts.getAttribute("style")).toBe(accountBounds);
  expect(container.querySelector("[data-wire-hit]")).toHaveAttribute("d", accountWire);
  expect(within(orders).queryByText("account_id")).toBeNull();
  expect(within(accounts).queryByText("account_id")).toBeNull();

  setViewport({ ...document.viewport, zoom: 0.5 });
  expect(within(orders).getByText("account_id")).toBeVisible();
  expect(screen.getByRole("button", { name: "Select accounts" })).toBe(accountsTitle);
  expect(accounts.querySelector("[data-diagram-field]")).toHaveFocus();
});

it("drags from the table title and commits one move after release", async () => {
  const { onMove } = await setup();
  const title = screen.getByRole("button", { name: "Select orders" });
  expect(screen.queryByRole("button", { name: "Move orders with the arrow keys" })).toBeNull();
  fireEvent.pointerDown(title, { pointerId: mousePointerId, clientX: 21, clientY: 30, button: 0 });
  fireEvent.pointerMove(title, { pointerId: mousePointerId, clientX: 41, clientY: 35 });
  expect(onMove).not.toHaveBeenCalled();
  fireEvent.pointerCancel(title, { pointerId: mousePointerId });
  fireEvent.pointerUp(title, { pointerId: mousePointerId, clientX: 51, clientY: 50 });
  expect(onMove).not.toHaveBeenCalled();

  fireEvent.pointerDown(title, { pointerId: mousePointerId, clientX: 21, clientY: 30, button: 0 });
  fireEvent.pointerMove(title, { pointerId: mousePointerId, clientX: 40, clientY: 31 });
  fireEvent.pointerUp(title, { pointerId: mousePointerId, clientX: 51, clientY: 50 });
  expect(onMove).toHaveBeenCalledExactlyOnceWith([{ entity: { kind: "table", id: 1 }, x: 30, y: 20 }]);
});

it("moves a focused title with the arrow keys and keeps focus on that title", async () => {
  const { onMove, onViewportChange } = await setup();
  const title = screen.getByRole("button", { name: "Select orders" });
  const lockedTitle = screen.getByRole("button", { name: "Select locked table" });

  expect(lockedTitle).not.toHaveAttribute("aria-keyshortcuts");
  expect(title).toHaveAttribute("aria-keyshortcuts", "ArrowLeft ArrowUp ArrowDown ArrowRight");
  expect(title).toHaveAccessibleDescription(english.move_keys);
  title.focus();
  expect(fireEvent.keyDown(title, { key: "ArrowRight" })).toBe(false);
  expect(onMove).toHaveBeenCalledExactlyOnceWith([{ entity: { kind: "table", id: 1 }, x: 12, y: 0 }]);
  expect(onViewportChange).not.toHaveBeenCalled();
  expect(title).toHaveFocus();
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

it("uses one grid in the workspace and removes it when the grid preference is disabled", async ({ onTestFinished }) => {
  const gridHost = window.document.body.appendChild(window.document.createElement("div"));
  onTestFinished(() => gridHost.remove());
  const { setOptions } = await setup({ showGrid: true }, {
    gridHost,
    viewport: { ...document.viewport, zoom: 0.5 },
  });

  expect(gridHost.firstElementChild).toHaveStyle("background-size: 12px 12px");
  expect(gridHost.childElementCount).toBe(1);

  setOptions({ showGrid: false });
  expect(gridHost.childElementCount).toBe(0);
});

it("holds Space to pan a drag over a table and releases it before moving the node", async () => {
  const { onMove, onViewportChange } = await setup();
  const frame = screen.getByRole("region", { name: "Diagram canvas" });
  const title = screen.getByRole("button", { name: "Select orders" });
  frame.focus();
  expect(fireEvent.keyDown(frame, { key: " " })).toBe(false);
  fireEvent.pointerDown(title, { pointerId: mousePointerId, clientX: 20, clientY: 30, button: 0 });
  fireEvent.pointerUp(title, { pointerId: mousePointerId, clientX: 50, clientY: 50 });
  expect(onViewportChange).toHaveBeenCalledExactlyOnceWith({ ...document.viewport, pan: { x: -30, y: -20 } });
  expect(onMove).not.toHaveBeenCalled();

  fireEvent.keyUp(frame, { key: " " });
  fireEvent.pointerDown(title, { pointerId: mousePointerId, clientX: 20, clientY: 30, button: 0 });
  fireEvent.pointerUp(title, { pointerId: mousePointerId, clientX: 50, clientY: 50 });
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

it("reveals the hovered table's endpoints during a captured connection drag", async () => {
  const { onConnect } = await setup();
  const sourceTitle = screen.getByRole("button", { name: "Select orders" });
  const targetTitle = screen.getByRole("button", { name: "Select accounts" });
  fireEvent.click(sourceTitle);
  const source = screen.getByRole("button", { name: english.link_from_right
    .replace("{{table}}", "orders").replace("{{field}}", "account_id") });
  const target = targetTitle.closest("article")?.querySelector("li");
  expect(target).toHaveAttribute("data-link-visible", "false");

  const owner = source.ownerDocument;
  const original = Object.getOwnPropertyDescriptor(owner, "elementFromPoint");
  let hit: Element | null = targetTitle;
  Object.defineProperty(owner, "elementFromPoint", { configurable: true, value: () => hit });
  const origin = { pointerId: mousePointerId, clientX: 210, clientY: 55, button: 0 };
  const destination = { pointerId: mousePointerId, clientX: 420, clientY: 105 };
  try {
    fireEvent.pointerDown(source, origin);
    fireEvent.pointerMove(source, destination);
    await waitFor(() => expect(target).toHaveAttribute("data-link-visible", "true"));
    expect(source).toHaveAttribute("aria-pressed", "true");
    expect(onConnect).not.toHaveBeenCalled();

    hit = null;
    fireEvent.pointerMove(source, { ...destination, clientY: 250 });
    await waitFor(() => expect(target).toHaveAttribute("data-link-visible", "false"));
    expect(source).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(source, { key: "Escape" });
    fireEvent.pointerUp(source, destination);
    fireEvent.click(source, { detail: 1 });
    expect(source).toHaveAttribute("aria-pressed", "false");
    expect(onConnect).not.toHaveBeenCalled();

    hit = target?.querySelector("button[data-side='-1']") ?? null;
    fireEvent.pointerDown(source, origin);
    fireEvent.pointerMove(source, destination);
    await waitFor(() => expect(target).toHaveAttribute("data-link-visible", "true"));
    fireEvent.pointerUp(source, destination);
    expect(onConnect).toHaveBeenCalledExactlyOnceWith({ tableId: 1, fieldId: 1 }, { tableId: "1", fieldId: 1 });
    expect(target).toHaveAttribute("data-link-visible", "false");
    expect(source).toHaveAttribute("aria-pressed", "false");
  } finally {
    if (original) Object.defineProperty(owner, "elementFromPoint", original);
    else Reflect.deleteProperty(owner, "elementFromPoint");
  }
});

it("links from the chosen source field in the overview through two button activations", async () => {
  const { onConnect, setOptions } = await setup(undefined, { viewport: { ...document.viewport, zoom: 0.1 } });
  expect(screen.queryByText("account_id")).toBeNull();
  setOptions({ tool: "link" });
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
  const icon = header.querySelector("svg[aria-hidden='true']");
  expect(icon).toBeVisible();
  fireEvent.click(header);
  expect(header.querySelector("svg[aria-hidden='true']")).toBe(icon);
  expect(icon).toBeVisible();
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
