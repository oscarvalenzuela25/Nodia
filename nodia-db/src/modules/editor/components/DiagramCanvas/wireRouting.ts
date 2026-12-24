import type { Bounds, Point } from "./geometry";

export type PortSide = -1 | 1;
export type Endpoint = Point & { side: PortSide };
export type RelationshipLabel = Point & { text: string; width: number; leader?: string };
export const relationshipLabelHeight = 22;

export function relationshipLabelBounds({ x, y, width }: RelationshipLabel): Bounds {
  return { x: x - width / 2, y: y - relationshipLabelHeight / 2, width, height: relationshipLabelHeight };
}

const clearance = 12;
const laneSpacing = 16;
const portLength = 26;

type Range = { min: number; max: number };
export type RouteLanes = Map<string, Range[]>;

type Occupied = (left: number, right: number, top: number, bottom: number) => boolean;

export type RouteObstacles = {
  bounds: readonly Bounds[];
  columns: readonly number[];
  rows: readonly number[];
  occupied: Occupied;
};

function occupancy(bounds: readonly Bounds[]): Occupied {
  if (bounds.length <= 8) {
    return (left, right, top, bottom) => bounds.some(({ x, y, width, height }) =>
      right > x && left < x + width && bottom > y && top < y + height,
    );
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { x, y, width, height } of bounds) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
  }
  const axis = maxX - minX >= maxY - minY ? "x" : "y";
  const ordered = [...bounds].sort((a, b) => a[axis] - b[axis]);
  const middle = ordered.length >> 1;
  const first = occupancy(ordered.slice(0, middle));
  const second = occupancy(ordered.slice(middle));
  return (left, right, top, bottom) => right > minX && left < maxX && bottom > minY && top < maxY
    && (first(left, right, top, bottom) || second(left, right, top, bottom));
}

export function routeObstacles(bounds: readonly Bounds[]): RouteObstacles {
  const columns = new Set<number>();
  const rows = new Set<number>();
  for (const { x, y, width, height } of bounds) {
    columns.add(x - clearance).add(x + width + clearance);
    rows.add(y - clearance).add(y + height + clearance);
  }
  return { bounds, columns: [...columns], rows: [...rows], occupied: occupancy(bounds) };
}

function clearRun(x1: number, y1: number, x2: number, y2: number, obstacles: RouteObstacles) {
  return !obstacles.occupied(Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2));
}

export function clearRoute(points: readonly Point[], obstacles: RouteObstacles) {
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    if (!clearRun(start.x, start.y, end.x, end.y, obstacles)) return false;
  }
  return true;
}

function usedLanes(points: readonly Point[]) {
  const lanes: { key: string; min: number; max: number }[] = [];
  // First and last stubs may share a port. Separate the longer runs between them.
  for (let index = 2; index < points.length - 1; index++) {
    const start = points[index - 1];
    const end = points[index];
    const vertical = start.x === end.x;
    const channel = vertical ? start.x : start.y;
    const a = vertical ? start.y : start.x;
    const b = vertical ? end.y : end.x;
    if (Math.abs(a - b) < laneSpacing) continue;
    lanes.push({
      key: `${vertical ? "x" : "y"}:${Math.round(channel / laneSpacing)}`,
      min: Math.min(a, b), max: Math.max(a, b),
    });
  }
  return lanes;
}

export function reserveRoute(points: readonly Point[], lanes: RouteLanes) {
  for (const { key, min, max } of usedLanes(points)) {
    const ranges = lanes.get(key) ?? [];
    ranges.push({ min, max });
    lanes.set(key, ranges);
  }
}

function overlapsLane(points: readonly Point[], lanes: RouteLanes) {
  return usedLanes(points).some(({ key, min, max }) =>
    lanes.get(key)?.some((range) => Math.min(max, range.max) - Math.max(min, range.min) >= laneSpacing),
  );
}

const shifts = [0, -laneSpacing, laneSpacing, -2 * laneSpacing, 2 * laneSpacing, -3 * laneSpacing, 3 * laneSpacing];

