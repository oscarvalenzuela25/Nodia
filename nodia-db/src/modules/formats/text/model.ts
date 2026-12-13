import { baseDataType, getDialect, normalizeAction } from "../../editor/domain/dialects";
import type {
  DiagramDocument, DiagramEntityId, DiagramEnum, DiagramField, DiagramRelationship, DiagramTable, LegacyJsonObject,
} from "../../library/domain/document";
import { isControlCharacter } from "../../library/domain/text";

const aliases = new Map([
  ["INT", "INTEGER"], ["INT2", "SMALLINT"], ["INT4", "INTEGER"], ["INT8", "BIGINT"], ["BOOL", "BOOLEAN"],
  ["CHARACTER VARYING", "VARCHAR"], ["CHARACTER", "CHAR"], ["DOUBLE", "DOUBLE PRECISION"], ["DEC", "DECIMAL"],
  ["TIMESTAMP WITH TIME ZONE", "TIMESTAMPTZ"], ["TIMESTAMP WITHOUT TIME ZONE", "TIMESTAMP"],
  ["TIME WITH TIME ZONE", "TIMETZ"], ["TIME WITHOUT TIME ZONE", "TIME"],
]);

const families = [
  ["integer", /^(?:TINYINT|SMALLINT|MEDIUMINT|INTEGER|SERIAL|SMALLSERIAL|YEAR)$/],
  ["bigint", /^(?:BIGINT|BIGSERIAL)$/],
  ["decimal", /^(?:DECIMAL|NUMERIC|NUMBER|MONEY|SMALLMONEY)$/],
  ["float", /^(?:FLOAT|REAL|DOUBLE PRECISION|BINARY_FLOAT|BINARY_DOUBLE)$/],
  ["boolean", /^(?:BOOLEAN|BIT)$/],
  ["json", /^JSONB?$/],
  ["binary", /^(?:BINARY|VARBINARY|BYTEA|IMAGE|RAW|TINYBLOB|BLOB|MEDIUMBLOB|LONGBLOB|BFILE)$/],
  ["uuid", /^(?:UUID|UNIQUEIDENTIFIER)$/],
  ["date", /^DATE$/],
  ["time", /^(?:TIME|TIMETZ)$/],
  ["timestamp", /^(?:TIMESTAMP|TIMESTAMPTZ|DATETIME|DATETIME2|DATETIMEOFFSET|SMALLDATETIME)$/],
  ["text", /^(?:N?CHAR|N?VARCHAR2?|N?TEXT|TINYTEXT|MEDIUMTEXT|LONGTEXT|N?CLOB|LONG|XML)$/],
] as const;

export type FieldType = typeof families[number][0] | "enum" | "set" | "other";
export type FieldDefault =
  | { kind: "literal"; value: string | boolean | null }
  | { kind: "number" | "expression"; value: string };

export type ExportField = {
  source: DiagramField;
  base: string;
  type: FieldType;
  args: readonly number[];
  dimensions: number;
  unsigned: boolean;
  generated: boolean;
  nullable: boolean;
  values: readonly string[];
  enumDefinition?: DiagramEnum;
  defaultValue?: FieldDefault;
};

export type ExportTable = {
  source: DiagramTable;
  schema: string | undefined;
  fields: readonly ExportField[];
  primary: readonly ExportField[];
  indexes: readonly { name: string; fields: readonly ExportField[]; unique: boolean; constraint: boolean }[];
};

export type ExportRelation = {
  source: DiagramRelationship;
  start: ExportTable;
  end: ExportTable;
  left: readonly ExportField[];
  right: readonly ExportField[];
};

export type ExportModel = {
  document: DiagramDocument;
  dialect: ReturnType<typeof getDialect>["id"];
  tables: readonly ExportTable[];
  relations: readonly ExportRelation[];
  warn(message: string): void;
};

export function databaseSchema(source: LegacyJsonObject) {
  return typeof source.schemaName === "string" && source.schemaName.trim() ? source.schemaName : undefined;
}

export function qualifiedName(table: ExportTable) {
  return table.schema === undefined ? table.source.name : table.schema + "." + table.source.name;
}

export function stringLiteral(value: string) {
  return JSON.stringify(value).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}

export function oneLine(value: string) {
  return Array.from(value, (character) => isControlCharacter(character) || /[\u2028\u2029]/.test(character) ? " " : character).join("");
}

const numericLiteral = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i;

