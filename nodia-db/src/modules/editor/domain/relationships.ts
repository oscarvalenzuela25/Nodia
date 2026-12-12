import type {
  DiagramDocument, DiagramEntityId, DiagramField, DiagramRelationship, DiagramTable, RelationshipFields,
} from "../../library/domain/document";
import { fieldsAreCompatible, getDialect, normalizeAction } from "./dialects";
import { editorError } from "./editorError";
import { nameKey, requireId, requireName, requireUniqueName } from "./schemaUtils";

export const cardinalities = ["one_to_one", "one_to_many", "many_to_one", "many_to_many"] as const;
type Cardinality = typeof cardinalities[number];

export function createRelationship(
  id: DiagramEntityId,
  startTableId: DiagramEntityId,
  endTableId: DiagramEntityId,
  fields: readonly RelationshipFields[],
): DiagramRelationship {
  const [first, ...rest] = fields;
  if (!first) editorError("invalid-reference");
  return {
    id, startTableId, endTableId, fields: [first, ...rest],
    name: "fk_" + String(id),
    cardinality: "many_to_one",
    updateConstraint: "No action",
    deleteConstraint: "No action",
    color: "",
  };
}

function endpoints(link: DiagramRelationship, reverse = false) {
  const { startTableId, endTableId } = link;
  return link.fields.map((field) => JSON.stringify(
    reverse
      ? [endTableId, field.endFieldId, startTableId, field.startFieldId]
      : [startTableId, field.startFieldId, endTableId, field.endFieldId],
  )).sort();
}

function relationshipKey(link: DiagramRelationship): string {
  const direct = JSON.stringify(endpoints(link));
  const reversed = JSON.stringify(endpoints(link, true));
  return direct < reversed ? direct : reversed;
}

function ownerTableId(link: DiagramRelationship) {
  return link.cardinality === "one_to_many" ? link.endTableId : link.startTableId;
}

export function validateRelationship(
  document: DiagramDocument, link: DiagramRelationship, previous?: DiagramRelationship,
): DiagramRelationship {
  requireId(link.id);
  const name = requireName(link.name);
  requireUniqueName(name, document.content.relationships.filter((item) => item.id !== link.id && ownerTableId(item) === ownerTableId(link)));
  if (!cardinalities.includes(link.cardinality as Cardinality)) editorError("invalid-value", link.cardinality);
  const profile = getDialect(document.database);
  const update = normalizeAction(link.updateConstraint);
  const remove = normalizeAction(link.deleteConstraint);
  if ((!update || !profile.updateActions.includes(update)) && previous?.updateConstraint !== link.updateConstraint) {
    editorError("unsupported-action", link.updateConstraint);
  }
  if ((!remove || !profile.actions.includes(remove)) && previous?.deleteConstraint !== link.deleteConstraint) {
    editorError("unsupported-action", link.deleteConstraint);
  }
  const start = document.content.tables.find((table) => table.id === link.startTableId);
  const end = document.content.tables.find((table) => table.id === link.endTableId);
  if (!start || !end || !link.fields.length) editorError("invalid-reference");
  const from = new Set<DiagramEntityId>();
  const to = new Set<DiagramEntityId>();
  const key = relationshipKey(link);
  const changedEndpoints = previous === undefined || relationshipKey(previous) !== key;
  for (const pair of link.fields) {
    const left = start.fields.find((field) => field.id === pair.startFieldId);
    const right = end.fields.find((field) => field.id === pair.endFieldId);
    if (!left || !right || (start.id === end.id && left.id === right.id)) editorError("invalid-reference");
    if (from.has(left.id) || to.has(right.id)) editorError("invalid-reference");
    if (changedEndpoints && !fieldsAreCompatible(left, right, document.database)) editorError("incompatible-fields");
    const child = link.cardinality === "one_to_many" ? right : left;
    const cleared = remove === "Set null" || update === "Set null";
    if (cleared && (child.notNull || child.primary) && (changedEndpoints ||
      previous?.deleteConstraint !== link.deleteConstraint || previous?.updateConstraint !== link.updateConstraint ||
      previous?.cardinality !== link.cardinality)) {
      editorError("unsupported-action", "Set null");
    }
    from.add(left.id);
    to.add(right.id);
  }
  if (document.content.relationships.some((item) => item.id !== link.id && relationshipKey(item) === key)) {
    editorError("duplicate-relationship");
  }
  return { ...link, name, updateConstraint: update ?? link.updateConstraint, deleteConstraint: remove ?? link.deleteConstraint };
}

export function flipRelationship(link: DiagramRelationship): DiagramRelationship {
  const [first, ...rest] = link.fields;
  const reversePair = (pair: RelationshipFields): RelationshipFields => ({
    ...pair, startFieldId: pair.endFieldId, endFieldId: pair.startFieldId,
  });
  const inverse = link.cardinality === "many_to_one" ? "one_to_many"
    : (link.cardinality === "one_to_many" ? "many_to_one" : link.cardinality);
  return {
    ...link, cardinality: inverse, startTableId: link.endTableId, endTableId: link.startTableId,
    fields: [reversePair(first), ...rest.map(reversePair)],
  };
}

