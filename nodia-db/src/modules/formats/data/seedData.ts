import { baseDataType } from "../../editor/domain/dialects";
import { isEntityId } from "../../editor/domain/schemaUtils";
import type { DiagramDocument, DiagramEntityId, DiagramField, DiagramRelationship, DiagramTable } from "../../library/domain/document";
import type { SqlDialect } from "../application/formatTypes";

export const seedQuantities = [5, 10, 25, 50, 100] as const;
export type SeedFormat = "sql" | "json" | "csv";
export interface SeedOptions {
  tableIds: readonly DiagramEntityId[];
  count: (typeof seedQuantities)[number];
  format: SeedFormat;
  database: SqlDialect;
  includeNulls: boolean;
  seed: number;
}

type SeedValue = string | number | boolean | null | readonly (string | number | boolean)[];
type WarningCode = "partial_reference" | "cycle" | "many_to_many" | "unknown_type" | "check" | "unique" | "incompatible_fk" | "identity";
export type SeedWarning = { code: WarningCode; name: string };
export type SeedResult =
  | { ok: true; text: string; rowCount: number; warnings: readonly SeedWarning[] }
  | { ok: false; code: "size" | "empty" };

type Row = Map<DiagramEntityId, SeedValue>;
type SeedTable = { table: DiagramTable; rows: Row[] };
type ForeignKey = { childId: DiagramEntityId; parentId: DiagramEntityId; columns: readonly { child: DiagramEntityId; parent: DiagramEntityId }[]; name: string };

const seedCellLimit = 200_000;
const maxSeedText = 8 * 1024 * 1024;

function randomFor(seed: number) {
  let state = (seed >>> 0) || 0x6d2b79f5;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}

function nonEmptySchema(item: DiagramTable) {
  return typeof item.schemaName === "string" && item.schemaName.length > 0 ? item.schemaName : undefined;
}

function fullName(item: DiagramTable) {
  const schema = nonEmptySchema(item);
  return schema ? schema + "." + item.name : item.name;
}

function keyFrom(link: DiagramRelationship): ForeignKey {
  const inverse = link.cardinality === "one_to_many";
  return {
    childId: inverse ? link.endTableId : link.startTableId,
    parentId: inverse ? link.startTableId : link.endTableId,
    name: link.name,
    columns: link.fields.map((pair) => inverse ? {
      child: pair.endFieldId, parent: pair.startFieldId,
    } : { child: pair.startFieldId, parent: pair.endFieldId }),
  };
}

function primaryIds(table: DiagramTable) {
  const natural = table.fields.filter(({ primary }) => primary).map(({ id }) => id);
  if (!Array.isArray(table.dbmlPrimaryOrder)) return natural;
  const primary = new Set(natural);
  const order = table.dbmlPrimaryOrder.filter((id: unknown): id is DiagramEntityId => isEntityId(id) && primary.has(id));
  return new Set(order).size === natural.length ? order : natural;
}

function fieldSize(field: DiagramField) {
  return Number(String(field.size ?? "").split(",")[0]) || undefined;
}

