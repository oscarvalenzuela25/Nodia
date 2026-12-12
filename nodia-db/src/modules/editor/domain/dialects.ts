import type { DiagramDocument, DiagramEntityId, DiagramField } from "../../library/domain/document";
import { editorError } from "./editorError";
import { nameKey } from "./schemaUtils";
import { buildViewQuery } from "./views";

export type DialectId = "generic" | "postgresql" | "mysql" | "mariadb" | "sqlite" | "transactsql" | "oraclesql";
export type ReferentialAction = "No action" | "Restrict" | "Cascade" | "Set null" | "Set default";

export type EditorDialect = {
  readonly id: DialectId;
  readonly types: readonly string[];
  readonly defaultType: string;
  readonly hasEnums: boolean;
  readonly hasTypes: boolean;
  readonly hasArrays: boolean;
  readonly hasUnsignedTypes: boolean;
  readonly hasMaterializedViews: boolean;
  readonly hasInheritance: boolean;
  readonly actions: readonly ReferentialAction[];
  readonly updateActions: readonly ReferentialAction[];
};

const allActions: readonly ReferentialAction[] = ["No action", "Restrict", "Cascade", "Set null", "Set default"];
const mysqlActions: readonly ReferentialAction[] = ["No action", "Restrict", "Cascade", "Set null"];
const sqlServerActions: readonly ReferentialAction[] = ["No action", "Cascade", "Set null", "Set default"];

function dialect(
  id: DialectId,
  defaultType: string,
  types: string,
  overrides: Partial<Omit<EditorDialect, "id" | "types" | "defaultType">> = {},
): EditorDialect {
  return {
    id, defaultType, types: types.split("|"),
    hasEnums: false, hasTypes: false, hasArrays: false, hasUnsignedTypes: false,
    hasMaterializedViews: false, hasInheritance: false, actions: allActions, updateActions: allActions,
    ...overrides,
  };
}

const mysqlTypes = "TINYINT|SMALLINT|MEDIUMINT|INTEGER|BIGINT|DECIMAL|NUMERIC|FLOAT|DOUBLE|BIT|BOOLEAN|TIME|TIMESTAMP|DATE|DATETIME|YEAR|CHAR|VARCHAR|BINARY|VARBINARY|TINYBLOB|BLOB|MEDIUMBLOB|LONGBLOB|TINYTEXT|TEXT|MEDIUMTEXT|LONGTEXT|ENUM|SET|GEOMETRY|POINT|LINESTRING|POLYGON|MULTIPOINT|MULTILINESTRING|MULTIPOLYGON|GEOMETRYCOLLECTION|JSON";
const postgresTypes = "SMALLINT|INTEGER|BIGINT|DECIMAL|NUMERIC|REAL|DOUBLE PRECISION|SMALLSERIAL|SERIAL|BIGSERIAL|MONEY|CHAR|VARCHAR|TEXT|BYTEA|DATE|TIME|TIMETZ|TIMESTAMP|TIMESTAMPTZ|INTERVAL|BOOLEAN|POINT|LINE|LSEG|BOX|PATH|POLYGON|CIRCLE|CIDR|INET|MACADDR|MACADDR8|BIT|VARBIT|VECTOR|HALFVEC|SPARSEVEC|TSVECTOR|TSQUERY|JSON|JSONB|UUID|XML";

