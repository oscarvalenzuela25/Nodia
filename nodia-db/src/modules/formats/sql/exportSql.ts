import { baseDataType, getDialect, normalizeAction, planDialectChange } from "../../editor/domain/dialects";
import { buildViewQuery } from "../../editor/domain/views";
import { isJsonObject } from "../../editor/domain/schemaUtils";
import type {
  DiagramDocument, DiagramField, DiagramIndex, DiagramRelationship, DiagramTable, LegacyJsonObject, LegacyJsonValue,
} from "../../library/domain/document";
import { keyword, lexSql, plainIdentifier, splitStatements, SqlSyntaxError, sqlText } from "./tokens";
import { isMysqlDialect, type SqlDialect, type SqlExportResult } from "./types";

type Emission = {
  readonly dialect: SqlDialect;
  readonly document: DiagramDocument;
  readonly sameDialect: boolean;
  warn(message: string): void;
};

function quote(value: string, dialect: SqlDialect): string {
  if (dialect === "transactsql") return "[" + value.replaceAll("]", "]]") + "]";
  const delimiter = isMysqlDialect(dialect) ? String.fromCharCode(96) : '"';
  return delimiter + value.replaceAll(delimiter, delimiter.repeat(2)) + delimiter;
}

function objectName(item: LegacyJsonObject & { readonly name: string }, dialect: SqlDialect): string {
  return (typeof item.schemaName === "string" && item.schemaName ? quote(item.schemaName, dialect) + "." : "")
    + quote(item.name, dialect);
}