export function routeConnector(
  from: Endpoint,
  to: Endpoint,
  obstacles: RouteObstacles,
  lanes: RouteLanes,
): Point[] | null {
  let shared: Point[] | null = null;
  function acceptsClearRoute(points: Point[]) {
    if (!overlapsLane(points, lanes)) return true;
    shared ??= points;
    return false;
  }

  const coincident = from.x === to.x && from.y === to.y;
  const facing = from.side !== to.side && (to.x - from.x) * from.side > 0;
  const projectedGap = facing ? Math.abs(to.x - from.x) : Infinity;
  const lead = Math.min(portLength, projectedGap / 3);
  const side = from.side;

  if (!coincident) {
    const center = facing ? (from.x + to.x) / 2 : side * (Math.max(from.x * side, to.x * side) + portLength);
    const viaColumn = (x: number) => [
      from, { x, y: from.y }, { x, y: to.y }, to,
    ];
    const usesBothPorts = (x: number) => (x - from.x) * from.side >= lead && (x - to.x) * to.side >= lead;
    for (const shift of shifts) {
      const x = center + shift;
      if (!usesBothPorts(x)) continue;
      const points = viaColumn(x);
      if (clearRoute(points, obstacles) && acceptsClearRoute(points)) return points;
    }
    const outsideColumns = obstacles.columns
      .filter(usesBothPorts).sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    for (const x of outsideColumns) {
      const points = viaColumn(x);
      if (clearRoute(points, obstacles) && acceptsClearRoute(points)) return points;
    }
  }

  // A middle column may be blocked at both ends. Route over or under it using independent exits from each port.
  const startExits = [lead, lead / 2, Math.min(1, lead)]
    .map((distance) => from.x + from.side * distance)
    .filter((start) => clearRun(from.x, from.y, start, from.y, obstacles));
  const endExits = [coincident ? lead + laneSpacing : lead, lead / 2, Math.min(1, lead)]
    .map((distance) => to.x + to.side * distance)
    .filter((end) => clearRun(end, to.y, to.x, to.y, obstacles));
  if (!startExits.length || !endExits.length) return shared;
  const preferredRow = from.y === to.y ? from.y - 24 : (from.y + to.y) / 2;
  const rows = [...new Set([...shifts.map((shift) => preferredRow + shift), ...obstacles.rows])]
    .sort((a, b) => Math.abs(a - preferredRow) - Math.abs(b - preferredRow));
  for (const y of rows) {
    if (y === from.y || y === to.y) continue;
    const clearEndExits = endExits.filter((end) => clearRun(end, y, end, to.y, obstacles));
    if (!clearEndExits.length) continue;
    for (const start of startExits) {
      if (!clearRun(start, from.y, start, y, obstacles)) continue;
      for (const end of clearEndExits) {
        if (start === end || !clearRun(start, y, end, y, obstacles)) continue;
        const points = [from, { x: start, y: from.y }, { x: start, y }, { x: end, y }, { x: end, y: to.y }, to];
        if (acceptsClearRoute(points)) return points;
      }
    }
  }
  return shared;
}