function sampleField(
  field: DiagramField, enumValues: readonly string[] | undefined, row: number, random: () => number,
): SeedValue | undefined {
  const type = baseDataType(field.type);
  const values = field.values?.length ? field.values : enumValues;
  const number = row + 1;
  const suffix = (random() + 1).toString(36).slice(2, 8);
  let value: string | number | boolean | undefined;
  if (values?.length) value = values[row % values.length];
  else if (/^(?:BOOL(?:EAN)?|BIT)$/.test(type)) value = row % 2 === 0;
  else if (/^(?:INT(?:EGER|[248])?|(?:TINY|SMALL|MEDIUM|BIG)INT|(?:SMALL|BIG)?SERIAL|NUMBER|NUMERIC|DEC(?:IMAL)?|(?:SMALL)?MONEY|FLOAT\d*|DOUBLE(?: PRECISION)?|REAL|BINARY_(?:FLOAT|DOUBLE))$/.test(type)) {
    const precision = /^(?:NUMBER|NUMERIC|DEC(?:IMAL)?)$/.test(type) ? fieldSize(field) : undefined;
    value = precision && precision < 12 ? number % (10 ** precision) : number;
  } else if (/^(?:DATE|DATETIME\d*|SMALLDATETIME|TIMESTAMP(?: WITH(?:OUT)? TIME ZONE)?|TIMESTAMPTZ|DATETIMEOFFSET)$/.test(type)) {
    const date = new Date(Date.UTC(2024, 0, number, 12, 34, 56)).toISOString();
    value = type === "DATE" ? date.slice(0, 10) : date.slice(0, 19).replace("T", " ");
  } else if (/^TIME(?: WITH(?:OUT)? TIME ZONE)?$/.test(type)) {
    value = "12:" + String(number % 60).padStart(2, "0") + ":00";
  } else if (/^(?:UUID|UNIQUEIDENTIFIER)$/.test(type)) {
    value = "00000000-0000-4000-8000-" + (suffix + number.toString(16)).replace(/[^0-9a-f]/g, "a").padStart(12, "0");
  } else if (/^JSONB?$/.test(type)) {
    value = JSON.stringify({ sample: number });
  } else if (/^(?:(?:N?VAR)?CHAR2?|(?:N|TINY|MEDIUM|LONG)?TEXT|CLOB|NCLOB|STRING|VARCHAR2|NVARCHAR2|XML)$/.test(type)) {
    const word = /^[\w-]*email[\w-]*$/i.test(field.name) ? "demo" + number + "@example.test" : number.toString(36) + " demo " + suffix;
    value = type === "XML" ? "<sample>" + number + "</sample>" : fieldSize(field) ? word.slice(0, fieldSize(field)) : word;
  }
  if (value === undefined) return undefined;
  return field.isArray === true || /\[\s*\]$/.test(field.type) ? [value] : value;
}

function orderTables(tables: readonly SeedTable[], links: readonly ForeignKey[]) {
  const map = new Map(tables.map((item) => [item.table.id, item]));
  const degree = new Map<DiagramEntityId, number>();
  const children = new Map<DiagramEntityId, DiagramEntityId[]>();
  for (const link of links) {
    degree.set(link.childId, (degree.get(link.childId) ?? 0) + 1);
    const targets = children.get(link.parentId) ?? [];
    targets.push(link.childId);
    children.set(link.parentId, targets);
  }
  const ready = tables.filter(({ table }) => !degree.has(table.id));
  for (let cursor = 0; cursor < ready.length; cursor++) {
    for (const child of children.get(ready[cursor].table.id) ?? []) {
      const left = (degree.get(child) ?? 1) - 1;
      degree.set(child, left);
      const next = map.get(child);
      if (left === 0 && next) ready.push(next);
    }
  }
  const deferred = tables.filter(({ table }) => (degree.get(table.id) ?? 0) > 0);
  return { ordered: [...ready, ...deferred], deferred: new Set(deferred.map(({ table }) => table.id)), map };
}

function uniqueGroups(table: DiagramTable) {
  const namedFields = new Map(table.fields.map(({ id, name }) => [name, id]));
  const primary = primaryIds(table);
  const groups = [
    ...(primary.length ? [primary] : []),
    ...table.fields.filter(({ unique }) => unique).map(({ id }) => [id]),
  ];
  for (const index of [...table.indices.filter(({ unique }) => unique), ...(table.uniqueConstraints ?? [])]) {
    const columns = index.fields.map((name) => namedFields.get(name));
    if (columns.length && columns.every((column): column is DiagramEntityId => column !== undefined)) groups.push(columns);
  }
  return groups;
}

function signature(row: Row, ids: readonly DiagramEntityId[]) {
  const values = ids.map((id) => row.get(id));
  return values.some((value) => value === undefined || value === null) ? null : JSON.stringify(values);
}

function quote(name: string, database: SqlDialect) {
  if (database === "transactsql") return "[" + name.replaceAll("]", "]]") + "]";
  const char = database === "mysql" || database === "mariadb" ? String.fromCharCode(96) : '"';
  return char + name.replaceAll(char, char + char) + char;
}

function literal(value: SeedValue, database: SqlDialect): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return ["postgresql", "mysql", "mariadb"].includes(database) ? String(value).toUpperCase() : value ? "1" : "0";
  if (typeof value !== "string") return database === "postgresql" ? "ARRAY[" + value.map((cell) => literal(cell, database)).join(", ") + "]" : literal(JSON.stringify(value), database);
  const escaped = ["mysql", "mariadb"].includes(database) ? value.replaceAll("\\", "\\\\") : value;
  const apostrophes = escaped.replaceAll("'", "''");
  return (database === "transactsql" ? "N" : "") + "'" + apostrophes + "'";
}

