import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PointerEvent as CanvasPointerEvent, RefObject } from "react";
import type { DiagramContent, DiagramViewport } from "../../../library/domain/document";
import {
  dragBounds, fieldKey, intersects, moveNodes, nodeKey, resizeNode, worldPoint, zoomAt,
} from "./geometry";
import type { Bounds, CanvasNode, CanvasScene, Point, Size } from "./geometry";
import type {
  CanvasEntity, CanvasField, CanvasMove, CanvasOptions, CanvasResize, DiagramCanvasProps,
} from "./types";

type GestureKind = NonNullable<CanvasOptions["tool"]>;
type Common = {
  id: number;
  origin: Point;
  viewport: DiagramViewport;
  tool: GestureKind;
  content: DiagramContent;
};

type Gesture = Common & (
  | { kind: "pan" }
  | { kind: "selection"; append: boolean }
  | { kind: "move"; anchor: CanvasNode; nodes: readonly CanvasNode[] }
  | { kind: "resize"; node: CanvasNode }
  | { kind: "connect"; field: CanvasField; side?: -1 | 1 }
  | { kind: "pinch"; secondId: number; first: Point; second: Point; distance: number }
);

type Preview = {
  viewport?: DiagramViewport;
  positions?: ReadonlyMap<string, Bounds>;
  rectangle?: Bounds;
  link?: { start: CanvasField; side?: -1 | 1; end: Point; targetTable?: string };
};

type ClientPosition = Pick<MouseEvent, "clientX" | "clientY">;
type PendingPreview = ClientPosition & { draft: Preview | null };

type Options = {
  frame: RefObject<HTMLElement | null>;
  content: DiagramContent;
  viewport: DiagramViewport;
  size: Size;
  scene: CanvasScene;
  tool: GestureKind;
  snap: boolean;
  multiSelect: boolean;
  selection: readonly CanvasEntity[];
  fields: ReadonlyMap<string, CanvasField>;
  onSelect: DiagramCanvasProps["onSelectionChange"];
  onMove: DiagramCanvasProps["onMove"];
  onResize: DiagramCanvasProps["onResize"];
  onViewportChange: DiagramCanvasProps["onViewportChange"];
  onConnect(start: CanvasField, end: CanvasField): void;
};

type WheelChange = { viewport: DiagramViewport; timer: number };

const dragThreshold = 4;
const wheelCommitMs = 180;