function parseDefault(field: DiagramField): FieldDefault | undefined {
  const value = field.default;
  const kind = field.dbmlDefaultType;
  if (kind === "string") return { kind: "literal", value: String(value) };
  if (typeof value === "boolean") return { kind: "literal", value };
  if (typeof value === "number") return Number.isFinite(value) ? { kind: "number", value: String(value) } : undefined;
  const candidate = value.trim();
  if (kind === "expression") return { kind: "expression", value: candidate };
  if (!candidate) return undefined;
  if (numericLiteral.test(candidate)) return { kind: "number", value: candidate };
  if (/^(true|false|null)$/i.test(candidate)) {
    const literal = candidate.toLowerCase();
    return { kind: "literal", value: literal === "null" ? null : literal === "true" };
  }
  if (candidate.charCodeAt(0) === 96 && candidate.charCodeAt(candidate.length - 1) === 96) {
    return { kind: "expression", value: candidate.slice(1, -1) };
  }
  if (/^(?:[\w.]+\s*\([\s\S]*\)|CURRENT_(?:DATE|TIME|TIMESTAMP)|LOCALTIME(?:STAMP)?)$/i.test(candidate)) {
    return { kind: "expression", value: candidate };
  }
  if (candidate.startsWith("'") && candidate.endsWith("'")) {
    return { kind: "literal", value: candidate.slice(1, -1).replaceAll("''", "'") };
  }
  return { kind: "literal", value };
}

function schemaField(table: DiagramTable, field: DiagramField, enums: readonly DiagramEnum[], dialect: ExportModel["dialect"], warn: ExportModel["warn"]): ExportField {
  const original = baseDataType(field.type);
  const rowVersion = dialect === "transactsql" && /^(?:ROWVERSION|TIMESTAMP)$/.test(original);
  const base = rowVersion ? "ROWVERSION" : aliases.get(original) ?? original;
  const rawArgs = field.size ?? /\(([^()]*)\)/.exec(field.type)?.[1];
  const parsed = rawArgs === undefined ? [] : String(rawArgs).split(",").map((item) => /^\s*\d+\s*$/.test(item) ? Number(item) : NaN);
  const args = parsed.length <= 2 && parsed.every((value) => Number.isSafeInteger(value) && value >= 0) ? parsed : [];
  const arrayDepth = (field.type.match(/\[\s*\]/g)?.length ?? 0) || (field.isArray === true ? 1 : 0);
  const dimensions = Math.min(arrayDepth, 8);
  if (dimensions !== arrayDepth) warn("Array depth truncated for " + oneLine(table.name + "." + field.name) + ".");
  const schema = typeof field.dbmlTypeSchema === "string" ? field.dbmlTypeSchema : databaseSchema(table);
  const enumDefinition = enums.find((entry) => {
    const name = baseDataType(entry.name);
    const enumSchema = databaseSchema(entry);
    return (name === original && (enumSchema === schema || enumSchema === undefined && schema === "public"))
      || (enumSchema !== undefined && baseDataType(enumSchema) + "." + name === original);
  });
  const values = field.values ?? enumDefinition?.values ?? [];
  const type = rowVersion ? "binary" : base === "SET" ? "set" : values.length || base === "ENUM" || enumDefinition ? "enum"
    : families.find(([, pattern]) => pattern.test(base))?.[0] ?? "other";
  return {
    source: field, base, type, args, dimensions, values, enumDefinition,
    unsigned: field.unsigned === true || /\bUNSIGNED\b/i.test(field.type),
    generated: rowVersion || field.increment || /^(?:SMALLSERIAL|SERIAL|BIGSERIAL)$/.test(base),
    nullable: !field.primary && !field.notNull,
    defaultValue: rowVersion ? undefined : parseDefault(field),
  };
}

function tableModel(table: DiagramTable, enums: readonly DiagramEnum[], dialect: ExportModel["dialect"], warn: ExportModel["warn"]): ExportTable {
  const fields = table.fields.map((field) => schemaField(table, field, enums, dialect, warn));
  const primary = fields.filter(({ source }) => source.primary);
  const byId = new Map(primary.map((field) => [field.source.id, field]));
  const primaryOrder = Array.isArray(table.dbmlPrimaryOrder) ? table.dbmlPrimaryOrder : [];
  const ordered = primaryOrder.flatMap((id) => {
    if (typeof id !== "string" && typeof id !== "number") return [];
    const field = byId.get(id);
    byId.delete(id);
    return field === undefined ? [] : [field];
  });
  const byName = new Map(fields.map((field) => [field.source.name, field]));
  const byFoldedName = new Map(fields.map((field) => [field.source.name.toLowerCase(), field]));
  const indexes: ExportTable["indexes"][number][] = [];
  const constraints = [
    ...table.indices.map((index) => ({ ...index, constraint: false })),
    ...(table.uniqueConstraints ?? []).map((constraint) => ({ ...constraint, unique: true, constraint: true })),
  ];
  for (const entry of constraints) {
    const members = entry.fields.flatMap((name) => {
      const field = byName.get(name) ?? byFoldedName.get(name.toLowerCase());
      return field === undefined ? [] : [field];
    });
    if (!members.length || members.length !== entry.fields.length || new Set(members).size !== members.length) {
      warn("Invalid index or unique constraint on " + oneLine(table.name) + ": " + oneLine(entry.name));
      continue;
    }
    indexes.push({ ...entry, fields: members });
  }
  return { source: table, schema: databaseSchema(table), fields, primary: [...ordered, ...byId.values()], indexes };
}

