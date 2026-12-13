import type { DiagramField, DiagramIndex, DiagramUniqueConstraint, LegacyJsonObject } from "../../library/domain/document";
import { normalizeAction, type ReferentialAction } from "../../editor/domain/dialects";
import { Cursor, keyword, plainIdentifier, splitComma, SqlSyntaxError, sqlText, type Token } from "./tokens";
import { isMysqlDialect, type SqlDialect } from "./types";

export type ObjectName = { readonly name: string; readonly schema?: string; readonly offset: number };
export type Key = DiagramUniqueConstraint & { readonly offset: number };
export type Check = LegacyJsonObject & { readonly name: string; readonly expression: string };
export type ForeignKey = {
  readonly name: string;
  readonly fields: readonly string[];
  readonly target: ObjectName;
  readonly targetFields?: readonly string[];
  readonly update: ReferentialAction;
  readonly remove: ReferentialAction;
  readonly offset: number;
};

export type TableDraft = {
  readonly id: string;
  readonly address: ObjectName;
  readonly fields: Map<string, DiagramField>;
  readonly indices: DiagramIndex[];
  readonly unique: Key[];
  readonly checks: Check[];
  readonly foreignKeys: ForeignKey[];
  readonly parents: ObjectName[];
  primary?: Key;
  comment: string;
  withoutRowid: boolean;
  strict: boolean;
};

export type Warn = (offset: number, message: string) => void;

function foldIdentifier(token: Token, dialect: SqlDialect): string {
  if (token.kind === "identifier") return token.value;
  if (dialect === "postgresql") return token.value.toLowerCase();
  if (dialect === "oraclesql") return token.value.toUpperCase();
  return token.value;
}

export function identifier(cursor: Cursor, dialect: SqlDialect): string {
  const token = cursor.peek();
  if (!token || !plainIdentifier(token) || !token.value.trim() || /[\p{Cc}]/u.test(token.value)) {
    throw new SqlSyntaxError("Expected a SQL identifier.", cursor.offset);
  }
  cursor.take();
  return foldIdentifier(token, dialect);
}

export function nameParts(cursor: Cursor, dialect: SqlDialect): string[] {
  const parts = [identifier(cursor, dialect)];
  while (cursor.accept(".")) {
    if (parts.length >= 3) throw new SqlSyntaxError("Qualification exceeds the supported schema depth.", cursor.offset);
    parts.push(identifier(cursor, dialect));
  }
  return parts;
}

export function objectName(cursor: Cursor, dialect: SqlDialect): ObjectName {
  const offset = cursor.offset;
  const parts = nameParts(cursor, dialect);
  if (parts.length > 2) throw new SqlSyntaxError("Catalog-qualified names are outside the diagram model.", offset);
  return parts.length === 1 ? { name: parts[0], offset } : { schema: parts[0], name: parts[1], offset };
}

export function identifierKey(value: string, dialect: SqlDialect): string {
  return dialect === "postgresql" || dialect === "oraclesql" ? value : value.toLowerCase();
}

export function lookupKey(address: ObjectName, dialect: SqlDialect): string {
  return JSON.stringify([identifierKey(address.schema ?? "", dialect), identifierKey(address.name, dialect)]);
}

export function optionalCreateGuard(cursor: Cursor) {
  if (cursor.accept("IF")) {
    cursor.expect("NOT");
    cursor.expect("EXISTS");
  }
}

function groupItems(cursor: Cursor): Token[][] {
  const at = cursor.offset;
  const parts = splitComma(cursor.group());
  if (!parts.length) throw new SqlSyntaxError("Expected at least one item in the list.", at);
  return parts;
}

export function stringLiteral(cursor: Cursor, dialect: SqlDialect): string {
  const literal = cursor.peek();
  if (!literal || literal.kind !== "string" && (literal.kind !== "identifier" || !isMysqlDialect(dialect) || !literal.text.startsWith('"'))) {
    throw new SqlSyntaxError("Expected a quoted SQL string.", cursor.offset);
  }
  return cursor.take().value;
}