function singularForms(name: string) {
  const plural = nameKey(name);
  const terms = new Set([plural]);
  if (plural.endsWith("ies")) terms.add(plural.slice(0, -3) + "y");
  if (/(?:ches|shes|xes|ses|zes)$/.test(plural)) terms.add(plural.slice(0, -2));
  if (plural.endsWith("s") && !plural.endsWith("ss")) terms.add(plural.slice(0, -1));
  return terms;
}

function childKey(tableId: DiagramEntityId, fieldId: DiagramEntityId): string {
  return JSON.stringify([tableId, fieldId]);
}

function foreignNames(parentNames: ReadonlySet<string>, parentField: DiagramField) {
  const key = nameKey(parentField.name);
  return [...parentNames].flatMap((name) => [name + "_" + key, name + key]);
}

function matchedChildField(childFields: ReadonlyMap<string, DiagramField[]>, parentNames: ReadonlySet<string>, parentField: DiagramField) {
  const key = nameKey(parentField.name);
  const prefixed = foreignNames(parentNames, parentField);
  const possible = new Set(prefixed.flatMap((name) => childFields.get(name) ?? []));
  if (!possible.size && key !== "id") for (const field of childFields.get(key) ?? []) possible.add(field);
  return possible.size === 1 ? possible.values().next().value : undefined;
}

function fieldsByName(table: DiagramTable) {
  const result = new Map<string, DiagramField[]>();
  for (const field of table.fields) {
    const key = nameKey(field.name);
    const previous = result.get(key);
    if (previous) previous.push(field);
    else result.set(key, [field]);
  }
  return result;
}

function uniqueFieldGroup(table: DiagramTable, fields: readonly DiagramField[]): boolean {
  const [first] = fields;
  if (fields.length === 1 && first.unique) return true;
  const names = new Set(fields.map((field) => nameKey(field.name)));
  return [...(table.uniqueConstraints ?? []), ...table.indices.filter((index) => index.unique)]
    .some((index) => index.fields.length === names.size && index.fields.every((name) => names.has(nameKey(name))));
}

export function detectRelationships(document: DiagramDocument): DiagramRelationship[] {
  const { tables, relationships } = document.content;
  const occupied = new Set<string>();
  const keys = new Set(relationships.map(relationshipKey));
  const ids = new Set(relationships.map((relation) => relation.id));
  for (const link of relationships) {
    const reversed = link.cardinality === "one_to_many";
    for (const pair of link.fields) {
      occupied.add(childKey(ownerTableId(link), reversed ? pair.endFieldId : pair.startFieldId));
    }
  }
  const candidates: Array<{ link: DiagramRelationship; children: string[] }> = [];
  const counts = new Map<string, number>();
  const primaryTables = tables.flatMap((table) => {
    const primary = table.fields.filter((field) => field.primary);
    return primary.length ? [{ table, primary, names: singularForms(table.name) }] : [];
  });
  const possibleByField = new Map<string, Set<(typeof primaryTables)[number]>>();
  for (const parent of primaryTables) {
    for (const field of parent.primary) {
      const names = foreignNames(parent.names, field);
      const bare = nameKey(field.name);
      if (bare !== "id") names.push(bare);
      for (const name of names) {
        const group = possibleByField.get(name) ?? new Set();
        group.add(parent);
        possibleByField.set(name, group);
      }
    }
  }
  for (const child of tables) {
    const fields = fieldsByName(child);
    const possible = new Set([...fields.keys()].flatMap((name) => [...(possibleByField.get(name) ?? [])]));
    for (const parent of possible) {
      if (child.id === parent.table.id) continue;
      const matched = parent.primary.map((field) => matchedChildField(fields, parent.names, field));
      if (!matched.every((field): field is DiagramField => field !== undefined)
        || new Set(matched.map((field) => field.id)).size !== matched.length) continue;
      const children = matched.map((field) => childKey(child.id, field.id));
      if (children.some((key) => occupied.has(key))) continue;
      if (!matched.every((field, index) => fieldsAreCompatible(field, parent.primary[index], document.database))) continue;
      const pairs = matched.map((field, index) => ({ startFieldId: field.id, endFieldId: parent.primary[index].id }));
      const idBase = "auto:" + JSON.stringify([child.id, parent.table.id, matched.map((field) => field.id)]);
      let id = idBase;
      for (let suffix = 2; ids.has(id); suffix++) id = idBase + ":" + suffix;
      const draft = createRelationship(id, child.id, parent.table.id, pairs);
      if (keys.has(relationshipKey(draft))) continue;
      ids.add(id);
      const nameBase = ["fk", child.name, ...matched.map((field) => field.name), parent.table.name].join("_");
      let name = nameBase;
      const usedNames = new Set([...relationships, ...candidates.map(({ link }) => link)]
        .filter((link) => ownerTableId(link) === child.id).map((link) => nameKey(link.name)));
      for (let suffix = 2; usedNames.has(nameKey(name)); suffix++) name = nameBase + "_" + suffix;
      candidates.push({
        link: { ...draft, name, cardinality: uniqueFieldGroup(child, matched) ? "one_to_one" : "many_to_one" },
        children,
      });
      for (const key of children) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return candidates.filter(({ children }) => children.every((key) => counts.get(key) === 1)).map(({ link }) => link);
}