function sqlRows(item: SeedTable, options: SeedOptions, warn: (code: WarningCode, name: string) => void) {
  const { table, rows } = item;
  const database = options.database;
  const schema = nonEmptySchema(table);
  const name = (schema ? quote(schema, database) + "." : "") + quote(table.name, database);
  const identity = table.fields.some(({ increment }) => increment);
  const includesOracleIdentity = database === "oraclesql" && identity;
  if (includesOracleIdentity) warn("identity", fullName(table));
  const fields = includesOracleIdentity ? table.fields.filter(({ increment }) => !increment) : table.fields;
  if (!fields.length) return [];
  const header = "INSERT INTO " + name + " (" + fields.map(({ name }) => quote(name, database)).join(", ") + ")" +
    (database === "postgresql" && identity ? " OVERRIDING SYSTEM VALUE" : "") + " VALUES ";
  const statements = rows.map((row) => header + "(" + fields.map(({ id }) => literal(row.get(id) ?? null, database)).join(", ") + ");");
  if (database === "transactsql" && identity) return ["SET IDENTITY_INSERT " + name + " ON;", ...statements, "SET IDENTITY_INSERT " + name + " OFF;"];
  return statements;
}

function csvCell(value: SeedValue) {
  if (value === null) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value === "string" && /^\s*[=+\-@]/u.test(text)) text = "'" + text;
  return /[",\r\n]/u.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function csvText(tables: readonly SeedTable[]) {
  const columns = [...new Set(tables.flatMap(({ table }) => table.fields.map(({ name }) => name)))];
  let marker = "_table";
  while (columns.includes(marker)) marker += "_";
  const multi = tables.length > 1;
  const lines = [(multi ? [marker, ...columns] : columns).map(csvCell).join(",")];
  for (const { table, rows } of tables) {
    const fields = new Map(table.fields.map(({ id, name }) => [name, id]));
    for (const row of rows) {
      const cells = columns.map((name) => {
        const id = fields.get(name);
        return id === undefined ? null : row.get(id) ?? null;
      });
      lines.push((multi ? [fullName(table), ...cells] : cells).map(csvCell).join(","));
    }
  }
  return lines.join("\r\n") + "\r\n";
}