export function literalList(tokens: readonly Token[], dialect: SqlDialect): string[] {
  const values = splitComma(tokens).map((tokens) => {
    const cursor = new Cursor(tokens);
    const literal = stringLiteral(cursor, dialect);
    if (!cursor.complete) throw new SqlSyntaxError("Expected a single string per value.", cursor.offset);
    return literal;
  });
  if (!values.length || new Set(values).size !== values.length) {
    throw new SqlSyntaxError("Expected distinct values in the SQL enumeration.", tokens[0]?.offset ?? 0);
  }
  return values;
}

type TypeSpecification = {
  readonly type: string;
  readonly size?: string;
  readonly values?: readonly string[];
  readonly isArray?: true;
  readonly unsigned?: true;
  readonly sqlZerofill?: true;
  readonly sqlArraySuffix?: string;
  readonly sqlTypeQuoted?: true;
  readonly dbmlTypeSchema?: string;
};

const standardTypes = new Set(("INT INTEGER SMALLINT BIGINT TINYINT MEDIUMINT NUMERIC DECIMAL DEC NUMBER FLOAT DOUBLE REAL PRECISION " +
  "CHAR CHARACTER VARCHAR VARCHAR2 CHARACTER VARYING NCHAR NVARCHAR NVARCHAR2 TEXT NTEXT CLOB NCLOB LONG TIMESTAMP TIMESTAMPTZ " +
  "TIME TIMETZ DATE BOOLEAN BOOL BIT VARBIT BLOB BYTEA RAW BFILE BINARY VARBINARY JSON JSONB XML UUID UNIQUEIDENTIFIER ENUM SET " +
  "SERIAL SMALLSERIAL BIGSERIAL MONEY SMALLMONEY INTERVAL DATETIME DATETIME2 DATETIMEOFFSET SMALLDATETIME YEAR").split(" "));

function typeLabel(tokens: readonly Token[], dialect: SqlDialect): string {
  const first = tokens[0];
  if (first.kind !== "word") return sqlText(tokens);
  const text = sqlText(tokens);
  if (standardTypes.has(first.value.toUpperCase())) return text.toUpperCase();
  return tokens.length === 1 ? foldIdentifier(first, dialect) : text;
}

function splitTypeSuffix(tokens: readonly Token[]) {
  const first = tokens.findIndex((token) => keyword(token, "["));
  if (first < 0) return { core: tokens, suffix: "" };
  const suffix = sqlText(tokens.slice(first)).replace(/\s+/g, "");
  if (!/^(?:\[\d*\])+$/.test(suffix)) throw new SqlSyntaxError("Invalid PostgreSQL array type.", tokens[first].offset);
  return { core: tokens.slice(0, first), suffix };
}

export function readType(tokens: readonly Token[], dialect: SqlDialect, offset: number): TypeSpecification {
  const first = tokens[0];
  if (!first || !plainIdentifier(first)) throw new SqlSyntaxError("Expected a column data type.", offset);
  const unsigned = isMysqlDialect(dialect) && tokens.some((token) => keyword(token, "UNSIGNED"));
  const zerofill = isMysqlDialect(dialect) && tokens.some((token) => keyword(token, "ZEROFILL"));
  const cleaned = unsigned || zerofill ? tokens.filter((token) => !keyword(token, "UNSIGNED") && !keyword(token, "ZEROFILL")) : tokens;
  const { core, suffix } = dialect === "postgresql" ? splitTypeSuffix(cleaned) : { core: cleaned, suffix: "" };
  if (!core.length) throw new SqlSyntaxError("Expected a data type for the array.", offset);
  const atParams = core.findIndex((token) => keyword(token, "("));
  const afterParams = atParams < 0 ? [] : core.slice(atParams);
  const typeName = atParams < 0 ? core : core.slice(0, atParams);
  const params = new Cursor(afterParams);
  const argument = atParams < 0 ? [] : params.group();
  const tail = params.rest();
  const flags = {
    ...(suffix ? { isArray: true as const, sqlArraySuffix: suffix } : {}),
    ...(unsigned || zerofill ? { unsigned: true as const } : {}),
    ...(zerofill ? { sqlZerofill: true as const } : {}),
  };
  if (isMysqlDialect(dialect) && typeName.length === 1 && (keyword(first, "ENUM") || keyword(first, "SET"))) {
    if (tail.length) throw new SqlSyntaxError("Unexpected clause after enumeration values.", tail[0].offset);
    return { type: first.value.toUpperCase(), values: literalList(argument, dialect), ...flags };
  }

  const size = sqlText(argument).toUpperCase().replace(/\s*,\s*/g, ",");
  const validSize = /^(?:\d+(?:,-?\d+)?|MAX)$/i.test(size);
  const hasSimpleQualification = typeName.length === 3 && keyword(typeName[1], ".") && plainIdentifier(typeName[2]);
  const simpleName = typeName.length === 1 || hasSimpleQualification;
  const emittedSeparateSize = atParams >= 0 && validSize && !tail.length;
  const name = typeName.at(-1)!;
  if (simpleName && (atParams < 0 || emittedSeparateSize)) {
    return {
      type: name.kind === "identifier" || hasSimpleQualification ? foldIdentifier(name, dialect) : typeLabel(typeName, dialect),
      ...(name.kind === "identifier" ? { sqlTypeQuoted: true } : {}),
      ...(hasSimpleQualification ? { dbmlTypeSchema: foldIdentifier(first, dialect) } : {}),
      ...(emittedSeparateSize ? { size } : {}),
      ...flags,
    };
  }
  return {
    type: typeLabel(emittedSeparateSize ? typeName : core, dialect),
    ...(emittedSeparateSize ? { size } : {}),
    ...flags,
  };
}

