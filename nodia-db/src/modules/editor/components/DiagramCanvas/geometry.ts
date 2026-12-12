import type {
  DiagramArea, DiagramContent, DiagramEntityId, DiagramNote, DiagramRelationship, DiagramTable, DiagramView,
  DiagramViewport, LegacyJsonObject,
} from "../../../library/domain/document";
import type { CanvasEntity, CanvasField, CanvasMove, CanvasNodeKind, CanvasOptions } from "./types";

export const gridSize = 24;
export const headerHeight = 44;
export const fieldHeight = 44;
export const defaultTableWidth = 220;
export const directions = [
  { label: "left", shortcut: "ArrowLeft", x: -1, y: 0 },
  { label: "up", shortcut: "ArrowUp", x: 0, y: -1 },
  { label: "down", shortcut: "ArrowDown", x: 0, y: 1 },
  { label: "right", shortcut: "ArrowRight", x: 1, y: 0 },
] as const;

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Bounds = Point & Size;

type NodeBounds = Bounds & {
  id: DiagramEntityId;
  locked: boolean;
  color: string;
};

type TableNode = NodeBounds & {
  kind: "table";
  record: DiagramTable;
  fieldOrder: ReadonlyMap<DiagramEntityId, number>;
};

export type CanvasNode =
  | TableNode
  | (NodeBounds & { kind: "note"; record: DiagramNote })
  | (NodeBounds & { kind: "area"; record: DiagramArea })
  | (NodeBounds & { kind: "view"; record: DiagramView });

export type CanvasScene = {
  nodes: readonly CanvasNode[];
  byKey: ReadonlyMap<string, CanvasNode>;
  tables: ReadonlyMap<DiagramEntityId, TableNode>;
};

export function nodeKey({ kind, id }: CanvasEntity) {
  return JSON.stringify([kind, id]);
}

export function fieldKey({ tableId, fieldId }: CanvasField) {
  return JSON.stringify([tableId, fieldId]);
}

export function safeCanvasColor(value: unknown): string | undefined {
  return typeof value === "string" && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)
    ? value
    : undefined;
}

function visible(record: LegacyJsonObject) {
  return record.hidden !== true;
}

function validSize(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function bounds<Kind extends CanvasNodeKind>(
  kind: Kind,
  record: { id: DiagramEntityId; x: number; y: number; color: string; readonly locked?: unknown },
  width: number,
  height: number,
) {
  const { id, x, y, color } = record;
  return { kind, id, x, y, color, width, height, locked: record.locked === true };
}

export function sceneFor(content: DiagramContent, tableWidth = defaultTableWidth): CanvasScene {
  const tables = new Map<DiagramEntityId, TableNode>();
  const nodes: CanvasNode[] = [];
  for (const record of content.areas) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("area", record, validSize(record.width, 320), validSize(record.height, 220)), record });
  }
  for (const record of content.tables) {
    if (!visible(record)) continue;
    const height = headerHeight + (record.collapsed === true ? 0 : Math.max(1, record.fields.length) * fieldHeight);
    const width = validSize(record.width, tableWidth);
    const fieldOrder = new Map(record.fields.map(({ id }, index) => [id, index]));
    const node = { ...bounds("table", record, width, height), record, fieldOrder };
    tables.set(record.id, node);
    nodes.push(node);
  }
  for (const record of content.views) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("view", record, validSize(record.width, tableWidth), headerHeight + 60), record });
  }
  for (const record of content.notes) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("note", record, validSize(record.width, 240), validSize(record.height, 144)), record });
  }
  return { nodes, tables, byKey: new Map(nodes.map((node) => [nodeKey(node), node])) };
}

export function clampZoom(zoom: number) {
  return Math.max(0.025, Math.min(4, zoom));
}

export function worldPoint(point: Point, size: Size, { pan, zoom }: DiagramViewport): Point {
  return {
    x: pan.x + (point.x - size.width / 2) / zoom,
    y: pan.y + (point.y - size.height / 2) / zoom,
  };
}

export function worldBounds(size: Size, viewport: DiagramViewport, overscan = 0): Bounds {
  const position = worldPoint({ x: -overscan, y: -overscan }, size, viewport);
  return { ...position, width: (size.width + 2 * overscan) / viewport.zoom, height: (size.height + 2 * overscan) / viewport.zoom };
}

export function zoomAt(
  viewport: DiagramViewport,
  size: Size,
  scale: number,
  origin: Point,
  destination = origin,
): DiagramViewport {
  const anchor = worldPoint(origin, size, viewport);
  const zoom = clampZoom(scale);
  return {
    pan: {
      ...viewport.pan,
      x: anchor.x - (destination.x - size.width / 2) / zoom,
      y: anchor.y - (destination.y - size.height / 2) / zoom,
    },
    zoom,
  };
}

