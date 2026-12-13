import type { DiagramEntityId, DiagramRelationship, DiagramTable } from "../../library/domain/document";

export const headerHeight = 50;
export const fieldHeight = 37;
export const tableBottomInset = 7;
export const defaultTableWidth = 220;
export const viewHeight = headerHeight + 60;

export function positiveSize(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function linkedFieldsByTable(relationships: readonly DiagramRelationship[]) {
  const linked = new Map<DiagramEntityId, Set<DiagramEntityId>>();
  function include(tableId: DiagramEntityId, fieldId: DiagramEntityId) {
    const fields = linked.get(tableId) ?? new Set<DiagramEntityId>();
    fields.add(fieldId);
    linked.set(tableId, fields);
  }
  for (const relationship of relationships) {
    for (const pair of relationship.fields) {
      include(relationship.startTableId, pair.startFieldId);
      include(relationship.endTableId, pair.endFieldId);
    }
  }
  return linked;
}

export function visibleTableFields(table: DiagramTable, linked?: ReadonlySet<DiagramEntityId>) {
  return table.collapsed === true ? table.fields.filter(({ id }) => linked?.has(id)) : table.fields;
}

export function tableHeight(visibleRows: number, collapsed: boolean) {
  return headerHeight + tableBottomInset + (collapsed ? visibleRows : Math.max(1, visibleRows)) * fieldHeight;
}
