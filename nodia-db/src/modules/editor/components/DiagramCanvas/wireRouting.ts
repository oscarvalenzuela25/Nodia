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

export function clearRoute(points: readonly Point[], obstacles: readonly Bounds[]) {
  return points.slice(1).every((end, index) => {
    const start = points[index];
    const left = Math.min(start.x, end.x);
    const right = Math.max(start.x, end.x);
    const top = Math.min(start.y, end.y);
    const bottom = Math.max(start.y, end.y);
    return !obstacles.some(({ x, y, width, height }) =>
      right > x && left < x + width && bottom > y && top < y + height,
    );
  });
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
  obstacles: readonly Bounds[],
  lanes: RouteLanes,
): Point[] | null {
  let shared: Point[] | null = null;
  function usable(points: Point[]) {
    if (!clearRoute(points, obstacles)) return false;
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
      if (usable(points)) return points;
    }
    const outsideColumns = [...new Set(obstacles.flatMap(({ x, width }) => [x - clearance, x + width + clearance]))]
      .filter(usesBothPorts).sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    for (const x of outsideColumns) {
      const points = viaColumn(x);
      if (usable(points)) return points;
    }
  }

  // A middle column may be blocked at both ends. Route over or under it using independent exits from each port.
  const preferredRow = from.y === to.y ? from.y - 24 : (from.y + to.y) / 2;
  const rows = [...new Set([
    ...shifts.map((shift) => preferredRow + shift),
    ...obstacles.flatMap(({ y, height }) => [y - clearance, y + height + clearance]),
  ])].sort((a, b) => Math.abs(a - preferredRow) - Math.abs(b - preferredRow));
  const startExits = [lead, lead / 2, Math.min(1, lead)].map((distance) => from.x + from.side * distance);
  const endExits = [coincident ? lead + laneSpacing : lead, lead / 2, Math.min(1, lead)]
    .map((distance) => to.x + to.side * distance);
  for (const y of rows) {
    if (y === from.y || y === to.y) continue;
    for (const start of startExits) {
      for (const end of endExits) {
        if (start === end) continue;
        const points = [from, { x: start, y: from.y }, { x: start, y }, { x: end, y }, { x: end, y: to.y }, to];
        if (usable(points)) return points;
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
  name: string, points: readonly Point[], sizes: readonly number[], total: number, obstacles: readonly Bounds[],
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
    for (const { x, y, width, height } of obstacles) {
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

export function connectorDrawing(points: readonly Point[], curved: boolean, obstacles: readonly Bounds[], name = "") {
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
