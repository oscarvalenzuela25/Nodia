import type {
  DiagramEntityId, DiagramField, DiagramTable, DiagramView, LegacyJsonObject, LegacyJsonValue,
} from "../../library/domain/document";
import { isEntityId, isJsonObject } from "./schemaUtils";

export const joinTypes = ["INNER", "LEFT", "RIGHT", "FULL"] as const;
export type JoinType = typeof joinTypes[number];

export const conditionOperators = ["=", "<>", ">", ">=", "<", "<=", "LIKE", "IN", "IS NULL", "IS NOT NULL"] as const;
export type ConditionOperator = typeof conditionOperators[number];

type Literal = string | number | boolean;

export type ViewJoin = LegacyJsonObject & {
  readonly id: DiagramEntityId;
  readonly tableId: DiagramEntityId;
  readonly type: JoinType;
  readonly on: LegacyJsonObject & {
    readonly leftTableId: DiagramEntityId;
    readonly leftFieldId: DiagramEntityId;
    readonly rightFieldId: DiagramEntityId;
  };
};

export type ViewColumn = LegacyJsonObject & {
  readonly id: DiagramEntityId;
  readonly tableId: DiagramEntityId;
  readonly fieldId: DiagramEntityId;
  readonly alias?: string;
};

export type ViewCondition = LegacyJsonObject & {
  readonly id: DiagramEntityId;
  readonly tableId: DiagramEntityId;
  readonly fieldId: DiagramEntityId;
  readonly connector: "AND" | "OR";
  readonly operator: ConditionOperator;
  readonly value?: Literal | readonly Literal[];
};

export type ViewIssue = {
  readonly code: "base-table" | "join" | "column" | "condition";
  readonly index?: number;
};

function lookup(tables: ReadonlyMap<DiagramEntityId, DiagramTable>, tableId: LegacyJsonValue | undefined, fieldId: LegacyJsonValue | undefined) {
  if (!isEntityId(tableId) || !isEntityId(fieldId)) return undefined;
  const table = tables.get(tableId);
  const field = table?.fields.find((item) => item.id === fieldId);
  return table && field ? { table, field } : undefined;
}

function quoteIdentifier(identifier: string, database: string): string {
  if (database === "mysql" || database === "mariadb") {
    const quote = String.fromCharCode(96);
    return quote + identifier.replaceAll(quote, quote.repeat(2)) + quote;
  }
  if (["transactsql", "mssql", "sqlserver", "sql-server"].includes(database)) {
    return "[" + identifier.replaceAll("]", "]]") + "]";
  }
  return '"' + identifier.replaceAll('"', '""') + '"';
}

function sqlLiteral(value: Literal, field: DiagramField, database: string): string {
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") {
    return database === "transactsql" ? (value ? "1" : "0") : (value ? "TRUE" : "FALSE");
  }
  const trimmed = value.trim();
  const numericType = /^(?:TINYINT|SMALLINT|MEDIUMINT|INT(?:EGER|[248])?|BIGINT|SMALLSERIAL|SERIAL|BIGSERIAL|DEC(?:IMAL)?|NUMERIC|NUMBER|FLOAT|DOUBLE(?: PRECISION)?|REAL|SMALLMONEY|MONEY)(?:\(|\b)/i;
  if (numericType.test(field.type) && /^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(trimmed)) return trimmed;
  if (/^(?:BOOL(?:EAN)?|BIT)$/i.test(field.type) && /^(?:true|false)$/i.test(trimmed)) {
    return sqlLiteral(trimmed.toLowerCase() === "true", field, database);
  }
  if ((database === "mysql" || database === "mariadb") && (value.includes("\\") || value.includes("\0"))) {
    const hex = [...new TextEncoder().encode(value)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return "CONVERT(0x" + hex + " USING utf8mb4)";
  }
  const prefix = database === "transactsql" ? "N" : "";
  return prefix + "'" + value.replaceAll("'", "''") + "'";
}

function isLiteral(value: LegacyJsonValue | undefined): value is Literal {
  return typeof value === "string" || typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value));
}

export function formatViewConditionValue(
  operator: ConditionOperator, value: LegacyJsonValue | undefined, field: DiagramField, database: string,
) {
  if (operator === "IS NULL" || operator === "IS NOT NULL") return "";
  if (operator === "IN") {
    const values = Array.isArray(value) ? value : (typeof value === "string" ? value.split(",").map((item) => item.trim()) : []);
    if (values.length && values.every(isLiteral)) {
      return " (" + values.map((item) => sqlLiteral(item, field, database)).join(", ") + ")";
    }
    return undefined;
  }
  return isLiteral(value) ? " " + sqlLiteral(value, field, database) : undefined;
}