const columnClauses = new Set([
  "NULL", "NOT", "PRIMARY", "UNIQUE", "DEFAULT", "CHECK", "REFERENCES", "CONSTRAINT", "AUTO_INCREMENT", "AUTOINCREMENT",
  "IDENTITY", "GENERATED", "COMMENT", "COLLATE", "ON", "AS", "SPARSE", "MASKED", "VISIBLE", "INVISIBLE",
]);

function atClause(cursor: Cursor): boolean {
  const token = cursor.peek();
  return token?.kind === "word" && columnClauses.has(token.value.toUpperCase());
}

function takeExpression(cursor: Cursor, stop: () => boolean): Token[] {
  const tokens: Token[] = [];
  let depth = 0;
  let cases = 0;
  while (!cursor.complete) {
    if (!depth && !cases && stop() && tokens.length) break;
    const token = cursor.take();
    if (keyword(token, "(")) depth++;
    if (keyword(token, ")")) depth--;
    if (!depth && keyword(token, "CASE")) cases++;
    if (!depth && keyword(token, "END") && cases) cases--;
    tokens.push(token);
  }
  if (!tokens.length) throw new SqlSyntaxError("Expected a SQL expression.", cursor.offset);
  return tokens;
}

export type DefaultSpecification = Pick<DiagramField, "default"> & { readonly dbmlDefaultType?: "string" | "expression" };

export function readDefault(cursor: Cursor): DefaultSpecification {
  const tokens = takeExpression(cursor, () => atClause(cursor));
  const text = sqlText(tokens);
  if (tokens.length === 1 && tokens[0].kind === "string" && /^(?:N)?'/i.test(tokens[0].text)) {
    return { default: tokens[0].value, dbmlDefaultType: "string" };
  }
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    const numeric = Number(text);
    if (Number.isFinite(numeric) && String(numeric) === text) return { default: numeric };
  }
  if (/^(?:true|false)$/i.test(text)) return { default: /^true$/i.test(text) };
  return { default: text, dbmlDefaultType: "expression" };
}

export function readCheck(cursor: Cursor): string {
  const offset = cursor.offset;
  const expression = sqlText(cursor.group());
  if (!expression) throw new SqlSyntaxError("Expected a CHECK expression.", offset);
  return expression;
}

function readFieldList(tokens: readonly Token[], dialect: SqlDialect, ordinal = false): { fields: string[]; ascending: string[] } {
  const fields: string[] = [];
  const ascending: string[] = [];
  for (const item of splitComma(tokens)) {
    const cursor = new Cursor(item);
    fields.push(identifier(cursor, dialect));
    ascending.push(ordinal && cursor.accept("DESC") ? "DESC" : "ASC");
    if (ordinal && ascending.at(-1) !== "DESC") cursor.accept("ASC");
    if (!cursor.complete) throw new SqlSyntaxError("Only column names can be represented in this index or key.", cursor.offset);
  }
  if (!fields.length) throw new SqlSyntaxError("Expected columns in the index or key.", tokens[0]?.offset ?? 0);
  return { fields, ascending };
}

