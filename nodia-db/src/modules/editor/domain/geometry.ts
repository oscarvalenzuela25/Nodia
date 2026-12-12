import type { DiagramDocument, DiagramEntityId, DiagramTable } from "../../library/domain/document";
import { editorError } from "./editorError";
import { requirePosition, type Position } from "./schemaUtils";
import { withContent } from "./tables";

export type PositionedKind = "table" | "view" | "area" | "note";
export type EditorEntityPosition = Position & {
  readonly kind: PositionedKind;
  readonly id: DiagramEntityId;
};

export function moveEntities(document: DiagramDocument, positions: readonly EditorEntityPosition[]): DiagramDocument {
  const planned = {
    table: new Map<DiagramEntityId, Position>(), view: new Map<DiagramEntityId, Position>(),
    area: new Map<DiagramEntityId, Position>(), note: new Map<DiagramEntityId, Position>(),
  };
  for (const position of positions) {
    requirePosition(position);
    const group = planned[position.kind];
    if (group.has(position.id)) editorError("duplicate-id");
    group.set(position.id, position);
  }
  function update<T extends Position & { readonly id: DiagramEntityId; readonly locked?: unknown }>(
    records: readonly T[], targets: ReadonlyMap<DiagramEntityId, Position>,
  ): readonly T[] {
    if (!targets.size) return records;
    let seen = 0;
    let changed = false;
    const next = records.map((record) => {
      const position = targets.get(record.id);
      if (!position) return record;
      seen++;
      if (record.locked === true || (record.x === position.x && record.y === position.y)) return record;
      changed = true;
      return { ...record, x: position.x, y: position.y };
    });
    if (seen !== targets.size) editorError("missing-entity");
    return changed ? next : records;
  }
  const { tables, views, areas, notes } = document.content;
  return withContent(document, {
    tables: update(tables, planned.table), views: update(views, planned.view),
    areas: update(areas, planned.area), notes: update(notes, planned.note),
  });
}

function tableWidth(table: DiagramTable) {
  return typeof table.width === "number" && Number.isFinite(table.width) && table.width > 0 ? table.width : 220;
}

const placementOffsets = [
  [0, 0], [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1],
] as const;

export function placeDiagramEntity(
  { content, viewport }: DiagramDocument,
  width = 220,
  height = 180,
): Position {
  const clearance = 28;
  const x = Math.round(viewport.pan.x - width / 2);
  const y = Math.round(viewport.pan.y - height / 2);
  const occupied = [
    ...content.tables.filter(({ hidden }) => hidden !== true).map((table) => ({
      x: table.x, y: table.y, width: tableWidth(table),
      height: 44 + (table.collapsed === true ? 0 : Math.max(1, table.fields.length) * 44),
    })),
    ...content.views.filter(({ hidden }) => hidden !== true).map((view) => ({
      x: view.x, y: view.y, width: typeof view.width === "number" ? view.width : 220, height: 104,
    })),
    ...content.notes.filter(({ hidden }) => hidden !== true).map(({ x, y, width, height }) => ({
      x, y, width: width ?? 240, height,
    })),
  ];
  const sharesColumn = (left: number, box: typeof occupied[number]) =>
    left < box.x + box.width + clearance && left + width + clearance > box.x;

  for (const [dx, dy] of placementOffsets) {
    const left = x + dx * (width + clearance);
    const top = y + dy * (height + clearance);
    if (!occupied.some((box) => sharesColumn(left, box) &&
      top < box.y + box.height + clearance && top + height + clearance > box.y)) {
      return { x: left, y: top };
    }
  }

  return {
    x,
    y: occupied.reduce((bottom, box) => sharesColumn(x, box) ? Math.max(bottom, box.y + box.height + clearance) : bottom, y),
  };
}

function arrangedOrder(document: DiagramDocument, tables: readonly DiagramTable[]) {
  const targets = new Map(tables.map((table) => [table.id, table]));
  const inbound = new Map<DiagramEntityId, number>();
  const children = new Map<DiagramEntityId, Set<DiagramTable>>();
  for (const link of document.content.relationships) {
    const child = link.cardinality === "one_to_many" ? link.endTableId : link.startTableId;
    const parent = child === link.startTableId ? link.endTableId : link.startTableId;
    const target = targets.get(child);
    if (!targets.has(parent) || !target || child === parent) continue;
    const group = children.get(parent) ?? new Set<DiagramTable>();
    if (group.has(target)) continue;
    group.add(target);
    children.set(parent, group);
    inbound.set(child, (inbound.get(child) ?? 0) + 1);
  }
  const ordered = tables.filter(({ id }) => !inbound.has(id));
  for (let cursor = 0; cursor < ordered.length; cursor++) {
    for (const child of children.get(ordered[cursor].id) ?? []) {
      const count = (inbound.get(child.id) ?? 0) - 1;
      if (count === 0) ordered.push(child);
      inbound.set(child.id, count);
    }
  }
  const placed = new Set(ordered.map(({ id }) => id));
  return [...ordered, ...tables.filter(({ id }) => !placed.has(id))];
}

export function arrangeTables(document: DiagramDocument): DiagramDocument {
  const remaining = document.content.tables.filter((table) => table.hidden !== true);
  const locked = remaining.filter((table) => table.locked === true);
  const movable = arrangedOrder(document, remaining.filter((table) => table.locked !== true));
  if (!movable.length) return document;
  const columns = Math.min(8, Math.ceil(Math.sqrt(movable.length)));
  const offsetX = locked.reduce((next, table) => Math.max(next, table.x + tableWidth(table) + 48), 32);
  const positions: EditorEntityPosition[] = [];
  let x = offsetX;
  let y = 32;
  let rowHeight = 0;
  for (const [index, table] of movable.entries()) {
    positions.push({ kind: "table", id: table.id, x, y });
    x += tableWidth(table) + 48;
    rowHeight = Math.max(rowHeight, 64 + (table.collapsed === true ? 0 : table.fields.length * 38));
    if ((index + 1) % columns === 0) {
      x = offsetX;
      y += rowHeight + 48;
      rowHeight = 0;
    }
  }
  return moveEntities(document, positions);
}
