import type {
  DiagramDocument, DiagramEntityId, DiagramField, DiagramRelationship,
  DiagramTable, DiagramUniqueConstraint, LegacyJsonObject, LegacyJsonValue,
} from "../../library/domain/document";
import { qualifiedKey } from "./types";

export function schemaOf(value: LegacyJsonObject): string | null {
  return typeof value.schemaName === "string" && value.schemaName ? value.schemaName : null;
}

function qualified(name: string, schema: string | null) {
  return schema ? `${JSON.stringify(schema)}.${JSON.stringify(name)}` : JSON.stringify(name);
}

function marker(kind: string, identity: LegacyJsonValue) {
  return ` // nodia:${kind}:${encodeURIComponent(JSON.stringify(identity))}`;
}

function quoted(value: string) {
  return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'").replaceAll("\r", "\\r").replaceAll("\n", "\\n")}'`;
}

export const dbmlBacktick = String.fromCharCode(96);

function expression(value: string) {
  const payload = value.replaceAll("\\", "\\\\").replaceAll(dbmlBacktick, "\\" + dbmlBacktick);
  return dbmlBacktick + payload + dbmlBacktick;
}

export function defaultForDbml(value: DiagramField["default"], kind?: LegacyJsonValue) {
  if (kind === "string") return quoted(String(value));
  if (kind === "expression") return expression(String(value));
  if (typeof value !== "string") return String(value);
  const candidate = value.trim();
  if (/^(?:true|false|null|[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)$/i.test(candidate)) return candidate;
  if (/^[\w.]+\s*\([\s\S]*\)$/.test(candidate)) return expression(candidate);
  if (candidate.startsWith(dbmlBacktick) && candidate.endsWith(dbmlBacktick)) return expression(candidate.slice(1, -1));
  return quoted(value);
}

function enumBlock(name: string, schema: string | null, values: readonly string[], identity: string) {
  return `Enum ${qualified(name, schema)} {${identity}\n${values.map((value) => `  ${JSON.stringify(value)}`).join("\n")}\n}`;
}

function fieldType(field: DiagramField, inline: string | undefined) {
  if (inline) return inline;
  const rendered = /^[\w$]+(?:\[\])*$/.test(field.type) ? field.type : JSON.stringify(field.type);
  const schema = typeof field.dbmlTypeSchema === "string" ? field.dbmlTypeSchema : null;
  const args = field.size === undefined ? "" : String(field.size).trim();
  return `${schema ? `${JSON.stringify(schema)}.` : ""}${rendered}${/^[\w\s,.-]+$/.test(args) ? `(${args})` : ""}`;
}

function fieldLine(field: DiagramField, inline: string | undefined, compositePrimary: boolean) {
  const settings = [
    field.primary && !compositePrimary && "pk",
    field.unique && "unique",
    field.notNull && "not null",
    field.increment && "increment",
    (field.default !== "" || field.dbmlDefaultType === "string") && `default: ${defaultForDbml(field.default, field.dbmlDefaultType)}`,
    field.check && `check: ${expression(field.check)}`,
    field.comment && `note: ${quoted(field.comment)}`,
  ].filter(Boolean);
  return `  ${JSON.stringify(field.name)} ${fieldType(field, inline)}${settings.length ? ` [${settings.join(", ")}]` : ""}${marker("field", field.id)}`;
}

function indexLine(index: DiagramUniqueConstraint, unique: boolean, identity: string) {
  const columns = index.fields.map((field) => JSON.stringify(field)).join(", ");
  const settings = [index.name && `name: ${quoted(index.name)}`, unique && "unique"].filter(Boolean);
  return `    (${columns})${settings.length ? ` [${settings.join(", ")}]` : ""}${identity}`;
}

function tableBlock(table: DiagramTable, inline: Map<DiagramEntityId, string> | undefined) {
  const primaryFields = table.fields.filter((field) => field.primary);
  const keyOrder = Array.isArray(table.dbmlPrimaryOrder) ? table.dbmlPrimaryOrder : [];
  const byId = new Map(primaryFields.map((field) => [field.id, field.name]));
  const ordered = [...keyOrder.flatMap((id: LegacyJsonValue) => {
    if (typeof id !== "string" && typeof id !== "number") return [];
    const name = byId.get(id);
    if (name === undefined) return [];
    byId.delete(id);
    return [name];
  }), ...byId.values()];
  const compositePrimary = ordered.length > 1;
  const indices = [
    ...table.indices.map((index, ordinal) => indexLine(index, index.unique, marker("index", ordinal))),
    ...(table.uniqueConstraints ?? []).map((index, ordinal) => indexLine(index, true, marker("constraint", ordinal))),
    ...(compositePrimary ? [`    (${ordered.map((name) => JSON.stringify(name)).join(", ")}) [pk]`] : []),
  ];
  const color = /^#[0-9a-f]{6}$/i.test(table.color) ? ` [headercolor: ${table.color}]` : "";
  return [
    `Table ${qualified(table.name, schemaOf(table))}${color} {${marker("table", table.id)}`,
    ...table.fields.map((field) => fieldLine(field, inline?.get(field.id), compositePrimary)),
    ...(table.comment ? [`  Note: ${quoted(table.comment)}`] : []),
    ...(indices.length ? ["  indexes {", ...indices, "  }"] : []),
    "}",
  ].join("\n");
}

function relationshipBlock(relationship: DiagramRelationship, tables: Map<DiagramEntityId, DiagramTable>) {
  const start = tables.get(relationship.startTableId);
  const end = tables.get(relationship.endTableId);
  if (!start || !end) return null;
  const endpoint = (table: DiagramTable, ids: DiagramEntityId[]) => {
    const fields = new Map(table.fields.map((field) => [field.id, field.name]));
    const names = ids.map((id) => fields.get(id));
    if (names.some((name) => name === undefined)) return null;
    const rendered = names.map((name) => JSON.stringify(name)).join(", ");
    return `${qualified(table.name, schemaOf(table))}.${names.length > 1 ? `(${rendered})` : rendered}`;
  };
  const left = endpoint(start, relationship.fields.map((field) => field.startFieldId));
  const right = endpoint(end, relationship.fields.map((field) => field.endFieldId));
  if (!left || !right) return null;
  const op = relationship.cardinality === "one_to_one" ? "-"
    : relationship.cardinality === "one_to_many" ? "<"
    : relationship.cardinality === "many_to_many" ? "<>" : ">";
  const color = relationship.color;
  const settings = [
    relationship.deleteConstraint && `delete: ${relationship.deleteConstraint.toLowerCase()}`,
    relationship.updateConstraint && `update: ${relationship.updateConstraint.toLowerCase()}`,
    typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) && `color: ${color}`,
  ].filter(Boolean);
  const name = relationship.name ? ` ${JSON.stringify(relationship.name)}` : "";
  return `Ref${name}: ${left} ${op} ${right}${settings.length ? ` [${settings.join(", ")}]` : ""}${marker("ref", relationship.id)}`;
}

export function printDbml({ tables, relationships, enums }: DiagramDocument["content"]) {
  const inline = new Map<DiagramEntityId, Map<DiagramEntityId, string>>();
  const usedNames = new Set(enums.map((item) => qualifiedKey(item.name, schemaOf(item))));
  const enumBlocks = enums.map((item) => {
    const key = qualifiedKey(item.name, schemaOf(item));
    return enumBlock(item.name, schemaOf(item), item.values, marker("enum", key));
  });
  let counter = 0;
  for (const table of tables) {
    for (const field of table.fields) {
      if (!["ENUM", "SET"].includes(field.type.toUpperCase()) || !field.values?.length) continue;
      let name: string;
      do { counter += 1; name = `__nodia_inline_enum_${counter}`; } while (usedNames.has(qualifiedKey(name, null)));
      usedNames.add(qualifiedKey(name, null));
      const fields = inline.get(table.id) ?? new Map<DiagramEntityId, string>();
      fields.set(field.id, name);
      inline.set(table.id, fields);
      enumBlocks.push(enumBlock(name, null, field.values, marker("inline", [table.id, field.id])));
    }
  }

  const tableMap = new Map(tables.map((table) => [table.id, table]));
  return [
    ...enumBlocks,
    ...tables.map((table) => tableBlock(table, inline.get(table.id))),
    ...relationships.map((relationship) => relationshipBlock(relationship, tableMap)).filter(Boolean),
  ].join("\n\n");
}