export function keyFields(cursor: Cursor, dialect: SqlDialect): string[] {
  const offset = cursor.offset;
  const tokens = cursor.group();
  if (!tokens.length) throw new SqlSyntaxError("Expected one or more key columns.", offset);
  return readFieldList(tokens, dialect).fields;
}

export function indexFields(tokens: readonly Token[], dialect: SqlDialect) {
  return readFieldList(tokens, dialect, true);
}

function action(cursor: Cursor): ReferentialAction {
  const token = cursor.take();
  if (keyword(token, "CASCADE") || keyword(token, "RESTRICT")) return normalizeAction(token.value)!;
  if (keyword(token, "NO")) {
    cursor.expect("ACTION");
    return "No action";
  }
  if (keyword(token, "SET")) {
    if (cursor.accept("NULL")) return "Set null";
    if (cursor.accept("DEFAULT")) return "Set default";
  }
  throw new SqlSyntaxError("Unrecognized foreign key action.", token.offset);
}

function readReference(cursor: Cursor, dialect: SqlDialect, name: string, fields: readonly string[], offset: number, warn: Warn): ForeignKey {
  const target = objectName(cursor, dialect);
  const targetFields = cursor.is("(") ? keyFields(cursor, dialect) : undefined;
  let update: ReferentialAction = "No action";
  let remove: ReferentialAction = "No action";
  const seen = new Set<string>();
  while (!cursor.complete && (cursor.is("ON") || cursor.is("MATCH") || cursor.is("DEFERRABLE") || cursor.is("INITIALLY"))) {
    const at = cursor.offset;
    if (cursor.accept("ON")) {
      const operation = cursor.take();
      if (!keyword(operation, "DELETE") && !keyword(operation, "UPDATE")) throw new SqlSyntaxError("Expected ON DELETE or ON UPDATE.", at);
      const key = operation.value.toUpperCase();
      if (seen.has(key)) throw new SqlSyntaxError("Expected a distinct ON DELETE or ON UPDATE action.", at);
      if (dialect === "oraclesql" && key === "UPDATE") throw new SqlSyntaxError("Oracle foreign keys do not support ON UPDATE.", at);
      if (dialect === "oraclesql" && cursor.is("NO")) throw new SqlSyntaxError("Oracle uses implicit NO ACTION on foreign keys.", cursor.offset);
      seen.add(key);
      if (key === "DELETE") remove = action(cursor);
      else update = action(cursor);
    } else {
      const modifier = cursor.take().value;
      if (modifier.toUpperCase() !== "DEFERRABLE") cursor.take();
      warn(at, "Foreign key modifier " + modifier + " has no diagram equivalent.");
    }
  }
  return { target, targetFields, fields, name, update, remove, offset };
}

function readIdentity(cursor: Cursor, dialect: SqlDialect): LegacyJsonObject {
  if (dialect === "transactsql") {
    if (!cursor.is("(")) return { kind: "tsql" };
    const options = groupItems(cursor).map(sqlText);
    if (options.length !== 2 || !options.every((value) => /^[-+]?\d+$/.test(value)) || /^[-+]?0+$/.test(options[1])) {
      throw new SqlSyntaxError("IDENTITY requires an integer seed and a nonzero integer step.", cursor.offset);
    }
    return { kind: "tsql", seed: options[0], step: options[1] };
  }
  let style = "ALWAYS";
  if (!cursor.accept("ALWAYS")) {
    cursor.expect("BY");
    cursor.expect("DEFAULT");
    style = "BY DEFAULT";
    if (cursor.accept("ON")) {
      cursor.expect("NULL");
      if (dialect !== "oraclesql") throw new SqlSyntaxError("BY DEFAULT ON NULL identity requires Oracle.", cursor.offset);
      style += " ON NULL";
    }
  }
  cursor.expect("AS");
  cursor.expect("IDENTITY");
  return { kind: "generated", style, options: cursor.is("(") ? sqlText(cursor.group()) : "" };
}

function isTableConstraint(cursor: Cursor) {
  return ["PRIMARY", "UNIQUE", "FOREIGN", "CHECK", "KEY", "INDEX", "LIKE"].some((label) => cursor.is(label));
}

