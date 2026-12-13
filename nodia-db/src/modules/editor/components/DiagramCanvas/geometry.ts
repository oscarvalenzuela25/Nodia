import type {
  DiagramArea, DiagramContent, DiagramEntityId, DiagramField, DiagramNote, DiagramRelationship, DiagramTable, DiagramView,
  DiagramViewport, LegacyJsonObject,
} from "../../../library/domain/document";
import {
  defaultTableWidth, fieldHeight, headerHeight, linkedFieldsByTable, positiveSize, tableHeight, viewHeight, visibleTableFields,
} from "../../domain/nodeDimensions";
import type { CanvasEntity, CanvasField, CanvasMove, CanvasNodeKind, CanvasOptions } from "./types";
import {
  clearRoute, connectorDrawing, reserveRoute, routeConnector,
  type Endpoint, type PortSide, type RelationshipLabel, type RouteLanes,
} from "./wireRouting";

export const gridSize = 24;
export { fieldHeight, headerHeight, tableBottomInset } from "../../domain/nodeDimensions";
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
  visibleFields: readonly DiagramField[];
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
  const linkedFields = content.tables.some(({ collapsed }) => collapsed === true)
    ? linkedFieldsByTable(content.relationships) : undefined;
  for (const record of content.areas) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("area", record, positiveSize(record.width, 320), positiveSize(record.height, 220)), record });
  }
  for (const record of content.tables) {
    if (!visible(record)) continue;
    const visibleFields = visibleTableFields(record, linkedFields?.get(record.id));
    const height = tableHeight(visibleFields.length, record.collapsed === true);
    const width = positiveSize(record.width, tableWidth);
    const fieldOrder = new Map(visibleFields.map(({ id }, index) => [id, index]));
    const node = { ...bounds("table", record, width, height), record, fieldOrder, visibleFields };
    tables.set(record.id, node);
    nodes.push(node);
  }
  for (const record of content.views) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("view", record, positiveSize(record.width, tableWidth), viewHeight), record });
  }
  for (const record of content.notes) {
    if (!visible(record)) continue;
    nodes.push({ ...bounds("note", record, positiveSize(record.width, 240), positiveSize(record.height, 144)), record });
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

export function fitViewport(
  nodes: readonly Bounds[], size: Size, viewport: DiagramViewport, bottomInset = 0,
): DiagramViewport | null {
  const visibleHeight = size.height - bottomInset;
  if (!nodes.length || size.width <= 1 || visibleHeight <= 1) return null;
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
  const padding = Math.min(size.width, visibleHeight, 360) * 0.09;
  const zoom = clampZoom(Math.min(1, (size.width - 2 * padding) / Math.max(right - left, 1), (visibleHeight - 2 * padding) / Math.max(bottom - top, 1)));
  return {
    pan: { ...viewport.pan, x: (right + left) / 2, y: (bottom + top) / 2 + bottomInset / (2 * zoom) },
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
  return node.y + headerHeight + position * fieldHeight + Math.floor(fieldHeight / 2);
}

type Connector = NonNullable<CanvasOptions["connector"]>;
type PortPair = { from: Endpoint; to: Endpoint };

export type RelationshipSegment = PortPair & {
  path: string;
  bounds: Bounds;
  label: RelationshipLabel;
  markers: { start: Point; end: Point } | null;
};

export function cardinalityLabels({ cardinality, manyLabel }: DiagramRelationship) {
  const many = typeof manyLabel === "string" && manyLabel.trim() ? manyLabel : "n";
  return {
    start: cardinality === "many_to_one" || cardinality === "many_to_many" ? many : "1",
    end: cardinality === "one_to_many" || cardinality === "many_to_many" ? many : "1",
  };
}

function routeBounds(points: readonly Point[]): Bounds {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const x = Math.min(...xs) - 12;
  const y = Math.min(...ys) - 12;
  return { x, y, width: Math.max(...xs) - x + 12, height: Math.max(...ys) - y + 12 };
}

function tableSides(start: Bounds, end: Bounds): readonly (readonly [PortSide, PortSide])[] {
  if (start.x + start.width < end.x) return [[1, -1], [1, 1], [-1, -1], [-1, 1]];
  if (end.x + end.width < start.x) return [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  return Math.abs(start.x + start.width - end.x - end.width) <= Math.abs(start.x - end.x)
    ? [[1, 1], [-1, -1], [1, -1], [-1, 1]]
    : [[-1, -1], [1, 1], [1, -1], [-1, 1]];
}

function port(box: Bounds, y: number, side: PortSide): Endpoint {
  return { x: box.x + (side === 1 ? box.width : 0), y, side };
}

function drawRoutedPair(
  name: string, pair: PortPair, points: readonly Point[], connector: Connector, obstacles: readonly Bounds[],
): RelationshipSegment {
  const drawing = connectorDrawing(points, connector === "curved", obstacles, name);
  return { ...pair, ...drawing, bounds: routeBounds(points) };
}

function collector(ports: readonly Endpoint[], offset: number): Endpoint {
  const { x, y, side } = ports[0];
  let top = y;
  let bottom = y;
  for (const port of ports) {
    top = Math.min(top, port.y);
    bottom = Math.max(bottom, port.y);
  }
  return { x: x + side * offset, y: top + (bottom - top) / 2, side };
}

function compositeRoute(
  name: string, pairs: readonly PortPair[], connector: Connector, obstacles: readonly Bounds[], lanes: RouteLanes,
): RelationshipSegment[] | null {
  const { from, to } = pairs[0];
  const facing = from.side !== to.side && (to.x - from.x) * from.side > 0;
  const offset = facing ? Math.min(26, Math.abs(to.x - from.x) / 4) : 26;
  const start = collector(pairs.map((pair) => pair.from), offset);
  const end = collector(pairs.map((pair) => pair.to), offset);
  const branch = (endpoint: Endpoint, join: Endpoint) => [endpoint, { x: join.x, y: endpoint.y }, join];
  const forks = pairs.map((pair) => [branch(pair.from, start), branch(pair.to, end)] as const);
  if (!forks.every(([left, right]) => clearRoute(left, obstacles) && clearRoute(right, obstacles))) return null;
  const trunk = routeConnector(start, end, obstacles, lanes);
  if (!trunk) return null;
  reserveRoute(trunk, lanes);
  const drawing = connectorDrawing(trunk, connector === "curved", obstacles, name);
  return forks.map(([left, right], index) => {
    const paths = [left, right].map((points) => connectorDrawing(points, false, obstacles).path);
    if (index === 0) paths.push(drawing.path);
    return {
      ...pairs[index],
      path: paths.join(" "),
      label: drawing.label,
      markers: index === 0 ? { start, end } : null,
      bounds: index === 0 ? routeBounds([...left, ...right, ...trunk]) : routeBounds([...left, ...right]),
    };
  });
}

function routeRelationship(
  relationship: DiagramRelationship,
  tables: CanvasScene["tables"],
  connector: Connector,
  positions: ReadonlyMap<string, Bounds> | undefined,
  obstacles: readonly Bounds[],
  lanes: RouteLanes,
): RelationshipSegment[] {
  const source = tables.get(relationship.startTableId);
  const target = tables.get(relationship.endTableId);
  if (!source || !target) return [];
  const start = positions?.get(nodeKey(source)) ?? source;
  const end = positions?.get(nodeKey(target)) ?? target;
  const rows = relationship.fields.flatMap(({ startFieldId, endFieldId }) => {
    const startY = fieldCenter(source, startFieldId);
    const endY = fieldCenter(target, endFieldId);
    return startY === null || endY === null ? [] : [{ start: start.y + startY - source.y, end: end.y + endY - target.y }];
  });
  if (!rows.length) return [];
  const pairsBySide = tableSides(start, end).map(([startSide, endSide]) => rows.map((row) => ({
    from: port(start, row.start, startSide), to: port(end, row.end, endSide),
  })));
  if (rows.length > 1) {
    for (const pairs of pairsBySide) {
      const result = compositeRoute(relationship.name, pairs, connector, obstacles, lanes);
      if (result) return result;
    }
  }
  return rows.flatMap((_, index) => {
    for (const pairs of pairsBySide) {
      const pair = pairs[index];
      const points = routeConnector(pair.from, pair.to, obstacles, lanes);
      if (!points) continue;
      reserveRoute(points, lanes);
      return [drawRoutedPair(index === 0 ? relationship.name : "", pair, points, connector, obstacles)];
    }
    // Overlapping cards may enclose every port. Keep the link visible outside the overlap.
    const pair = pairsBySide[0][index];
    const points = routeConnector(pair.from, pair.to, [], lanes);
    return points ? [drawRoutedPair(index === 0 ? relationship.name : "", pair, points, connector, obstacles)] : [];
  });
}

export function relationshipWires(
  relationships: readonly DiagramRelationship[],
  scene: CanvasScene,
  connector: Connector,
  positions?: ReadonlyMap<string, Bounds>,
) {
  const obstacles = scene.nodes.filter(({ kind }) => kind !== "area").map((node) => positions?.get(nodeKey(node)) ?? node);
  const lanes: RouteLanes = new Map();
  const wires: { relationship: DiagramRelationship; segments: RelationshipSegment[] }[] = [];
  for (const relationship of relationships) {
    if (relationship.hidden === true) continue;
    const segments = routeRelationship(relationship, scene.tables, connector, positions, obstacles, lanes);
    if (segments.length) wires.push({ relationship, segments });
  }
  return wires;
}