export function generateSeedData(document: DiagramDocument, options: SeedOptions): SeedResult {
  const selection = new Set(options.tableIds);
  const tables = document.content.tables.filter(({ id, fields }) => selection.has(id) && fields.length > 0);
  if (!tables.length) return { ok: false, code: "empty" };
  if (!seedQuantities.includes(options.count) || tables.reduce((sum, { fields }) => sum + fields.length, 0) * options.count > seedCellLimit) {
    return { ok: false, code: "size" };
  }

  const random = randomFor(options.seed);
  const warnings = new Map<string, SeedWarning>();
  const warn = (code: WarningCode, name: string) => warnings.set(JSON.stringify([code, name]), { code, name });
  const enums = new Map(document.content.enums.map(({ name, values, schemaName }) => [JSON.stringify([schemaName ?? "", name.toLowerCase()]), values]));
  const protectedFields = new Map<DiagramEntityId, Set<DiagramEntityId>>();
  const links: ForeignKey[] = [];
  for (const relationship of document.content.relationships) {
    const link = keyFrom(relationship);
    if (!selection.has(link.childId)) continue;
    if (relationship.cardinality === "many_to_many") {
      warn("many_to_many", link.name);
      continue;
    }
    if (!selection.has(link.parentId)) {
      warn("partial_reference", link.name);
      continue;
    }
    links.push(link);
    for (const [tableId, key] of [[link.childId, "child"], [link.parentId, "parent"]] as const) {
      const fields = protectedFields.get(tableId) ?? new Set<DiagramEntityId>();
      for (const pair of link.columns) fields.add(pair[key]);
      protectedFields.set(tableId, fields);
    }
  }
  const data: SeedTable[] = tables.map((table) => {
    const userKeys = uniqueGroups(table);
    const required = new Set([...userKeys.flat(), ...(protectedFields.get(table.id) ?? [])]);
    const rows = Array.from({ length: options.count }, (_, row) => new Map(table.fields.map((field): [DiagramEntityId, SeedValue] => {
      if (field.check) warn("check", fullName(table) + "." + field.name);
      if (options.includeNulls && !field.notNull && !field.check && !required.has(field.id) && (row + 1) % 5 === 0) return [field.id, null];
      const name = field.type.toLowerCase();
      const values = enums.get(JSON.stringify([field.dbmlTypeSchema ?? table.schemaName ?? "", name])) ?? enums.get(JSON.stringify(["", name]));
      const sample = sampleField(field, values, row, random);
      if (sample === undefined) warn("unknown_type", fullName(table) + "." + field.name);
      return [field.id, sample ?? null];
    })));
    return { table, rows };
  });

  const { ordered, deferred, map } = orderTables(data, links);
  const linksByChild = new Map<DiagramEntityId, ForeignKey[]>();
  for (const link of links) {
    const group = linksByChild.get(link.childId) ?? [];
    group.push(link);
    linksByChild.set(link.childId, group);
  }
  for (const { table, rows } of ordered) {
    if (deferred.has(table.id)) warn("cycle", fullName(table));
    for (const link of linksByChild.get(table.id) ?? []) {
      if (deferred.has(table.id) && deferred.has(link.parentId)) continue;
      const parent = map.get(link.parentId);
      if (!parent) continue;
      rows.forEach((row, index) => {
        const referenced = parent.rows[index];
        const values = link.columns.map(({ parent }) => referenced.get(parent));
        if (values.every((value): value is NonNullable<SeedValue> => value !== undefined && value !== null)) {
          link.columns.forEach(({ child }, index) => row.set(child, values[index]));
        }
      });
    }
    for (const group of uniqueGroups(table)) {
      const values = new Set<string>();
      for (const row of rows) {
        const key = signature(row, group);
        if (key === null || values.has(key)) warn("unique", fullName(table));
        if (key !== null) values.add(key);
      }
    }
  }

  for (const link of links) {
    if (deferred.has(link.childId) && deferred.has(link.parentId)) continue;
    const parents = map.get(link.parentId);
    const children = map.get(link.childId);
    if (!parents || !children) continue;
    const target = link.columns.map(({ parent }) => parent);
    const source = link.columns.map(({ child }) => child);
    const allowed = new Set(parents.rows.map((row) => signature(row, target)).filter((key) => key !== null));
    if (children.rows.some((row) => !allowed.has(signature(row, source) ?? ""))) warn("incompatible_fk", link.name);
  }

  // Bound expansion before repeating field labels, identifier quoting and escaped values in output.
  let estimatedCharacters = 0;
  for (const { table, rows } of ordered) {
    const nameLength = fullName(table).length;
    const columnLength = table.fields.reduce((size, field) => size + field.name.length, 0);
    for (const row of rows) {
      estimatedCharacters += 16 + 2 * (nameLength + columnLength) + row.size * 16;
      for (const value of row.values()) {
        if (typeof value === "string") estimatedCharacters += 2 * value.length;
        else if (Array.isArray(value)) estimatedCharacters += value.reduce((size, cell) => size + 8 + String(cell).length * 2, 0);
      }
      if (estimatedCharacters > maxSeedText) return { ok: false, code: "size" };
    }
  }

  let text: string;
  switch (options.format) {
    case "json": {
      const fields = ({ table, rows }: SeedTable) => rows.map((row) => Object.fromEntries(table.fields.map(({ id, name }) => [name, row.get(id)])));
      text = JSON.stringify(Object.fromEntries(ordered.map((item) => [fullName(item.table), fields(item)])), null, 2) + "\n";
      break;
    }
    case "csv": text = csvText(ordered); break;
    case "sql": text = ordered.map((item) => sqlRows(item, options, warn).join("\n")).filter(Boolean).join("\n\n") + "\n"; break;
  }
  if (text.length > maxSeedText || new TextEncoder().encode(text).byteLength > maxSeedText) return { ok: false, code: "size" };
  return { ok: true, text, rowCount: tables.length * options.count, warnings: [...warnings.values()] };
}