export function buildViewQuery(
  view: DiagramView, tables: readonly DiagramTable[], database = "generic",
): { readonly sql: string; readonly issues: ViewIssue[] } {
  const issues: ViewIssue[] = [];
  const byId = new Map(tables.map((table) => [table.id, table]));
  const base = view.baseTableId !== null ? byId.get(view.baseTableId) : undefined;
  if (!base) return { sql: "", issues: [{ code: "base-table" }] };
  const inScope = new Set([base.id]);
  const quote = (name: string) => quoteIdentifier(name, database);
  const tableName = (table: DiagramTable) => {
    const schema = typeof table.schemaName === "string" ? table.schemaName.trim() : "";
    return schema ? quote(schema) + "." + quote(table.name) : quote(table.name);
  };
  const qualify = ({ table, field }: { table: DiagramTable; field: DiagramField }) =>
    tableName(table) + "." + quote(field.name);

  const joins: string[] = [];
  for (const [index, join] of view.joins.entries()) {
    const { tableId, type, on } = join;
    const joined = isEntityId(tableId) ? byId.get(tableId) : undefined;
    const left = isJsonObject(on) ? lookup(byId, on.leftTableId, on.leftFieldId) : undefined;
    const right = isJsonObject(on) ? lookup(byId, tableId, on.rightFieldId) : undefined;
    if (!joined || !left || !right || !inScope.has(left.table.id) || inScope.has(joined.id)
      || !joinTypes.includes(type as JoinType) || (type === "FULL" && (database === "mysql" || database === "mariadb"))) {
      issues.push({ code: "join", index });
      continue;
    }
    joins.push(type + " JOIN " + tableName(joined) + " ON " + qualify(left) + " = " + qualify(right));
    inScope.add(joined.id);
  }
  const columns: string[] = [];
  for (const [index, column] of view.columns.entries()) {
    const endpoint = lookup(byId, column.tableId, column.fieldId);
    if (!endpoint || !inScope.has(endpoint.table.id)) {
      issues.push({ code: "column", index });
      continue;
    }
    const alias = typeof column.alias === "string" ? column.alias.trim() : "";
    columns.push(qualify(endpoint) + (alias ? " AS " + quote(alias) : ""));
  }
  const conditions: string[] = [];
  for (const [index, condition] of view.conditions.entries()) {
    const endpoint = lookup(byId, condition.tableId, condition.fieldId);
    const operator = condition.operator as ConditionOperator;
    const connector = condition.connector ?? "AND";
    if (!endpoint || !inScope.has(endpoint.table.id) || !conditionOperators.includes(operator) || (connector !== "AND" && connector !== "OR")) {
      issues.push({ code: "condition", index });
      continue;
    }
    const value = formatViewConditionValue(operator, condition.value, endpoint.field, database);
    if (value === undefined) {
      issues.push({ code: "condition", index });
      continue;
    }
    const clause = qualify(endpoint) + " " + operator + value;
    conditions.push(conditions.length ? connector + " " + clause : clause);
  }
  if (issues.length) return { sql: "", issues };
  const statements = ["SELECT " + (columns.length ? columns.join(",\n  ") : "*"), "FROM " + tableName(base), ...joins];
  if (conditions.length) statements.push("WHERE " + conditions.join("\n  "));
  return { sql: statements.join("\n"), issues };
}

type RemovedReference = (tableId: LegacyJsonValue | undefined, fieldId?: LegacyJsonValue) => boolean;

export function pruneViewReferences(
  views: readonly DiagramView[], removed: RemovedReference,
): readonly DiagramView[] {
  let changed = false;
  const updated = views.map((view) => {
    if (view.baseTableId !== null && removed(view.baseTableId)) {
      changed = true;
      return { ...view, baseTableId: null, joins: [], columns: [], conditions: [] };
    }
    const unavailable = new Set<LegacyJsonValue>();
    const joins = view.joins.filter((join) => {
      const { tableId, on } = join;
      const referencesRemoved = isJsonObject(on) &&
        (removed(on.leftTableId, on.leftFieldId) || removed(tableId, on.rightFieldId)
          || (on.leftTableId !== undefined && unavailable.has(on.leftTableId)));
      if (!removed(tableId) && !referencesRemoved) return true;
      if (tableId !== undefined) unavailable.add(tableId);
      return false;
    });
    const referencesRemaining = ({ tableId, fieldId }: LegacyJsonObject) =>
      !removed(tableId, fieldId) && (tableId === undefined || !unavailable.has(tableId));
    const columns = view.columns.filter(referencesRemaining);
    const conditions = view.conditions.filter(referencesRemaining);
    if (joins.length === view.joins.length && columns.length === view.columns.length && conditions.length === view.conditions.length) return view;
    changed = true;
    return { ...view, joins, columns, conditions };
  });
  return changed ? updated : views;
}