function optionalCluster(cursor: Cursor, dialect: SqlDialect, warn: Warn) {
  if (dialect === "transactsql" && (cursor.is("CLUSTERED") || cursor.is("NONCLUSTERED"))) {
    const modifier = cursor.take();
    warn(modifier.offset, "Index clustering has no diagram equivalent.");
  }
}

function setPrimary(table: TableDraft, key: Key) {
  if (table.primary) throw new SqlSyntaxError("The table has more than one primary key.", key.offset);
  table.primary = key;
}

function tableConstraint(cursor: Cursor, draft: TableDraft, dialect: SqlDialect, name: string, offset: number, warn: Warn) {
  if (cursor.accept("PRIMARY")) {
    cursor.expect("KEY");
    optionalCluster(cursor, dialect, warn);
    setPrimary(draft, { name, offset, fields: keyFields(cursor, dialect) });
  } else if (cursor.accept("UNIQUE")) {
    const isIndex = isMysqlDialect(dialect) && (cursor.accept("INDEX") || cursor.accept("KEY"));
    const uniqueName = !cursor.is("(") && isMysqlDialect(dialect) ? identifier(cursor, dialect) : name;
    optionalCluster(cursor, dialect, warn);
    const fields = keyFields(cursor, dialect);
    if (isIndex) draft.indices.push({ name: uniqueName, fields, unique: true });
    else draft.unique.push({ name: uniqueName, fields, offset });
  } else if (cursor.accept("FOREIGN")) {
    cursor.expect("KEY");
    const keyName = !cursor.is("(") && isMysqlDialect(dialect) ? identifier(cursor, dialect) : name;
    const fields = keyFields(cursor, dialect);
    cursor.expect("REFERENCES");
    draft.foreignKeys.push(readReference(cursor, dialect, keyName, fields, offset, warn));
  } else if (cursor.accept("CHECK")) {
    draft.checks.push({ name, expression: readCheck(cursor) });
  } else if (isMysqlDialect(dialect) && (cursor.accept("KEY") || cursor.accept("INDEX"))) {
    const label = cursor.is("(") ? name : identifier(cursor, dialect);
    draft.indices.push({ name: label, fields: keyFields(cursor, dialect), unique: false });
  } else {
    warn(offset, "The table item " + sqlText(cursor.rest()) + " has no diagram equivalent.");
    return;
  }
  if (!cursor.complete) warn(cursor.offset, "Table constraint options were omitted from the diagram.");
}

type ColumnFlags = Partial<Pick<DiagramField, "default" | "check" | "primary" | "unique" | "notNull" | "increment" | "comment">> & {
  readonly dbmlDefaultType?: "string" | "expression";
  readonly sqlIdentity?: LegacyJsonObject;
  readonly sqlPrimaryOrderDirection?: string;
  readonly sqlUniqueName?: string;
  readonly sqlDefaultName?: string;
  readonly sqlCheckName?: string;
};

function isGeneratedIdentity(cursor: Cursor, dialect: SqlDialect) {
  return (dialect === "postgresql" || dialect === "oraclesql")
    && cursor.rest().some((token) => keyword(token, "IDENTITY"));
}