const profiles: Record<DialectId, EditorDialect> = {
  generic: dialect("generic", "INT", "INT|SMALLINT|BIGINT|DECIMAL|NUMERIC|NUMBER|FLOAT|DOUBLE|REAL|CHAR|VARCHAR|VARCHAR2|TEXT|TIME|TIMESTAMP|DATE|DATETIME|BOOLEAN|BINARY|VARBINARY|BLOB|CLOB|NCLOB|JSON|UUID|ENUM|SET", {
    hasTypes: true, hasMaterializedViews: true,
  }),
  postgresql: dialect("postgresql", "INTEGER", postgresTypes, {
    hasEnums: true, hasTypes: true, hasArrays: true, hasMaterializedViews: true, hasInheritance: true,
  }),
  mysql: dialect("mysql", "INTEGER", mysqlTypes, { hasUnsignedTypes: true, actions: mysqlActions, updateActions: mysqlActions }),
  mariadb: dialect("mariadb", "INTEGER", mysqlTypes + "|UUID|INET4|INET6", {
    hasUnsignedTypes: true, actions: mysqlActions, updateActions: mysqlActions,
  }),
  sqlite: dialect("sqlite", "INTEGER", "INTEGER|REAL|NUMERIC|BOOLEAN|VARCHAR|TEXT|BLOB|TIME|TIMESTAMP|DATE|DATETIME"),
  transactsql: dialect("transactsql", "INTEGER", "TINYINT|SMALLINT|INTEGER|BIGINT|BIT|DECIMAL|NUMERIC|FLOAT|DOUBLE|REAL|MONEY|SMALLMONEY|DATE|DATETIME|DATETIME2|DATETIMEOFFSET|SMALLDATETIME|TIME|TIMESTAMP|CHAR|VARCHAR|TEXT|NCHAR|NVARCHAR|NTEXT|BINARY|VARBINARY|IMAGE|UNIQUEIDENTIFIER|XML|CURSOR|SQL_VARIANT|JSON", {
    actions: sqlServerActions, updateActions: sqlServerActions,
  }),
  oraclesql: dialect("oraclesql", "INTEGER", "INTEGER|NUMBER|FLOAT|LONG|VARCHAR2|NVARCHAR2|CHAR|NCHAR|CLOB|NCLOB|BLOB|BFILE|JSON|VECTOR|DATE|TIMESTAMP|INTERVAL|BOOLEAN|RAW", {
    hasMaterializedViews: true, actions: ["No action", "Cascade", "Set null"], updateActions: ["No action"],
  }),
};

const dialectAliases = new Map<string, DialectId>([
  ["postgres", "postgresql"], ["mssql", "transactsql"], ["sqlserver", "transactsql"],
  ["sql-server", "transactsql"], ["oracle", "oraclesql"],
]);

function resolveDialect(database: string): EditorDialect | undefined {
  const key = nameKey(database);
  const id = dialectAliases.get(key) ?? key;
  return Object.hasOwn(profiles, id) ? profiles[id as DialectId] : undefined;
}

export function getDialect(database: string): EditorDialect {
  return resolveDialect(database) ?? profiles.generic;
}

export const dialectIds = Object.keys(profiles) as DialectId[];

const aliases = new Map([
  ["INT", "INTEGER"], ["INT2", "SMALLINT"], ["INT4", "INTEGER"], ["INT8", "BIGINT"], ["BOOL", "BOOLEAN"],
  ["CHARACTER", "CHAR"], ["CHARACTER VARYING", "VARCHAR"], ["DEC", "DECIMAL"], ["DOUBLE", "DOUBLE PRECISION"],
  ["TIMESTAMP WITH TIME ZONE", "TIMESTAMPTZ"], ["TIMESTAMP WITHOUT TIME ZONE", "TIMESTAMP"],
  ["TIME WITH TIME ZONE", "TIMETZ"], ["TIME WITHOUT TIME ZONE", "TIME"],
]);