export function exportModel(document: DiagramDocument, warn: ExportModel["warn"]): ExportModel {
  const dialect = getDialect(document.database).id;
  const tables = document.content.tables.map((table) => tableModel(table, document.content.enums, dialect, warn));
  const byId = new Map(tables.map((table) => [table.source.id, {
    table, fields: new Map<DiagramEntityId, ExportField>(table.fields.map((field) => [field.source.id, field])),
  }]));
  const relations: ExportRelation[] = [];
  for (const source of document.content.relationships) {
    const start = byId.get(source.startTableId);
    const end = byId.get(source.endTableId);
    const left: ExportField[] = [];
    const right: ExportField[] = [];
    for (const pair of source.fields) {
      const from = start?.fields.get(pair.startFieldId);
      const to = end?.fields.get(pair.endFieldId);
      if (from && to) { left.push(from); right.push(to); }
    }
    if (!start || !end || !left.length || left.length !== source.fields.length) {
      warn("Invalid relationship references: " + oneLine(source.name));
      continue;
    }
    relations.push({ source, start: start.table, end: end.table, left, right });
  }
  return { document, dialect, tables, relations, warn };
}

export function foreignKey(relation: ExportRelation) {
  if (relation.source.cardinality === "one_to_many") {
    return { child: relation.end, parent: relation.start, local: relation.right, remote: relation.left };
  }
  return { child: relation.start, parent: relation.end, local: relation.left, remote: relation.right };
}

export function referentialActions(relation: ExportRelation) {
  return {
    onDelete: normalizeAction(relation.source.deleteConstraint),
    onUpdate: normalizeAction(relation.source.updateConstraint),
  };
}

export function columnSetUnique(table: ExportTable, fields: readonly ExportField[], required = false) {
  if (!fields.length || required && fields.some((field) => field.nullable)) return false;
  const same = (key: readonly ExportField[]) => key.length === fields.length && key.every((field) => fields.includes(field));
  return same(table.primary) || fields.length === 1 && fields[0].source.unique
    || table.indexes.some((entry) => entry.unique && same(entry.fields));
}

const languageWords = [
  "abstract", "and", "as", "assert", "async", "await", "break", "case", "catch", "class", "const", "continue", "def",
  "default", "del", "delete", "do", "else", "enum", "except", "export", "extends", "false", "finally", "for", "from",
  "function", "global", "if", "implements", "import", "in", "instanceof", "interface", "is", "lambda", "let",
  "match", "model", "namespace", "new", "none", "nonlocal", "not", "null", "or", "package", "pass", "private", "protected",
  "public", "raise", "readonly", "return", "schema", "self", "static", "super", "switch", "this", "throw", "true", "try",
  "type", "typeof", "undefined", "use", "var", "void", "while", "with", "yield",
];

export function names(style: "pascal" | "camel" | "snake", reserved: readonly string[] = []) {
  const used = new Set([...languageWords, ...reserved].map((value) => value.toLowerCase()));
  return (original: string, fallback: string) => {
    const parts = original.normalize("NFKD").replace(/\p{M}/gu, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2").match(/[A-Za-z0-9]+/g) ?? [];
    const words = parts.map((part) => part.toLowerCase());
    const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
    let base = style === "snake" ? words.join("_") : words.map((word, i) => i || style === "pascal" ? cap(word) : word).join("");
    if (!/^[A-Za-z]/.test(base)) base = base ? fallback + "_" + base : fallback;
    let name = base;
    for (let suffix = 2; used.has(name.toLowerCase()); suffix++) name = base + "_" + suffix;
    used.add(name.toLowerCase());
    return name;
  };
}

export function fieldLabel(table: ExportTable, field: ExportField) {
  return oneLine(qualifiedName(table) + "." + field.source.name);
}

export function sqlType(field: ExportField) {
  const source = field.source;
  const args = source.size !== undefined && String(source.size).trim() !== "" && !source.type.includes("(") ? "(" + source.size + ")" : "";
  const arrays = source.isArray === true && !/\[\s*\]/.test(source.type) ? "[]" : "";
  const unsigned = source.unsigned === true && !/\bUNSIGNED\b/i.test(source.type) ? " UNSIGNED" : "";
  return source.type + args + arrays + unsigned;
}

export function sqlDefault(field: ExportField) {
  const value = field.defaultValue;
  if (value === undefined) return undefined;
  if (value.kind !== "literal") return value.value;
  if (typeof value.value === "string") return "'" + value.value.replaceAll("'", "''") + "'";
  return value.value === null ? "NULL" : value.value ? "TRUE" : "FALSE";
}