function length(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function toward(a: Point, b: Point, by: number): Point {
  return { x: a.x + (b.x - a.x) * by, y: a.y + (b.y - a.y) * by };
}

function line(a: Point, b: Point) {
  if (a.x === b.x && a.y === b.y) return "";
  return a.y === b.y ? ` H ${b.x}` : ` V ${b.y}`;
}

function atDistance(points: readonly Point[], sizes: readonly number[], distance: number) {
  for (const [index, size] of sizes.entries()) {
    if (size > 0 && distance <= size) return toward(points[index], points[index + 1], distance / size);
    distance -= size;
  }
  return points[points.length - 1];
}

function labelWidth(text: string) {
  let width = 16;
  for (const letter of text) {
    if (/[MWmw@%]/u.test(letter) || letter >= "\u0250") width += 12;
    else if (/[iIl.,:!'|\s]/u.test(letter)) width += 4;
    else width += 7.5;
  }
  return Math.ceil(width);
}

function placeLabel(
  name: string, points: readonly Point[], sizes: readonly number[], total: number, obstacles: RouteObstacles,
): RelationshipLabel {
  const center = atDistance(points, sizes, total / 2);
  if (!name) return { ...center, text: "", width: 0 };
  const characters = Array.from(name);
  const text = characters.length > 30 ? characters.slice(0, 29).join("") + "…" : name;
  const width = labelWidth(text);
  const halfHeight = relationshipLabelHeight / 2 + 3;
  const fits = ({ x, y }: Point, candidateWidth: number) => {
    const halfWidth = candidateWidth / 2 + 3;
    return clearRoute([{ x: x - halfWidth, y: y - halfHeight }, { x: x + halfWidth, y: y + halfHeight }], obstacles);
  };
  if (fits(center, width)) return { ...center, text, width };

  const candidates = [center, ...[0.4375, 0.5625, 0.375, 0.625, 0.25, 0.75, 0.125, 0.875]
    .map((portion) => atDistance(points, sizes, total * portion))];
  for (const point of candidates) {
    if (point !== center && fits(point, width)) return { ...point, text, width };
    for (const side of [1, -1]) {
      const edge = point.x + side * 6;
      const beside = { x: edge + side * width / 2, y: point.y };
      if (fits(beside, width) && clearRoute([point, { x: edge, y: point.y }], obstacles)) {
        return { ...beside, text, width, leader: `M ${point.x} ${point.y} H ${edge}` };
      }
    }
  }

  let compactAt = center;
  let space = 0;
  for (const point of candidates) {
    let halfWidth = Infinity;
    for (const { x, y, width, height } of obstacles.bounds) {
      if (point.y + halfHeight <= y || point.y - halfHeight >= y + height) continue;
      halfWidth = Math.min(halfWidth, Math.max(x - point.x, point.x - x - width));
    }
    const available = (halfWidth - 3) * 2;
    if (available > space) {
      compactAt = point;
      space = available;
    }
  }
  for (let count = Math.min(29, characters.length - 1); count > 0; count--) {
    const abbreviated = characters.slice(0, count).join("") + "…";
    const compactWidth = labelWidth(abbreviated);
    if (compactWidth <= space) return { ...compactAt, text: abbreviated, width: compactWidth };
  }
  return { ...compactAt, text: "…", width: labelWidth("…") };
}

export function connectorDrawing(points: readonly Point[], curved: boolean, obstacles: RouteObstacles, name = "") {
  const first = points[0];
  let path = `M ${first.x} ${first.y}`;
  let previous = first;
  const samples = [first];
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i];
    const before = points[i - 1];
    const after = points[i + 1];
    const incoming = length(before, corner);
    const outgoing = length(corner, after);
    if (!incoming || !outgoing || before.x === after.x || before.y === after.y) {
      path += line(previous, corner);
      samples.push(corner);
      previous = corner;
      continue;
    }
    const radius = Math.min(curved ? 54 : 8, incoming / 2, outgoing / 2);
    const entry = toward(corner, before, radius / incoming);
    const exit = toward(corner, after, radius / outgoing);
    // The curve stays inside this corner's rectangle, so keep it square when an obstacle occupies that rectangle.
    if (!clearRoute([entry, exit], obstacles)) {
      path += line(previous, corner);
      samples.push(corner);
      previous = corner;
      continue;
    }
    const controlIn = toward(entry, corner, 0.55);
    const controlOut = toward(exit, corner, 0.55);
    path += line(previous, entry);
    path += curved
      ? ` C ${controlIn.x} ${controlIn.y} ${controlOut.x} ${controlOut.y} ${exit.x} ${exit.y}`
      : ` Q ${corner.x} ${corner.y} ${exit.x} ${exit.y}`;
    samples.push(entry);
    // Approximate path length without reading SVG layout when a table moves.
    for (const t of [0.25, 0.5, 0.75]) {
      const a = toward(entry, curved ? controlIn : corner, t);
      const b = toward(curved ? controlOut : corner, exit, t);
      const center = toward(controlIn, controlOut, t);
      const sample = curved ? toward(toward(a, center, t), toward(center, b, t), t) : toward(a, b, t);
      samples.push(sample);
    }
    samples.push(exit);
    previous = exit;
  }
  const last = points[points.length - 1];
  path += line(previous, last);
  samples.push(last);
  const sizes = samples.slice(1).map((point, index) => length(samples[index], point));
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const markerOffset = Math.min(28, total / 4);
  return {
    path,
    label: placeLabel(name, samples, sizes, total, obstacles),
    markers: {
      start: atDistance(samples, sizes, markerOffset),
      end: atDistance(samples, sizes, total - markerOffset),
    },
  };
}