function literal(input: string, dialect: SqlDialect): string {
  if (isMysqlDialect(dialect) && ["\\", "\u0000", "\u001a"].some((character) => input.includes(character))) {
    // A hex literal avoids dependence on NO_BACKSLASH_ESCAPES.
    const hex = [...new TextEncoder().encode(input)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return "CONVERT(0x" + hex + " USING utf8mb4)";
  }
  if (dialect === "postgresql" && input.includes("\\")) return "E'" + input.replaceAll("\\", "\\\\").replaceAll("'", "''") + "'";
  return (dialect === "transactsql" ? "N" : "") + "'" + input.replaceAll("'", "''") + "'";
}

function enumLiteral(input: string, dialect: SqlDialect) {
  return "'" + input.replaceAll("\\", isMysqlDialect(dialect) ? "\\\\" : "\\").replaceAll("'", "''") + "'";
}

const bannedFragmentWords = new Set(["ALTER", "CREATE", "DROP", "INSERT", "UPDATE", "DELETE", "SELECT", "TRUNCATE", "REFERENCES"]);
function fragment(text: string, dialect: SqlDialect): string | undefined {
  try {
    const tokens = lexSql(text, dialect);
    if (!tokens.length || splitStatements(tokens, text, dialect).length !== 1 || tokens.some((token) => keyword(token, ";")
      || token.kind === "word" && bannedFragmentWords.has(token.value.toUpperCase()))) return undefined;
    let depth = 0;
    for (const token of tokens) {
      if (keyword(token, "(")) depth++;
      if (keyword(token, ")")) depth--;
      if (!depth && keyword(token, ",")) return undefined;
    }
    return sqlText(tokens);
  } catch (error) {
    if (!(error instanceof SqlSyntaxError)) throw error;
    return undefined;
  }
}

function supportedTypeText(value: string, dialect: SqlDialect): string | undefined {
  const expression = fragment(value, dialect);
  if (!expression) return undefined;
  const tokens = lexSql(expression, dialect);
  if (!tokens.length || !plainIdentifier(tokens[0])) return undefined;
  const typeClauses = ["PRIMARY", "UNIQUE", "CONSTRAINT", "CHECK", "DEFAULT", "NULL", "FOREIGN", "ON", "COMMENT", "AS"];
  return tokens.every((token) => (plainIdentifier(token) && !typeClauses.some((candidate) => keyword(token, candidate))
    || token.kind === "number" || token.kind === "symbol" && /^[(),.+-]$/.test(token.value))) ? expression : undefined;
}

function nativeTypeName(type: string, field: LegacyJsonObject, context: Emission): string {
  const { dialect, document, sameDialect, warn } = context;
  const schema = sameDialect && typeof field.dbmlTypeSchema === "string" && field.dbmlTypeSchema;
  const declared = (dialect === "postgresql" || dialect === "oraclesql")
    && [...document.content.types, ...(dialect === "postgresql" ? document.content.enums : [])].find((item) =>
      item.name === type && (schema ? item.schemaName === schema : item.schemaName === undefined));
  if (declared) return objectName(declared, dialect);
  if (sameDialect && (schema || field.sqlTypeQuoted === true)) {
    return (schema ? quote(schema, dialect) + "." : "") + quote(type, dialect);
  }
  const normalized = supportedTypeText(type, dialect);
  if (normalized) return normalized;
  warn("Invalid SQL type " + JSON.stringify(type) + " was replaced by " + getDialect(dialect).defaultType + ".");
  return getDialect(dialect).defaultType;
}

function renderType(field: LegacyJsonObject & { readonly type: string }, context: Emission): string {
  const { dialect, warn } = context;
  const input = field.type.trim();
  const base = baseDataType(input);
  const array = typeof field.sqlArraySuffix === "string" && /^(?:\[\d*\])+$/.test(field.sqlArraySuffix) ? field.sqlArraySuffix
    : input.match(/(?:\[\s*\d*\s*\])+$/)?.[0]?.replace(/\s+/g, "") ?? "";
  const isArray = field.isArray === true || Boolean(array);
  const unsigned = field.unsigned === true || /\b(?:UNSIGNED|ZEROFILL)\b/i.test(input);
  const raw = input.replace(/(?:\[\s*\d*\s*\])+$/, "").replace(/\s+(?:UNSIGNED|ZEROFILL)\b/gi, "").trim();
  let definition: string;
  if (isMysqlDialect(dialect) && (base === "ENUM" || base === "SET")) {
    const values = Array.isArray(field.values) ? field.values.filter((value): value is string => typeof value === "string") : [];
    if (values.length) return base + "(" + values.map((value) => enumLiteral(value, dialect)).join(", ") + ")";
    warn(base + " has no values and was exported as VARCHAR(255).");
    return "VARCHAR(255)";
  }

  definition = nativeTypeName(raw, field, context);
  const size = typeof field.size === "string" || typeof field.size === "number" ? String(field.size).trim() : "";
  if (size && !definition.includes("(")) {
    if (/^(?:\d+(?:\s*,\s*-?\d+)?|MAX)$/i.test(size) && (size.toUpperCase() !== "MAX" || dialect === "transactsql")) {
      if (/^(?:TIME|TIMESTAMP)\s+(?:WITH|WITHOUT)\s+TIME\s+ZONE$/i.test(definition)) {
        definition = definition.replace(/\s/, "(" + size + ") ");
      } else definition += "(" + size + ")";
    } else warn("Type size " + JSON.stringify(size) + " was omitted for " + input + ".");
  }
  if (isArray && dialect === "postgresql") definition += array || "[]";
  else if (isArray) warn("Array type " + input + " was exported without array dimensions.");
  if (unsigned && isMysqlDialect(dialect)) definition += " UNSIGNED";
  if (field.sqlZerofill === true && isMysqlDialect(dialect)) definition += " ZEROFILL";
  return definition;
}

function asDefault(value: LegacyJsonValue | undefined, kind: LegacyJsonValue | undefined, context: Emission): string | undefined {
  const { dialect, sameDialect } = context;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value === "boolean") return dialect === "transactsql" ? value ? "1" : "0" : value ? "TRUE" : "FALSE";
  if (typeof value !== "string" || (!value && kind !== "string")) return undefined;
  if (kind === "string") return literal(value, dialect);
  const text = value.trim();
  if (/^(?:TRUE|FALSE)$/i.test(text) && dialect === "transactsql") return /^true$/i.test(text) ? "1" : "0";
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)
    || /^(?:NULL|TRUE|FALSE|CURRENT_(?:TIMESTAMP|DATE|TIME))$/i.test(text)) return text;
  if (!sameDialect && /^(?:NOW|GETDATE)\s*\(\s*\)$/i.test(text)) return "CURRENT_TIMESTAMP";
  if (kind === "expression" || /^(?:[NXBE]?'|[\w.]+\s*\()/.test(text)) return fragment(text, dialect);
  return literal(value, dialect);
}

function prefix(name: LegacyJsonValue | undefined, dialect: SqlDialect): string {
  return typeof name === "string" && name.trim() ? "CONSTRAINT " + quote(name, dialect) + " " : "";
}

function primaryFields(table: DiagramTable): DiagramField[] {
  const rank = (field: DiagramField) => typeof field.sqlPrimaryOrder === "number" ? field.sqlPrimaryOrder : Number.MAX_SAFE_INTEGER;
  return table.fields.filter(({ primary }) => primary).sort((left, right) => rank(left) - rank(right));
}

function renderIdentity(field: DiagramField, table: DiagramTable, context: Emission): string | undefined {
  if (!field.increment) return undefined;
  const { dialect, sameDialect, warn } = context;
  const type = baseDataType(field.type);
  const key = primaryFields(table);
  const valid = /^(?:TINYINT|SMALLINT|MEDIUMINT|INT(?:EGER|[248])?|BIGINT|NUMERIC|DEC(?:IMAL)?|NUMBER)$/.test(type);
  if (dialect === "postgresql" && /^(?:SMALLSERIAL|SERIAL|BIGSERIAL)$/.test(type)) return "";
  if (!valid || field.isArray === true || (dialect === "sqlite" && (type !== "INTEGER" || !field.primary || key.length !== 1
    || table.sqlWithoutRowid === true || field.sqlPrimaryOrderDirection === "DESC"))) {
    warn("Identity on " + table.name + "." + field.name + " is incompatible with " + dialect + " and was omitted.");
    return undefined;
  }
  if (dialect === "sqlite") return "AUTOINCREMENT";
  if (isMysqlDialect(dialect)) {
    const grouped = [key.map(({ name }) => name), ...table.indices.map(({ fields }) => fields), ...(table.uniqueConstraints ?? []).map(({ fields }) => fields)];
    if (!field.unique && !grouped.some(([first]) => first === field.name)) {
      warn("AUTO_INCREMENT on " + table.name + "." + field.name + " requires a leading key column and was omitted.");
      return undefined;
    }
    return "AUTO_INCREMENT";
  }
  const options = sameDialect && isJsonObject(field.sqlIdentity) ? field.sqlIdentity : undefined;
  if (dialect === "transactsql") {
    const seed = options?.seed;
    const step = options?.step;
    return typeof seed === "string" && typeof step === "string" && /^[-+]?\d+$/.test(seed) && /^[-+]?\d+$/.test(step)
      ? "IDENTITY(" + seed + ", " + step + ")" : "IDENTITY(1, 1)";
  }
  const mode = options?.style === "BY DEFAULT" || options?.style === "ALWAYS"
    || options?.style === "BY DEFAULT ON NULL" && dialect === "oraclesql" ? options.style : "BY DEFAULT";
  const parameters = typeof options?.options === "string" ? fragment(options.options, dialect) : undefined;
  return "GENERATED " + mode + " AS IDENTITY" + (parameters ? " (" + parameters + ")" : "");
}

function columnLine(field: DiagramField, table: DiagramTable, primary: readonly DiagramField[], context: Emission): string {
  const { dialect, warn } = context;
  const line = [quote(field.name, dialect)];
  if (!(dialect === "sqlite" && field.sqlNoType === true && field.type === "BLOB" && field.size === undefined)) line.push(renderType(field, context));
  const identity = renderIdentity(field, table, context);
  if (identity && dialect !== "sqlite") line.push(identity);
  if (field.notNull) line.push("NOT NULL");
  if (dialect === "sqlite" && primary.length === 1 && field.id === primary[0].id) {
    const direction = field.sqlPrimaryOrderDirection === "DESC" ? " DESC" : "";
    line.push(prefix(table.sqlPrimaryKeyName, dialect) + "PRIMARY KEY" + direction);
    if (identity) line.push(identity);
  }

  if (field.default !== "" || field.dbmlDefaultType === "string") {
    const value = asDefault(field.default, field.dbmlDefaultType, context);
    if (value !== undefined && identity === undefined) {
      const emitted = isMysqlDialect(dialect) && /^CONVERT\(/i.test(value) ? "(" + value + ")" : value;
      line.push((dialect === "transactsql" ? prefix(field.sqlDefaultName, dialect) : "") + "DEFAULT " + emitted);
    } else warn("Default for " + table.name + "." + field.name + " was omitted.");
  }
  if (field.unique) line.push(prefix(field.sqlUniqueName, dialect) + "UNIQUE");
  if (field.check) {
    const check = fragment(field.check, dialect);
    if (check) line.push(prefix(field.sqlCheckName, dialect) + "CHECK (" + check + ")");
    else warn("Invalid CHECK on " + table.name + "." + field.name + " was omitted.");
  }
  if (field.comment && isMysqlDialect(dialect)) line.push("COMMENT " + enumLiteral(field.comment, dialect));
  return line.join(" ");
}

function columns(names: readonly string[], dialect: SqlDialect): string {
  return "(" + names.map((name) => quote(name, dialect)).join(", ") + ")";
}

function findField(name: string, table: DiagramTable) {
  return table.fields.find((field) => field.name === name);
}

function distinctFieldNames(names: readonly string[], table: DiagramTable): boolean {
  return names.length > 0 && names.every((name) => findField(name, table)) && new Set(names).size === names.length;
}

function ordinaryChecks(table: DiagramTable): LegacyJsonObject[] {
  const checks = table.sqlTableChecks;
  return Array.isArray(checks) ? (checks as readonly LegacyJsonValue[]).filter(isJsonObject) : [];
}

function tableStatement(table: DiagramTable, foreignKeys: readonly string[], inherited: readonly DiagramTable[], context: Emission) {
  const { dialect, warn } = context;
  const primary = primaryFields(table);
  const details = table.fields.map((field) => columnLine(field, table, primary, context));
  if (primary.length && (dialect !== "sqlite" || primary.length > 1)) {
    details.push(prefix(table.sqlPrimaryKeyName, dialect) + "PRIMARY KEY " + columns(primary.map(({ name }) => name), dialect));
  }
  for (const unique of table.uniqueConstraints ?? []) {
    if (distinctFieldNames(unique.fields, table)) details.push(prefix(unique.name, dialect) + "UNIQUE " + columns(unique.fields, dialect));
    else warn("Unique constraint " + (unique.name || "on " + table.name) + " has invalid columns and was omitted.");
  }
  for (const check of ordinaryChecks(table)) {
    const expression = typeof check.expression === "string" ? fragment(check.expression, dialect) : undefined;
    if (expression) details.push(prefix(check.name, dialect) + "CHECK (" + expression + ")");
    else warn("Invalid table CHECK on " + table.name + " was omitted.");
  }
  details.push(...foreignKeys);
  let tail = "";
  if (inherited.length && dialect === "postgresql") tail += " INHERITS (" + inherited.map((parent) => objectName(parent, dialect)).join(", ") + ")";
  if (isMysqlDialect(dialect) && table.comment) tail += " COMMENT = " + enumLiteral(table.comment, dialect);
  if (dialect === "sqlite") {
    const options: string[] = [];
    if (table.sqlWithoutRowid === true && primary.length) options.push("WITHOUT ROWID");
    if (table.sqlStrict === true) options.push("STRICT");
    if (options.length) tail += " " + options.join(", ");
  }
  return "CREATE TABLE " + objectName(table, dialect) + " (\n" + details.map((entry) => "  " + entry).join(",\n") + "\n)" + tail + ";";
}

function indexes(table: DiagramTable, context: Emission, names: Set<string>): string[] {
  const { dialect, sameDialect, warn } = context;
  function assignName(index: DiagramIndex) {
    if (index.name) return index.name;
    if (dialect === "postgresql") return "";
    const base = "idx_" + table.name + "_" + index.fields.join("_");
    let name = base;
    for (let count = 2; names.has(name); count++) name = base + "_" + count;
    names.add(name);
    return name;
  }
  return table.indices.flatMap((index) => {
    if (!distinctFieldNames(index.fields, table)) {
      warn("Index " + (index.name || "on " + table.name) + " has invalid columns and was omitted.");
      return [];
    }
    const name = assignName(index);
    const order = Array.isArray(index.sqlOrder) ? index.sqlOrder as readonly LegacyJsonValue[] : [];
    const list = index.fields.map((field, position) => quote(field, dialect) + (order[position] === "DESC" ? " DESC" : "")).join(", ");
    const type = typeof index.sqlMethod === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(index.sqlMethod) ? index.sqlMethod : undefined;
    const method = sameDialect && type && dialect === "postgresql" ? " USING " + type : "";
    const suffix = sameDialect && type && isMysqlDialect(dialect) && /^(?:BTREE|HASH)$/i.test(type) ? " USING " + type : "";
    return ["CREATE " + (index.unique ? "UNIQUE " : "") + "INDEX " + (name ? quote(name, dialect) + " " : "")
      + "ON " + objectName(table, dialect) + method + " (" + list + ")" + suffix + ";"];
  });
}

function foreignKey(link: DiagramRelationship, tables: ReadonlyMap<DiagramTable["id"], DiagramTable>, context: Emission) {
  const { dialect, warn } = context;
  const reversed = link.cardinality === "one_to_many";
  const owner = tables.get(reversed ? link.endTableId : link.startTableId);
  const target = tables.get(reversed ? link.startTableId : link.endTableId);
  if (!owner || !target || link.cardinality === "many_to_many") {
    warn("Relationship " + link.name + " has no physical foreign key in this export.");
    return null;
  }
  const sourceNames: string[] = [];
  const targetNames: string[] = [];
  for (const pair of link.fields) {
    const from = owner.fields.find(({ id }) => id === (reversed ? pair.endFieldId : pair.startFieldId));
    const to = target.fields.find(({ id }) => id === (reversed ? pair.startFieldId : pair.endFieldId));
    if (!from || !to) {
      warn("Foreign key " + link.name + " references a missing column and was omitted.");
      return null;
    }
    sourceNames.push(from.name);
    targetNames.push(to.name);
  }
  if (!distinctFieldNames(sourceNames, owner) || !distinctFieldNames(targetNames, target)) {
    warn("Foreign key " + link.name + " repeats a column and was omitted.");
    return null;
  }
  const profile = getDialect(dialect);
  const pieces = [prefix(link.sqlAnonymous === true ? "" : link.name, dialect) + "FOREIGN KEY", columns(sourceNames, dialect),
    "REFERENCES", objectName(target, dialect), columns(targetNames, dialect)];
  for (const [kind, action, allowed] of [["DELETE", link.deleteConstraint, profile.actions], ["UPDATE", link.updateConstraint, profile.updateActions]] as const) {
    const parsed = normalizeAction(action);
    if (!parsed || !allowed.includes(parsed)) {
      warn("ON " + kind + " action " + action + " on " + link.name + " was omitted for " + dialect + ".");
    } else if (parsed !== "No action") pieces.push("ON " + kind + " " + parsed.toUpperCase());
  }
  return { owner: owner.id, sql: pieces.join(" ") };
}

function commentStatements(table: DiagramTable, context: Emission) {
  const { dialect, warn } = context;
  if (isMysqlDialect(dialect)) return [];
  const fields = table.fields.filter(({ comment }) => comment);
  if (dialect !== "postgresql" && dialect !== "oraclesql") {
    if (table.comment || fields.length) warn("Comments on " + table.name + " have no declarative representation in " + dialect + ".");
    return [];
  }
  const sql = fields.map((field) => "COMMENT ON COLUMN " + objectName(table, dialect) + "." + quote(field.name, dialect)
    + " IS " + literal(field.comment, dialect) + ";");
  if (table.comment) sql.unshift("COMMENT ON TABLE " + objectName(table, dialect) + " IS " + literal(table.comment, dialect) + ";");
  return sql;
}

function typeStatements(context: Emission): string[] {
  const { document, dialect, warn } = context;
  const { enums, types } = document.content;
  const sql: string[] = [];
  if (dialect === "postgresql") {
    for (const value of enums) {
      if (!value.values.length) warn("Empty enumeration " + value.name + " was omitted.");
      else sql.push("CREATE TYPE " + objectName(value, dialect) + " AS ENUM (" + value.values.map((entry) => literal(entry, dialect)).join(", ") + ");");
    }
  } else if (enums.length) warn("Standalone enumerations were omitted for " + dialect + ".");
  const pending = [...types];
  const exported = new Set<string>();
  while (pending.length) {
    const ready = pending.findIndex((type) => {
      const references = [...type.fields.map((field) => field.type), type.baseType];
      return !pending.some((candidate) => candidate !== type && references.includes(candidate.name));
    });
    const type = pending.splice(ready < 0 ? 0 : ready, 1)[0];
    if (ready < 0) {
      warn("Cyclic type " + type.name + " was omitted.");
      continue;
    }
    if (exported.has(objectName(type, dialect))) continue;
    exported.add(objectName(type, dialect));
    if (type.kind === "domain" || type.type === "domain") {
      if (dialect !== "postgresql" || typeof type.baseType !== "string") {
        warn("Domain " + type.name + " was omitted for " + dialect + ".");
        continue;
      }
      const clauses = ["CREATE DOMAIN " + objectName(type, dialect) + " AS " + renderType({ ...type, type: type.baseType }, context)];
      const value = asDefault(type.default, type.dbmlDefaultType, context);
      if (value !== undefined) clauses.push("DEFAULT " + value);
      if (type.notNull === true) clauses.push("NOT NULL");
      const checks = Array.isArray(type.sqlDomainChecks) ? (type.sqlDomainChecks as readonly LegacyJsonValue[]).filter(isJsonObject) : [];
      const combined = checks.map((check) => checks.length === 1 ? check.expression : "(" + String(check.expression) + ")").join(" AND ");
      const entries = checks.length && combined === type.check ? checks : [{ name: "", expression: type.check ?? "" }];
      for (const entry of entries) {
        if (typeof entry.expression !== "string" || !entry.expression) continue;
        const expression = fragment(entry.expression, dialect);
        if (expression) clauses.push(prefix(entry.name, dialect) + "CHECK (" + expression + ")");
        else warn("Invalid CHECK on domain " + type.name + " was omitted.");
      }
      sql.push(clauses.join(" ") + ";");
    } else if (dialect === "postgresql" || dialect === "oraclesql") {
      const fields = type.fields.flatMap((field) => typeof field.name === "string" && typeof field.type === "string"
        ? [quote(field.name, dialect) + " " + renderType({ ...field, type: field.type }, context)] : []);
      if (!fields.length) warn("Composite type " + type.name + " has no fields and was omitted.");
      else sql.push("CREATE TYPE " + objectName(type, dialect) + " AS " + (dialect === "oraclesql" ? "OBJECT " : "") + "(" + fields.join(", ") + ");");
    } else warn("Composite type " + type.name + " was omitted for " + dialect + ".");
  }
  return sql;
}

function orderedTables(tables: readonly DiagramTable[], context: Emission) {
  const byName = new Map(tables.map((table) => [objectName(table, context.dialect), table]));
  const parents = new Map<DiagramTable["id"], DiagramTable[]>();
  const children = new Map<DiagramTable["id"], DiagramTable[]>();
  const counts = new Map<DiagramTable["id"], number>();
  const order: DiagramTable[] = [];
  for (const table of tables) {
    const found = (table.inherits ?? []).flatMap((name) => {
      const parent = byName.get(objectName({ ...table, name }, context.dialect));
      if (context.dialect === "postgresql" && parent && parent.id !== table.id) return [parent];
      context.warn("Inheritance from " + name + " on " + table.name + " was omitted.");
      return [];
    });
    const refs = [...new Set(found)];
    parents.set(table.id, refs);
    counts.set(table.id, refs.length);
    if (!refs.length) order.push(table);
    for (const parent of refs) {
      const list = children.get(parent.id) ?? [];
      list.push(table);
      children.set(parent.id, list);
    }
  }
  for (let cursor = 0; cursor < order.length; cursor++) {
    for (const child of children.get(order[cursor].id) ?? []) {
      const count = (counts.get(child.id) ?? 1) - 1;
      counts.set(child.id, count);
      if (!count) order.push(child);
    }
  }
  for (const table of tables) {
    if ((counts.get(table.id) ?? 0) > 0) {
      context.warn("Cyclic or unresolved inheritance on " + table.name + " was omitted.");
      parents.set(table.id, []);
      order.push(table);
    }
  }
  return { parents, order };
}

function outputViews(context: Emission, tables: readonly DiagramTable[]) {
  const { document, dialect, warn } = context;
  return document.content.views.flatMap((view) => {
    const { sql, issues } = buildViewQuery(view, tables, dialect);
    if (!sql || issues.length) {
      warn("View " + view.name + " has unsupported or unresolved references and was omitted.");
      return [];
    }
    const materialized = view.materialized === true && getDialect(dialect).hasMaterializedViews;
    if (view.materialized && !materialized) warn("Materialized view " + view.name + " was exported as a regular view.");
    const statement = "CREATE " + (materialized ? "MATERIALIZED " : "") + "VIEW " + objectName(view, dialect) + " AS\n" + sql + ";";
    return [dialect === "transactsql" ? "GO\n" + statement : statement];
  });
}

export function exportSql(document: DiagramDocument, dialect: SqlDialect): SqlExportResult {
  const warnings: string[] = [];
  const converted = planDialectChange(document, dialect);
  const context: Emission = {
    dialect, document: converted.document, sameDialect: document.database === dialect,
    warn(message) { warnings.push(message); },
  };
  for (const change of converted.changes) {
    const table = document.content.tables.find(({ id }) => id === change.tableId);
    const field = table?.fields.find(({ id }) => id === change.fieldId);
    context.warn("Column " + (table?.name ?? "") + "." + (field?.name ?? "") + " changed from " + change.from + " to " + change.to + ".");
  }
  const tables = converted.document.content.tables.filter((table) => {
    if (table.fields.length || dialect === "postgresql") return true;
    context.warn("Empty table " + table.name + " was omitted for " + dialect + ".");
    return false;
  });
  const tableMap = new Map(tables.map((table) => [table.id, table]));
  const links = new Map<DiagramTable["id"], string[]>();
  for (const relation of converted.document.content.relationships) {
    const key = foreignKey(relation, tableMap, context);
    if (!key) continue;
    const existing = links.get(key.owner) ?? [];
    existing.push(key.sql);
    links.set(key.owner, existing);
  }
  const { order, parents } = orderedTables(tables, context);
  const sql = typeStatements(context);
  sql.push(...order.map((table) => tableStatement(table, dialect === "sqlite" ? links.get(table.id) ?? [] : [], parents.get(table.id) ?? [], context)));
  const indexNames = new Set(tables.flatMap(({ indices }) => indices.map(({ name }) => name)));
  for (const table of order) sql.push(...indexes(table, context, indexNames), ...commentStatements(table, context));
  if (dialect !== "sqlite") {
    for (const table of order) {
      for (const key of links.get(table.id) ?? []) sql.push("ALTER TABLE " + objectName(table, dialect) + " ADD " + key + ";");
    }
  }
  sql.push(...outputViews(context, tables));
  return { text: sql.length ? sql.join("\n\n") + "\n" : "", warnings: [...new Set(warnings)] };
}