export function baseDataType(type: string): string {
  return type.trim().toUpperCase().replace(/\s+(?:UNSIGNED|ZEROFILL)\b/g, "")
    .replace(/\s*\[\s*\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
}

function canonicalType(type: string): string {
  const base = baseDataType(type);
  return aliases.get(base) ?? base;
}

const acceptedTypes = new Map(Object.values(profiles).map((profile) => [profile.id, new Set(profile.types.map(canonicalType))]));

export function canIncrement(database: string, type: string): boolean {
  const normalized = canonicalType(type);
  const id = getDialect(database).id;
  if (id === "sqlite") return type.trim().toUpperCase() === "INTEGER";
  if (id === "oraclesql") return false;
  return ["TINYINT", "SMALLINT", "MEDIUMINT", "INTEGER", "BIGINT"].includes(normalized);
}

export type EditorDomainOptions = { readonly customTypes?: readonly string[] };

export function isKnownDataType(document: DiagramDocument, type: string, options: EditorDomainOptions = {}): boolean {
  const profile = getDialect(document.database);
  const normalized = canonicalType(type);
  return (options.customTypes?.some((candidate) => canonicalType(candidate) === normalized) ?? false)
    || (acceptedTypes.get(profile.id)?.has(normalized) ?? false)
    || (profile.hasTypes && document.content.types.some((item) => canonicalType(item.name) === normalized))
    || (profile.hasEnums && document.content.enums.some((item) => canonicalType(item.name) === normalized));
}

function typeFamily(type: string): string {
  const base = canonicalType(type);
  if (/^(TINYINT|SMALLINT|MEDIUMINT|INTEGER|BIGINT|SMALLSERIAL|SERIAL|BIGSERIAL)$/.test(base)) return "integer";
  if (/^(DECIMAL|NUMERIC|NUMBER|FLOAT|REAL|DOUBLE PRECISION|MONEY|SMALLMONEY)$/.test(base)) return "decimal";
  if (/^(N?CHAR|N?VARCHAR2?|N?TEXT|TINYTEXT|MEDIUMTEXT|LONGTEXT|N?CLOB|LONG)$/.test(base)) return "text";
  if (/^(BINARY|VARBINARY|BLOB|BYTEA|IMAGE|RAW|TINYBLOB|MEDIUMBLOB|LONGBLOB|BFILE)$/.test(base)) return "binary";
  if (/^(BOOLEAN|BIT)$/.test(base)) return "boolean";
  if (/^(JSON|JSONB)$/.test(base)) return "json";
  if (/^(UUID|UNIQUEIDENTIFIER)$/.test(base)) return "uuid";
  if (/^(TIMESTAMP|TIMESTAMPTZ|DATETIME|DATETIME2|SMALLDATETIME|DATETIMEOFFSET)$/.test(base)) return "timestamp";
  return base;
}

function arrayField(field: DiagramField): boolean {
  return field.isArray === true || /\[\s*\]/.test(field.type);
}

export function fieldsAreCompatible(left: DiagramField, right: DiagramField, database: string): boolean {
  if (arrayField(left) !== arrayField(right)) return false;
  const profile = getDialect(database);
  if (typeFamily(left.type) !== typeFamily(right.type)) return false;
  if (profile.id !== "mysql" && profile.id !== "mariadb") return true;
  if (typeFamily(left.type) !== "integer") return true;
  const unsigned = (field: DiagramField) => field.unsigned === true || /\bUNSIGNED\b/i.test(field.type);
  return canonicalType(left.type) === canonicalType(right.type) && unsigned(left) === unsigned(right);
}

export function normalizeAction(value: string): ReferentialAction | undefined {
  const normalized = nameKey(value).replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  return allActions.find((action) => nameKey(action) === normalized);
}

export type DialectChange = {
  readonly tableId: DiagramEntityId;
  readonly fieldId: DiagramEntityId;
  readonly from: string;
  readonly to: string;
};

function representativeType(field: DiagramField, document: DiagramDocument, target: EditorDialect, options: EditorDomainOptions): string {
  if (isKnownDataType(document, field.type, options)) return target.hasArrays ? field.type : field.type.replace(/\[\s*\]/g, "");
  const preferred: Record<string, string[]> = {
    integer: [target.defaultType, "BIGINT", "NUMERIC"],
    decimal: ["NUMERIC", "DECIMAL", "NUMBER", "REAL"],
    text: ["TEXT", "CLOB", "VARCHAR2", "VARCHAR"],
    binary: ["BLOB", "BYTEA", "VARBINARY", "RAW"],
    boolean: ["BOOLEAN", "BIT", target.defaultType],
    json: ["JSON", "JSONB", "TEXT", "CLOB"],
    uuid: ["UUID", "UNIQUEIDENTIFIER", "TEXT", "VARCHAR2"],
    timestamp: ["TIMESTAMP", "DATETIME", "DATE"],
  };
  return [...(preferred[typeFamily(field.type)] ?? []), "TEXT", "CLOB", "VARCHAR2"]
    .find((candidate) => target.types.includes(candidate)) ?? target.defaultType;
}

function describeFieldType(field: DiagramField): string {
  return field.type
    + (field.isArray === true && !/\[\s*\]/.test(field.type) ? "[]" : "")
    + (field.unsigned === true && !/\bUNSIGNED\b/i.test(field.type) ? " UNSIGNED" : "")
    + (field.increment ? " ↑" : "");
}

export function planDialectChange(document: DiagramDocument, database: string, options: EditorDomainOptions = {}): {
  document: DiagramDocument;
  changes: readonly DialectChange[];
  limitations: readonly EditorDiagnostic[];
} {
  const target = resolveDialect(database) ?? editorError("unsupported-feature", database);
  if (target.id === document.database) return { document, changes: [], limitations: [] };
  const converted = { ...document, database: target.id };
  const changes: DialectChange[] = [];
  const tables = document.content.tables.map((table) => {
    let changed = false;
    const fields = table.fields.map((field) => {
      let type = representativeType(field, converted, target, options);
      if (!target.hasUnsignedTypes) type = type.replace(/\s+(?:UNSIGNED|ZEROFILL)\b/gi, "");
      if (target.id === "sqlite" && field.primary && field.increment && canonicalType(type) === "INTEGER") type = "INTEGER";
      const next = {
        ...field, type,
        ...(field.isArray === true && !target.hasArrays ? { isArray: false } : {}),
        ...(field.unsigned === true && !target.hasUnsignedTypes ? { unsigned: false } : {}),
        increment: field.increment && canIncrement(target.id, type) && (target.id !== "sqlite" || field.primary),
      };
      const from = describeFieldType(field);
      const to = describeFieldType(next);
      if (from === to) return field;
      changed = true;
      changes.push({ tableId: table.id, fieldId: field.id, from, to });
      return next;
    });
    return changed ? { ...table, fields } : table;
  });
  const result = { ...converted, content: { ...document.content, tables } };
  return { document: result, changes, limitations: diagnoseDiagram(result, options) };
}

type DiagnosticCode =
  | "unknown-dialect" | "invalid-name" | "duplicate-name" | "unknown-type" | "unsupported-action"
  | "invalid-reference" | "incompatible-fields" | "unsupported-feature" | "missing-primary" | "invalid-view" | "invalid-value";

export type EditorDiagnostic = {
  readonly code: DiagnosticCode;
  readonly tableId?: DiagramEntityId;
  readonly fieldId?: DiagramEntityId;
  readonly entityId?: DiagramEntityId;
  readonly name?: string;
};

export function diagnoseDiagram(document: DiagramDocument, options: EditorDomainOptions = {}): EditorDiagnostic[] {
  const issues: EditorDiagnostic[] = [];
  const profile = getDialect(document.database);
  if (!resolveDialect(document.database)) issues.push({ code: "unknown-dialect", name: document.database });
  const tableNames = new Set<string>();
  const knownTables = new Set(document.content.tables.map(({ name }) => nameKey(name)));
  const byTable = new Map(document.content.tables.map((table) => [table.id, new Map(table.fields.map((field) => [field.id, field]))]));
  for (const table of document.content.tables) {
    const key = nameKey(table.name);
    if (!key) issues.push({ code: "invalid-name", tableId: table.id });
    if (tableNames.has(key)) issues.push({ code: "duplicate-name", tableId: table.id, name: table.name });
    tableNames.add(key);
    if (table.fields.length && !table.fields.some((field) => field.primary)) issues.push({ code: "missing-primary", tableId: table.id, name: table.name });
    if (!profile.hasInheritance && table.inherits?.length) issues.push({ code: "unsupported-feature", tableId: table.id, name: table.name });
    for (const parent of table.inherits ?? []) {
      if (nameKey(parent) === key || !knownTables.has(nameKey(parent))) {
        issues.push({ code: "invalid-reference", tableId: table.id, name: parent });
      }
    }
    const names = new Set<string>();
    for (const field of table.fields) {
      const key = nameKey(field.name);
      const address = { tableId: table.id, fieldId: field.id };
      if (!key) issues.push({ code: "invalid-name", ...address });
      if (names.has(key)) issues.push({ code: "duplicate-name", ...address, name: field.name });
      names.add(key);
      if (!isKnownDataType(document, field.type, options)) issues.push({ code: "unknown-type", ...address, name: field.type });
      if ((field.type === "ENUM" || field.type === "SET") && !field.values?.length) {
        issues.push({ code: "invalid-value", ...address, name: field.name });
      }
      if ((field.primary || field.notNull) && typeof field.default === "string" && nameKey(field.default) === "null") {
        issues.push({ code: "invalid-value", ...address, name: field.name });
      }
      if ((!profile.hasArrays && arrayField(field)) || (!profile.hasUnsignedTypes && (field.unsigned === true || /\bUNSIGNED\b/i.test(field.type)))
        || (field.increment && (!canIncrement(document.database, field.type) || (profile.id === "sqlite" && !field.primary)))) {
        issues.push({ code: "unsupported-feature", ...address, name: field.name });
      }
    }
    for (const constraint of [...table.indices, ...(table.uniqueConstraints ?? [])]) {
      if (!constraint.fields.length || constraint.fields.some((name) => !names.has(nameKey(name)))) {
        issues.push({ code: "invalid-reference", tableId: table.id, name: constraint.name });
      }
    }
  }
  for (const link of document.content.relationships) {
    const deleteAction = normalizeAction(link.deleteConstraint);
    const updateAction = normalizeAction(link.updateConstraint);
    if (!deleteAction || !updateAction || !profile.actions.includes(deleteAction) || !profile.updateActions.includes(updateAction)) {
      issues.push({ code: "unsupported-action", entityId: link.id, name: link.name });
    }
    for (const pair of link.fields) {
      const left = byTable.get(link.startTableId)?.get(pair.startFieldId);
      const right = byTable.get(link.endTableId)?.get(pair.endFieldId);
      if (!left || !right) issues.push({ code: "invalid-reference", entityId: link.id, name: link.name });
      else if (!fieldsAreCompatible(left, right, document.database)) {
        issues.push({ code: "incompatible-fields", entityId: link.id, name: link.name });
      }
      const child = link.cardinality === "one_to_many" ? right : left;
      if ((deleteAction === "Set null" || updateAction === "Set null") && (child?.notNull || child?.primary)) {
        issues.push({ code: "unsupported-action", entityId: link.id, name: link.name });
      }
    }
  }
  for (const view of document.content.views) {
    if (view.materialized === true && !profile.hasMaterializedViews) issues.push({ code: "unsupported-feature", entityId: view.id, name: view.name });
    if (buildViewQuery(view, document.content.tables, profile.id).issues.length) issues.push({ code: "invalid-view", entityId: view.id, name: view.name });
  }
  if (!profile.hasEnums) for (const item of document.content.enums) issues.push({ code: "unsupported-feature", name: item.name });
  if (!profile.hasTypes) for (const item of document.content.types) issues.push({ code: "unsupported-feature", name: item.name });
  return issues;
}