function column(cursor: Cursor, draft: TableDraft, dialect: SqlDialect, offset: number, warn: Warn) {
  const name = identifier(cursor, dialect);
  const typeOffset = cursor.offset;
  const tokens: Token[] = [];
  let depth = 0;
  while (!cursor.complete && (depth || !atClause(cursor))) {
    const token = cursor.take();
    if (keyword(token, "(")) depth++;
    if (keyword(token, ")")) depth--;
    tokens.push(token);
  }
  const noType = dialect === "sqlite" && tokens.length === 0;
  const type = noType ? { type: "BLOB", sqlNoType: true } : readType(tokens, dialect, typeOffset);
  const id = "sql:field:" + (draft.fields.size + 1);
  let flags: ColumnFlags = {};
  let constraintName = "";
  while (!cursor.complete) {
    const at = cursor.offset;
    if (cursor.accept("CONSTRAINT")) {
      constraintName = identifier(cursor, dialect);
      if (cursor.complete) throw new SqlSyntaxError("Expected a named column constraint.", cursor.offset);
      continue;
    }
    if (cursor.accept("NOT")) {
      if (cursor.accept("NULL")) flags = { ...flags, notNull: true };
      else {
        warn(at, "Column modifier NOT " + sqlText(cursor.rest()) + " has no diagram equivalent.");
        break;
      }
    } else if (cursor.accept("NULL")) flags = { ...flags, notNull: false };
    else if (cursor.accept("PRIMARY")) {
      cursor.expect("KEY");
      optionalCluster(cursor, dialect, warn);
      if (dialect === "sqlite" && (cursor.is("ASC") || cursor.is("DESC"))) {
        const order = cursor.take();
        flags = { ...flags, sqlPrimaryOrderDirection: order.value.toUpperCase() };
      }
      setPrimary(draft, { name: constraintName, fields: [name], offset: at });
    } else if (cursor.accept("UNIQUE")) {
      flags = { ...flags, unique: true, ...(constraintName ? { sqlUniqueName: constraintName } : {}) };
    } else if (cursor.accept("DEFAULT")) {
      if (cursor.complete || atClause(cursor) && !cursor.is("NULL")) throw new SqlSyntaxError("Expected a DEFAULT expression.", cursor.offset);
      flags = { ...flags, ...readDefault(cursor), ...(constraintName ? { sqlDefaultName: constraintName } : {}) };
    } else if (cursor.accept("CHECK")) {
      const check = readCheck(cursor);
      if (flags.check) {
        flags = { ...flags, check: "(" + flags.check + ") AND (" + check + ")", sqlCheckName: "" };
        if (constraintName) warn(at, "Multiple named column checks were combined into one check.");
      } else flags = { ...flags, check, ...(constraintName ? { sqlCheckName: constraintName } : {}) };
    } else if (cursor.accept("REFERENCES")) {
      draft.foreignKeys.push(readReference(cursor, dialect, constraintName, [name], at, warn));
    } else if (cursor.accept("COMMENT")) {
      flags = { ...flags, comment: stringLiteral(cursor, dialect) };
    } else if (cursor.accept("IDENTITY")) {
      if (dialect !== "transactsql") throw new SqlSyntaxError("IDENTITY without GENERATED requires SQL Server.", at);
      flags = { ...flags, increment: true, sqlIdentity: readIdentity(cursor, dialect) };
    } else if (cursor.accept("GENERATED") && isGeneratedIdentity(cursor, dialect)) {
      flags = { ...flags, increment: true, sqlIdentity: readIdentity(cursor, dialect) };
    } else if (cursor.is("AUTO_INCREMENT") || cursor.is("AUTOINCREMENT")) {
      const increment = cursor.take();
      if (!(keyword(increment, "AUTOINCREMENT") && dialect === "sqlite" || keyword(increment, "AUTO_INCREMENT") && isMysqlDialect(dialect))) {
        throw new SqlSyntaxError("This increment syntax is unavailable in the selected database.", at);
      }
      flags = { ...flags, increment: true };
    } else {
      warn(at, "Unsupported column options on " + name + " were omitted.");
      break;
    }
    constraintName = "";
  }
  const key = identifierKey(name, dialect);
  if (draft.fields.has(key)) throw new SqlSyntaxError("Duplicate column " + name + ".", offset);
  const serial = dialect === "postgresql" && /^(?:SMALLSERIAL|SERIAL|BIGSERIAL)$/i.test(type.type);
  const field: DiagramField = {
    id, name, default: "", check: "", primary: false, unique: false, notNull: false, increment: serial, comment: "",
    ...type, ...flags,
  };
  draft.fields.set(key, field);
}

export function tableItem(tokens: readonly Token[], draft: TableDraft, dialect: SqlDialect, warn: Warn) {
  const cursor = new Cursor(tokens);
  const offset = cursor.offset;
  const name = cursor.accept("CONSTRAINT") ? identifier(cursor, dialect) : "";
  if (isTableConstraint(cursor)) tableConstraint(cursor, draft, dialect, name, offset, warn);
  else if (name) throw new SqlSyntaxError("Expected a table constraint after its name.", cursor.offset);
  else column(cursor, draft, dialect, offset, warn);
}