function deltaOf(current: Point, origin: Point): Point {
  return { x: current.x - origin.x, y: current.y - origin.y };
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointerPoint(event: ClientPosition, frame: HTMLElement | null): Point {
  const rect = frame?.getBoundingClientRect();
  return {
    x: event.clientX - (rect?.left ?? 0) - (frame?.clientLeft ?? 0),
    y: event.clientY - (rect?.top ?? 0) - (frame?.clientTop ?? 0),
  };
}

function hitInsideCanvas(frame: HTMLElement | null, { clientX, clientY }: ClientPosition, selector: string) {
  const target = frame?.ownerDocument.elementFromPoint(clientX, clientY)?.closest<HTMLElement>(selector);
  return target && frame?.contains(target) ? target : undefined;
}

function capture(event: CanvasPointerEvent<Element>) {
  event.currentTarget.setPointerCapture?.(event.pointerId);
}

function shiftedViewport(viewport: DiagramViewport, delta: Point): DiagramViewport {
  const { pan, zoom } = viewport;
  return { ...viewport, pan: { ...pan, x: pan.x - delta.x / zoom, y: pan.y - delta.y / zoom } };
}

function draftGeometry(base: Gesture, point: Point, size: Size, snap: boolean): Preview | null {
  if (base.kind === "pinch") {
    return { viewport: zoomAt(
      base.viewport, size, base.viewport.zoom * distance(base.first, base.second) / base.distance,
      base.origin, midpoint(base.first, base.second),
    ) };
  }
  const pixels = deltaOf(point, base.origin);
  if (Math.hypot(pixels.x, pixels.y) < dragThreshold) return null;
  const delta = { x: pixels.x / base.viewport.zoom, y: pixels.y / base.viewport.zoom };
  if (base.kind === "pan") return { viewport: shiftedViewport(base.viewport, pixels) };
  if (base.kind === "selection") return { rectangle: dragBounds(base.origin, point) };
  if (base.kind === "connect") {
    return { link: { start: base.field, side: base.side, end: worldPoint(point, size, base.viewport) } };
  }
  if (base.kind === "resize") {
    return { positions: new Map([[nodeKey(base.node), { ...base.node, ...resizeNode(base.node, delta, snap) }]]) };
  }
  const positions = new Map<string, Bounds>();
  const moved = moveNodes(base.nodes, base.anchor, delta, snap);
  for (const [index, move] of moved.entries()) {
    const node = base.nodes[index];
    positions.set(nodeKey(move.entity), { ...node, x: move.x, y: move.y });
  }
  return { positions };
}

export function useCanvasGestures(options: Options) {
  const gesture = useRef<Gesture | null>(null);
  const frameRequest = useRef<number | null>(null);
  const nextPreview = useRef<PendingPreview | null>(null);
  const lastPanPoint = useRef<Point | null>(null);
  const wheel = useRef<WheelChange | null>(null);
  const suppressLinkClick = useRef(false);
  const suppressMoveClick = useRef(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [wheelPreview, setWheelPreview] = useState<DiagramViewport | null>(null);

  function showDraft(draft: Preview | null, { clientX, clientY }: ClientPosition) {
    nextPreview.current = { draft, clientX, clientY };
    if (frameRequest.current !== null) return;
    frameRequest.current = window.requestAnimationFrame(() => {
      frameRequest.current = null;
      const next = nextPreview.current;
      if (next?.draft?.link) {
        // Pointer capture delivers moves to the source, so inspect what is under the pointer.
        const table = hitInsideCanvas(options.frame.current, next, "[data-canvas-table]");
        setPreview({ ...next.draft, link: { ...next.draft.link, targetTable: table?.dataset.canvasTable } });
      } else setPreview(next?.draft ?? null);
    });
  }

  function clearGesture() {
    gesture.current = null;
    if (frameRequest.current !== null) window.cancelAnimationFrame(frameRequest.current);
    frameRequest.current = null;
    nextPreview.current = null;
    setPreview(null);
  }

  function discardWheel() {
    const pending = wheel.current;
    if (pending === null) return;
    window.clearTimeout(pending.timer);
    wheel.current = null;
    setWheelPreview(null);
  }

  function commitViewport(viewport: DiagramViewport) {
    discardWheel();
    options.onViewportChange(viewport);
  }

  function begin(event: CanvasPointerEvent<Element>): Common {
    const viewport = wheel.current?.viewport ?? options.viewport;
    if (wheel.current) commitViewport(viewport);
    const origin = pointerPoint(event, options.frame.current);
    capture(event);
    return { id: event.pointerId, origin, viewport, tool: options.tool, content: options.content };
  }

  function backgroundDown(event: CanvasPointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.kind === "pan" && event.pointerType === "touch" && active.id !== event.pointerId) {
      const first = lastPanPoint.current ?? active.origin;
      const second = pointerPoint(event, options.frame.current);
      capture(event);
      gesture.current = {
        ...active,
        kind: "pinch",
        origin: midpoint(first, second),
        viewport: shiftedViewport(active.viewport, deltaOf(first, active.origin)),
        secondId: event.pointerId,
        first,
        second,
        distance: Math.max(1, distance(first, second)),
      };
      return;
    }
    if (active || (event.button !== 0 && event.button !== 1)) return;
    if (event.button === 1 || options.tool === "pan") {
      event.preventDefault();
      lastPanPoint.current = null;
      gesture.current = { ...begin(event), kind: "pan" };
      return;
    }
    if (options.tool !== "select") return;
    gesture.current = { ...begin(event), kind: "selection", append: options.multiSelect || event.shiftKey || event.ctrlKey || event.metaKey };
  }

  function moveDown(event: CanvasPointerEvent<HTMLButtonElement>, anchor: CanvasNode) {
    if (gesture.current || anchor.locked || event.button !== 0 || options.tool === "link") return;
    if (options.tool === "pan") {
      startPan(event);
      return;
    }
    const keys = new Set(options.selection.map(nodeKey));
    const nodes = (keys.has(nodeKey(anchor)) ? options.scene.nodes.filter((node) => keys.has(nodeKey(node))) : [anchor])
      .filter(({ locked }) => !locked);
    gesture.current = { ...begin(event), kind: "move", anchor, nodes };
  }

  function resizeDown(event: CanvasPointerEvent<HTMLButtonElement>, node: CanvasNode) {
    if (gesture.current || node.locked || event.button !== 0 || options.tool === "link") return;
    gesture.current = { ...begin(event), kind: "resize", node };
  }

  function connectDown(event: CanvasPointerEvent<HTMLButtonElement>, field: CanvasField, side?: -1 | 1) {
    if (gesture.current || event.button !== 0) return;
    suppressLinkClick.current = false;
    gesture.current = { ...begin(event), kind: "connect", field, side };
  }

  function startPan(event: CanvasPointerEvent<Element>) {
    if (gesture.current) return;
    lastPanPoint.current = null;
    gesture.current = { ...begin(event), kind: "pan" };
  }

  function currentGesture(event: CanvasPointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || (event.pointerId !== active.id && !(active.kind === "pinch" && event.pointerId === active.secondId))) return null;
    if (active.tool !== options.tool || active.content !== options.content) {
      clearGesture();
      return null;
    }
    return active;
  }

  function evaluate(active: Gesture, event: CanvasPointerEvent<HTMLElement>) {
    const point = pointerPoint(event, options.frame.current);
    if (active.kind === "pan") lastPanPoint.current = point;
    if (active.kind === "pinch") {
      if (event.pointerId === active.id) active.first = point;
      else active.second = point;
    }
    return draftGeometry(active, point, options.size, options.snap);
  }

  function pointerMove(event: CanvasPointerEvent<HTMLElement>) {
    const active = currentGesture(event);
    if (active) showDraft(evaluate(active, event), event);
  }

  function completeRectangle(active: Common & { append: boolean }, rect: Bounds) {
    const start = worldPoint(rect, options.size, active.viewport);
    const worldRect = { ...start, width: rect.width / active.viewport.zoom, height: rect.height / active.viewport.zoom };
    const selected = new Map(active.append ? options.selection.map((entity) => [nodeKey(entity), entity]) : []);
    for (const { kind, id, ...bounds } of options.scene.nodes) {
      if (!intersects(bounds, worldRect)) continue;
      // A containing area should only enter a marquee when it is fully enclosed.
      if (kind === "area" && (bounds.x < start.x || bounds.y < start.y ||
        bounds.x + bounds.width > start.x + worldRect.width || bounds.y + bounds.height > start.y + worldRect.height)) continue;
      selected.set(nodeKey({ kind, id }), { kind, id });
    }
    options.onSelect([...selected.values()]);
  }

  function pointerUp(event: CanvasPointerEvent<HTMLElement>) {
    const active = currentGesture(event);
    if (!active) return;
    const final = evaluate(active, event);
    clearGesture();
    if (!final) {
      if (active.kind === "selection" && !active.append) options.onSelect([]);
      return;
    }
    if (final.viewport) {
      suppressMoveClick.current = true;
      return commitViewport(final.viewport);
    }
    if (final.rectangle && active.kind === "selection") return completeRectangle(active, final.rectangle);
    if (final.link && active.kind === "connect") {
      suppressLinkClick.current = true;
      const target = hitInsideCanvas(options.frame.current, event, "[data-diagram-link]");
      const other = target ? options.fields.get(target.dataset.diagramLink ?? "") : undefined;
      if (other && fieldKey(other) !== fieldKey(active.field)) options.onConnect(active.field, other);
      return;
    }
    if (!final.positions) return;
    if (active.kind === "resize") {
      const result = final.positions.get(nodeKey(active.node));
      const { id, kind, width, height } = active.node;
      if (result && (result.width !== width || result.height !== height)) {
        const change: CanvasResize = { entity: { id, kind }, width: result.width, height: result.height };
        options.onResize(change);
      }
    }
    if (active.kind === "move") {
      suppressMoveClick.current = true;
      const moves: CanvasMove[] = active.nodes.flatMap(({ id, kind, ...old }) => {
        const next = final.positions?.get(nodeKey({ id, kind }));
        if (!next || (next.x === old.x && next.y === old.y)) return [];
        return [{ entity: { id, kind }, x: next.x, y: next.y }];
      });
      if (moves.length) {
        const key = nodeKey(active.anchor);
        if (!options.selection.some((entity) => nodeKey(entity) === key)) {
          options.onSelect([{ kind: active.anchor.kind, id: active.anchor.id }]);
        }
        options.onMove(moves);
      }
    }
  }

  function cancelPointer(event: CanvasPointerEvent<HTMLElement>) {
    if (currentGesture(event)) clearGesture();
  }

  function escapeGesture() {
    const active = gesture.current;
    if (!active && !wheel.current) return false;
    if (active?.kind === "connect") suppressLinkClick.current = true;
    clearGesture();
    discardWheel();
    return true;
  }

  function linkClickWasDragged(isPointerClick: boolean) {
    if (!isPointerClick || !suppressLinkClick.current) return false;
    suppressLinkClick.current = false;
    return true;
  }

  function moveClickWasDragged(isPointerClick: boolean) {
    if (!isPointerClick || !suppressMoveClick.current) return false;
    suppressMoveClick.current = false;
    return true;
  }

  const onWheel = useEffectEvent((event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey || event.deltaY === 0 || gesture.current) return;
    if (event.target instanceof Element) {
      if (event.target.closest("[data-canvas-dock]")) return;
      const note = event.target.closest("[data-canvas-note]");
      if (note && note.scrollHeight > note.clientHeight) return;
    }
    event.preventDefault();
    const target = pointerPoint(event, options.frame.current);
    const previous = wheel.current?.viewport ?? options.viewport;
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? options.size.height : 1;
    const multiplier = Math.exp(-Math.max(-180, Math.min(180, event.deltaY * units)) * 0.0025);
    const viewport = zoomAt(previous, options.size, previous.zoom * multiplier, target);
    if (wheel.current) window.clearTimeout(wheel.current.timer);
    const timer = window.setTimeout(() => commitViewport(viewport), wheelCommitMs);
    wheel.current = { viewport, timer };
    setWheelPreview(viewport);
  });

  const frame = options.frame;
  useEffect(() => {
    const target = frame.current;
    const handleWheel = (event: WheelEvent) => onWheel(event);
    target?.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      target?.removeEventListener("wheel", handleWheel);
      if (wheel.current) window.clearTimeout(wheel.current.timer);
      if (frameRequest.current !== null) window.cancelAnimationFrame(frameRequest.current);
      wheel.current = null;
      frameRequest.current = null;
    };
  }, [frame]);

  return {
    preview,
    viewport: preview?.viewport ?? wheelPreview ?? options.viewport,
    currentViewport: () => wheel.current?.viewport ?? options.viewport,
    commitViewport,
    backgroundDown,
    startPan,
    moveDown,
    resizeDown,
    connectDown,
    clearMoveClick: () => { suppressMoveClick.current = false; },
    pointerMove,
    pointerUp,
    cancelPointer,
    escapeGesture,
    linkClickWasDragged,
    moveClickWasDragged,
  };
}