export function fitViewport(nodes: readonly Bounds[], size: Size, viewport: DiagramViewport): DiagramViewport | null {
  if (!nodes.length || size.width <= 1 || size.height <= 1) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    left = Math.min(left, node.x);
    top = Math.min(top, node.y);
    right = Math.max(right, node.x + node.width);
    bottom = Math.max(bottom, node.y + node.height);
  }
  const padding = Math.min(size.width, size.height, 360) * 0.09;
  const zoom = clampZoom(Math.min(1, (size.width - 2 * padding) / Math.max(right - left, 1), (size.height - 2 * padding) / Math.max(bottom - top, 1)));
  return {
    pan: { ...viewport.pan, x: (right + left) / 2, y: (bottom + top) / 2 },
    zoom,
  };
}

export function dragBounds(start: Point, end: Point): Bounds {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y) };
}

export function intersects(a: Bounds, b: Bounds) {
  return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

export function moveNodes(nodes: readonly CanvasNode[], anchor: Point, delta: Point, snap: boolean): CanvasMove[] {
  const dx = snap && delta.x !== 0 ? Math.round((anchor.x + delta.x) / gridSize) * gridSize - anchor.x : delta.x;
  const dy = snap && delta.y !== 0 ? Math.round((anchor.y + delta.y) / gridSize) * gridSize - anchor.y : delta.y;
  if (dx === 0 && dy === 0) return [];
  return nodes
    .filter(({ locked }) => !locked)
    .map(({ kind, id, x, y }) => ({ entity: { kind, id }, x: x + dx, y: y + dy }));
}

export function resizeNode(node: CanvasNode, delta: Point, snap: boolean): Size {
  const round = (value: number) => snap ? Math.round(value / gridSize) * gridSize : value;
  const table = node.kind === "table";
  const width = Math.max(table ? 160 : 72, Math.min(table ? 640 : 10_000, round(node.width + delta.x)));
  return {
    width: delta.x === 0 ? node.width : width,
    height: table || delta.y === 0 ? node.height : Math.max(72, Math.min(10_000, round(node.height + delta.y))),
  };
}

export function fieldCenter(node: TableNode, id: DiagramEntityId) {
  const position = node.fieldOrder.get(id);
  if (position === undefined) return null;
  return node.y + (node.record.collapsed === true ? headerHeight / 2 : headerHeight + (position + 0.5) * fieldHeight);
}

type Endpoint = Point & { side: 1 | -1 };

export type RelationshipSegment = { from: Endpoint; to: Endpoint; path: string; bounds: Bounds; label: Point };

export function relationshipSegments(
  relationship: DiagramRelationship,
  tables: CanvasScene["tables"],
  connector: NonNullable<CanvasOptions["connector"]>,
  positions?: ReadonlyMap<string, Bounds>,
): RelationshipSegment[] {
  const source = tables.get(relationship.startTableId);
  const target = tables.get(relationship.endTableId);
  if (!source || !target) return [];
  const start = positions?.get(nodeKey(source)) ?? source;
  const end = positions?.get(nodeKey(target)) ?? target;
  const separate = start.x + start.width < end.x || end.x + end.width < start.x;
  const startSide = separate && end.x < start.x ? -1 : 1;
  const endSide = separate ? -startSide : 1;
  const segments: RelationshipSegment[] = [];
  for (const [index, pair] of relationship.fields.entries()) {
    const sourceY = fieldCenter(source, pair.startFieldId);
    const targetY = fieldCenter(target, pair.endFieldId);
    if (sourceY === null || targetY === null) continue;
    const from: Endpoint = {
      x: start.x + (startSide === 1 ? start.width : 0),
      y: start.y + sourceY - source.y,
      side: startSide,
    };
    const to: Endpoint = {
      x: end.x + (endSide === 1 ? end.width : 0),
      y: end.y + targetY - target.y,
      side: endSide as Endpoint["side"],
    };
    const bend = Math.max(36, Math.min(176, Math.abs(to.x - from.x) * 0.48)) + index * 7;
    let first = from.x + from.side * bend;
    let second = to.x + to.side * bend;
    if (from.side === to.side) first = second = Math.max(from.x, to.x) + bend;
    const midpoint = separate ? (first + second) / 2 : first;
    const selfLoop = source.id === target.id && from.y === to.y;
    const lift = selfLoop ? 22 : 0;
    const path = connector === "orthogonal"
      ? `M ${from.x} ${from.y} H ${midpoint} V ${to.y + lift} H ${to.x} V ${to.y}`
      : `M ${from.x} ${from.y} C ${first} ${from.y - lift} ${second} ${to.y + lift} ${to.x} ${to.y}`;
    const left = Math.min(from.x, to.x, first, second, midpoint);
    const right = Math.max(from.x, to.x, first, second, midpoint);
    const top = Math.min(from.y, to.y) - lift;
    const bottom = Math.max(from.y, to.y) + lift;
    const label = {
      x: connector === "orthogonal" ? midpoint : (from.x + 3 * first + 3 * second + to.x) / 8,
      y: (from.y + to.y) / 2,
    };
    segments.push({ from, to, path, label, bounds: { x: left - 12, y: top - 12, width: right - left + 24, height: bottom - top + 24 } });
  }
  return segments;
}
