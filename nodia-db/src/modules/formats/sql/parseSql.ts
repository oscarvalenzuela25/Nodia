import { fieldsAreCompatible, getDialect } from "../../editor/domain/dialects";
import type {
  DiagramContent, DiagramEnum, DiagramField, DiagramIndex, DiagramRelationship, DiagramTable, DiagramType, LegacyJsonObject, RelationshipFields,
} from "../../library/domain/document";
import {
  identifier, identifierKey, indexFields, literalList, lookupKey, nameParts, objectName, optionalCreateGuard, readCheck,
  readDefault, readType, stringLiteral, tableItem, type ForeignKey, type ObjectName, type TableDraft, type Warn,
} from "./schemaSyntax";
import { Cursor, keyword, lexSql, sourcePosition, splitComma, splitStatements, SqlSyntaxError, type Token } from "./tokens";
import { isMysqlDialect, sqlInputByteLimit, type SqlDialect, type SqlImportResult } from "./types";

type Deferred =
  | { kind: "alter"; target: ObjectName; actions: readonly Token[] }
  | { kind: "index"; target: ObjectName; index: DiagramIndex }
  | { kind: "comment"; target: ObjectName; value: string; field?: string };

type ParserContext = {
  readonly dialect: SqlDialect;
  readonly tables: Map<string, TableDraft>;
  readonly types: Map<string, DiagramType>;
  readonly enums: Map<string, DiagramEnum>;
  readonly deferred: Deferred[];
  readonly warn: Warn;
};

const typeProperties = (address: ObjectName): LegacyJsonObject => address.schema ? { schemaName: address.schema } : {};

function createTable(cursor: Cursor, context: ParserContext) {
  const { dialect, tables, warn } = context;
  optionalCreateGuard(cursor);
  const address = objectName(cursor, dialect);
  const key = lookupKey(address, dialect);
  if (tables.has(key)) throw new SqlSyntaxError("Duplicate table " + address.name + ".", address.offset);
  if (cursor.is("AS") || cursor.is("LIKE") || cursor.is("OF") || cursor.is("PARTITION")) {
    warn(cursor.offset, "The derived table " + address.name + " needs metadata that is absent from this SQL input.");
    return;
  }
  const draft: TableDraft = {
    id: "sql:table:" + (tables.size + 1), address, fields: new Map(), indices: [], unique: [], checks: [],
    foreignKeys: [], parents: [], comment: "", withoutRowid: false, strict: false,
  };
  for (const item of splitComma(cursor.group())) tableItem(item, draft, dialect, warn);
  if (dialect === "postgresql" && cursor.accept("INHERITS")) {
    for (const item of splitComma(cursor.group())) {
      const names = new Cursor(item);
      draft.parents.push(objectName(names, dialect));
      if (!names.complete) throw new SqlSyntaxError("Expected one parent table name.", names.offset);
    }
  }
  if (isMysqlDialect(dialect)) {
    const ignoredOptions = cursor.offset;
    let omitted = false;
    while (!cursor.complete) {
      if (cursor.accept("COMMENT")) {
        cursor.accept("=");
        draft.comment = stringLiteral(cursor, dialect);
      } else {
        omitted = true;
        if (cursor.is("(")) cursor.group();
        else cursor.take();
      }
    }
    if (omitted) warn(ignoredOptions, "Storage options on " + address.name + " were omitted from the diagram.");
  }
  if (dialect === "sqlite") {
    while (!cursor.complete) {
      if (cursor.accept("WITHOUT")) {
        cursor.expect("ROWID");
        draft.withoutRowid = true;
      } else if (cursor.accept("STRICT")) draft.strict = true;
      else break;
      if (!cursor.accept(",")) break;
    }
  }
  if (!cursor.complete) warn(cursor.offset, "Table options on " + address.name + " were omitted from the diagram.");
  tables.set(key, draft);
}

function createIndex(cursor: Cursor, context: ParserContext, unique: boolean, offset: number) {
  const { dialect, warn, deferred } = context;
  cursor.accept("CONCURRENTLY");
  optionalCreateGuard(cursor);
  const name = cursor.is("ON") && dialect === "postgresql" ? "" : objectName(cursor, dialect).name;
  cursor.expect("ON");
  cursor.accept("ONLY");
  const target = objectName(cursor, dialect);
  const method = cursor.accept("USING") ? identifier(cursor, dialect) : undefined;
  const columns = cursor.group();
  const methodAfter = isMysqlDialect(dialect) && cursor.accept("USING") ? identifier(cursor, dialect) : method;
  if (!cursor.complete) {
    warn(offset, "Index " + (name || "on " + target.name) + " has a filter, included columns or storage options and was omitted.");
    return;
  }
  try {
    const { fields, ascending } = indexFields(columns, dialect);
    const index: DiagramIndex = {
      name, fields, unique,
      ...(ascending.includes("DESC") ? { sqlOrder: ascending } : {}),
      ...(methodAfter ? { sqlMethod: methodAfter } : {}),
    };
    deferred.push({ kind: "index", target, index });
  } catch (error) {
    if (!(error instanceof SqlSyntaxError) || columns.length === 0) throw error;
    warn(error.offset, "Index " + (name || "on " + target.name) + " uses more than plain columns and was omitted.");
  }
}

function readBaseType(cursor: Cursor, dialect: SqlDialect) {
  const tokens: Token[] = [];
  let depth = 0;
  const stop = ["DEFAULT", "CHECK", "CONSTRAINT", "NOT", "NULL", "COLLATE"];
  const offset = cursor.offset;
  while (!cursor.complete && (depth || !stop.some((word) => cursor.is(word)))) {
    const token = cursor.take();
    if (keyword(token, "(")) depth++;
    if (keyword(token, ")")) depth--;
    tokens.push(token);
  }
  return readType(tokens, dialect, offset);
}

function createDomain(cursor: Cursor, context: ParserContext) {
  const { dialect, types, enums, warn } = context;
  const name = objectName(cursor, dialect);
  const key = lookupKey(name, dialect);
  if (types.has(key) || enums.has(key)) throw new SqlSyntaxError("Duplicate type " + name.name + ".", name.offset);
  cursor.accept("AS");
  const base = readBaseType(cursor, dialect);
  let value: DiagramType = {
    name: name.name, ...typeProperties(name), kind: "domain", type: "domain", fields: [], baseType: base.type,
    ...(base.size === undefined ? {} : { size: base.size }),
    ...(base.isArray ? { isArray: true, sqlArraySuffix: base.sqlArraySuffix ?? "[]" } : {}),
    ...(base.dbmlTypeSchema ? { dbmlTypeSchema: base.dbmlTypeSchema } : {}),
    ...(base.sqlTypeQuoted ? { sqlTypeQuoted: true } : {}),
  };
  const checks: { name: string; expression: string }[] = [];
  while (!cursor.complete) {
    const constraint = cursor.accept("CONSTRAINT") ? identifier(cursor, dialect) : "";
    if (cursor.accept("CHECK")) checks.push({ name: constraint, expression: readCheck(cursor) });
    else if (cursor.accept("NOT")) {
      cursor.expect("NULL");
      value = { ...value, notNull: true };
    } else if (cursor.accept("NULL")) value = { ...value, notNull: false };
    else if (cursor.accept("DEFAULT")) value = { ...value, ...readDefault(cursor) };
    else {
      warn(cursor.offset, "Options on domain " + name.name + " were omitted.");
      break;
    }
  }
  if (checks.length) {
    value = { ...value, check: checks.map(({ expression }) => checks.length === 1 ? expression : "(" + expression + ")").join(" AND "),
      sqlDomainChecks: checks };
  }
  types.set(key, value);
}

function createType(cursor: Cursor, context: ParserContext, offset: number) {
  const { dialect, enums, types, warn } = context;
  const name = objectName(cursor, dialect);
  const key = lookupKey(name, dialect);
  if (types.has(key) || enums.has(key)) throw new SqlSyntaxError("Duplicate type " + name.name + ".", name.offset);
  if (dialect !== "postgresql" && dialect !== "oraclesql") {
    warn(offset, "This type declaration has no diagram equivalent for the selected dialect.");
    return;
  }
  cursor.expect("AS");
  if (dialect === "postgresql" && cursor.accept("ENUM")) {
    enums.set(key, { name: name.name, ...typeProperties(name), values: literalList(cursor.group(), dialect) });
  } else if (dialect === "postgresql" && cursor.is("(") || dialect === "oraclesql" && cursor.accept("OBJECT")) {
    const names = new Set<string>();
    const fields = splitComma(cursor.group()).map((tokens) => {
      const field = new Cursor(tokens);
      const fieldName = identifier(field, dialect);
      const fieldKey = identifierKey(fieldName, dialect);
      if (names.has(fieldKey)) throw new SqlSyntaxError("Duplicate type field " + fieldName + ".", tokens[0].offset);
      names.add(fieldKey);
      return { name: fieldName, ...readType(field.rest(), dialect, field.offset) };
    });
    if (!fields.length) throw new SqlSyntaxError("Expected fields in the type declaration.", cursor.offset);
    types.set(key, { name: name.name, ...typeProperties(name), kind: "composite", type: "composite", fields });
  } else {
    warn(offset, "Type " + name.name + " is not an enumeration or a composite type.");
    return;
  }
  if (!cursor.complete) warn(cursor.offset, "Additional options on type " + name.name + " were omitted.");
}

function readComment(cursor: Cursor, context: ParserContext, offset: number) {
  const { dialect, deferred, warn } = context;
  cursor.expect("ON");
  const onColumn = cursor.accept("COLUMN");
  if (!onColumn && !cursor.accept("TABLE")) {
    warn(offset, "This COMMENT statement has no diagram equivalent.");
    return;
  }
  const parts = nameParts(cursor, dialect);
  if (onColumn && parts.length < 2 || !onColumn && parts.length > 2) {
    throw new SqlSyntaxError("Invalid table or column name in COMMENT.", offset);
  }
  const field = onColumn ? parts.pop() : undefined;
  const name = parts.pop()!;
  const schema = parts[0];
  cursor.expect("IS");
  const value = cursor.accept("NULL") ? "" : stringLiteral(cursor, dialect);
  if (!cursor.complete) throw new SqlSyntaxError("Unexpected input after the SQL comment value.", cursor.offset);
  deferred.push({ kind: "comment", target: { offset, name, ...(schema ? { schema } : {}) }, field, value });
}

const knownOmittedObjects = new Set([
  "SCHEMA", "DATABASE", "SEQUENCE", "EXTENSION", "PACKAGE", "TRIGGER", "FUNCTION", "PROCEDURE", "ROLE", "USER",
  "SYNONYM", "TABLESPACE", "POLICY", "SERVER", "COLLATION", "EVENT", "RULE", "OPERATOR", "AGGREGATE", "FULLTEXT",
  "SPATIAL", "CLUSTERED", "NONCLUSTERED",
]);
const skipped = new Set(["INSERT", "UPDATE", "DELETE", "MERGE", "DROP", "SET", "USE", "PRAGMA", "GRANT", "REVOKE",
  "BEGIN", "COMMIT", "ROLLBACK", "SELECT", "TRUNCATE", "LOCK", "UNLOCK", "COPY", "EXEC", "EXECUTE", "DO", "ANALYZE", "VACUUM"]);

function readCreate(cursor: Cursor, context: ParserContext, offset: number) {
  if (cursor.accept("OR")) cursor.expect("REPLACE");
  if (cursor.is("TEMP") || cursor.is("TEMPORARY") || cursor.is("UNLOGGED")) {
    context.warn(cursor.offset, "Table lifetime and logging settings have no diagram equivalent.");
    cursor.take();
  }
  const unique = cursor.accept("UNIQUE");
  const materialized = !unique && cursor.accept("MATERIALIZED");
  if (cursor.accept("INDEX")) createIndex(cursor, context, unique, offset);
  else if (!unique && !materialized && cursor.accept("TABLE")) createTable(cursor, context);
  else if (!unique && !materialized && cursor.accept("TYPE")) createType(cursor, context, offset);
  else if (!unique && !materialized && cursor.accept("DOMAIN") && context.dialect === "postgresql") createDomain(cursor, context);
  else if (!unique && cursor.accept("VIEW")) {
    const name = objectName(cursor, context.dialect);
    context.warn(offset, "View " + name.name + " was omitted. SQL view queries must be added in the view editor.");
  } else if (cursor.peek()?.kind === "word" && knownOmittedObjects.has(cursor.peek()!.value.toUpperCase())) {
    context.warn(offset, "CREATE " + cursor.take().value.toUpperCase() + " was omitted from the diagram.");
  } else {
    throw new SqlSyntaxError("Expected a supported SQL object after CREATE.", cursor.offset);
  }
}

function readStatement(tokens: readonly Token[], context: ParserContext) {
  const cursor = new Cursor(tokens);
  const offset = cursor.offset;
  if (cursor.accept("CREATE")) readCreate(cursor, context, offset);
  else if (cursor.accept("COMMENT")) readComment(cursor, context, offset);
  else if (cursor.accept("ALTER")) {
    if (cursor.accept("TABLE")) {
      cursor.accept("ONLY");
      const target = objectName(cursor, context.dialect);
      if (cursor.is("ADD")) context.deferred.push({ kind: "alter", target, actions: cursor.rest() });
      else context.warn(offset, "Only ALTER TABLE ADD can change the diagram.");
    } else context.warn(offset, "This ALTER statement has no diagram equivalent.");
  } else {
    const command = cursor.peek();
    if (!command || command.kind !== "word" || !skipped.has(command.value.toUpperCase())) {
      throw new SqlSyntaxError("Expected a SQL DDL statement.", offset);
    }
    context.warn(offset, command.value.toUpperCase() + " was ignored during schema import.");
  }
}

function tableResolver(context: ParserContext) {
  const { dialect, tables } = context;
  const byName = new Map<string, TableDraft[]>();
  for (const table of tables.values()) {
    const key = identifierKey(table.address.name, dialect);
    const matches = byName.get(key) ?? [];
    matches.push(table);
    byName.set(key, matches);
  }
  return (address: ObjectName, schema?: string) => {
    if (address.schema !== undefined) return tables.get(lookupKey(address, dialect));
    const scoped = schema === undefined ? undefined : tables.get(lookupKey({ ...address, schema }, dialect));
    const match = tables.get(lookupKey(address, dialect));
    const candidates = byName.get(identifierKey(address.name, dialect));
    return scoped ?? match ?? (candidates?.length === 1 ? candidates[0] : undefined);
  };
}

function applyDeferred(context: ParserContext, tableFor: ReturnType<typeof tableResolver>) {
  const { dialect, warn } = context;
  for (const operation of context.deferred) {
    const table = tableFor(operation.target);
    if (!table) {
      warn(operation.target.offset, "Table " + operation.target.name + " is absent or ambiguous. Its additional DDL was omitted.");
      continue;
    }
    switch (operation.kind) {
      case "index": table.indices.push(operation.index); break;
      case "comment": {
        if (operation.field === undefined) table.comment = operation.value;
        else {
          const key = identifierKey(operation.field, dialect);
          const field = table.fields.get(key);
          if (!field) warn(operation.target.offset, "Comment column " + operation.field + " is absent.");
          else table.fields.set(key, { ...field, comment: operation.value });
        }
        break;
      }
      case "alter":
        for (const item of splitComma(operation.actions)) {
          const action = new Cursor(item);
          if (!action.accept("ADD")) {
            warn(action.offset, "Additional ALTER TABLE action was omitted.");
            continue;
          }
          action.accept("COLUMN");
          if (action.complete) throw new SqlSyntaxError("Expected a column or constraint after ALTER TABLE ADD.", action.offset);
          if (dialect === "sqlite" && ["CONSTRAINT", "CHECK", "PRIMARY", "UNIQUE", "FOREIGN", "("].some((term) => action.is(term))) {
            throw new SqlSyntaxError("SQLite ALTER TABLE ADD accepts a single column and cannot add a table constraint.", action.offset);
          }
          if (action.is("(")) {
            const additions = splitComma(action.group());
            if (!additions.length) throw new SqlSyntaxError("Expected a column or constraint inside ALTER TABLE ADD.", action.offset);
            for (const addition of additions) tableItem(addition, table, dialect, warn);
            if (!action.complete) warn(action.offset, "Additional ALTER TABLE options were omitted.");
          } else tableItem(action.rest(), table, dialect, warn);
        }
        break;
    }
  }
}

function verifyFields(table: TableDraft, names: readonly string[], dialect: SqlDialect, offset: number): DiagramField[] {
  const seen = new Set<string>();
  return names.map((name) => {
    const key = identifierKey(name, dialect);
    const field = table.fields.get(key);
    if (!field) throw new SqlSyntaxError("Column " + name + " does not exist in table " + table.address.name + ".", offset);
    if (seen.has(key)) throw new SqlSyntaxError("Repeated column " + name + " in a key or index.", offset);
    seen.add(key);
    return field;
  });
}

function verifyIdentity(table: TableDraft, primary: readonly DiagramField[], dialect: SqlDialect) {
  const columns = [...table.fields.values()];
  const identities = columns.filter(({ increment }) => increment);
  if (identities.length > 1 && dialect !== "postgresql") {
    throw new SqlSyntaxError("This dialect allows only one identity column per table.", table.address.offset);
  }
  for (const field of identities) {
    if (dialect === "sqlite" && (table.withoutRowid || primary.length !== 1 || primary[0]?.id !== field.id
      || field.type.toUpperCase() !== "INTEGER" || field.sqlPrimaryOrderDirection === "DESC")) {
      throw new SqlSyntaxError("SQLite AUTOINCREMENT requires an ascending INTEGER PRIMARY KEY on a rowid table.", table.address.offset);
    }
    if (dialect === "transactsql" && field.default !== "") {
      throw new SqlSyntaxError("SQL Server identity columns cannot have a default.", table.address.offset);
    }
  }
}

function finishTables(context: ParserContext, tableFor: ReturnType<typeof tableResolver>) {
  const { dialect, tables, warn } = context;
  const primaryFields = new Map<string, DiagramField[]>();
  const result: DiagramTable[] = [];
  let rowTop = 48;
  let rowHeight = 0;
  for (const [index, table] of Array.from(tables.values()).entries()) {
    if (dialect !== "postgresql" && !table.fields.size) throw new SqlSyntaxError("A table must contain at least one column.", table.address.offset);
    if (table.withoutRowid && !table.primary) throw new SqlSyntaxError("SQLite WITHOUT ROWID requires a primary key.", table.address.offset);
    if (table.strict && [...table.fields.values()].some((field) => field.sqlNoType === true
      || !/^(?:INT|INTEGER|REAL|TEXT|BLOB|ANY)$/i.test(field.type) || field.size !== undefined)) {
      throw new SqlSyntaxError("SQLite STRICT requires one of INT, INTEGER, REAL, TEXT, BLOB or ANY for each column.", table.address.offset);
    }
    const primary = table.primary ? verifyFields(table, table.primary.fields, dialect, table.primary.offset) : [];
    primaryFields.set(table.id, primary);
    verifyIdentity(table, primary, dialect);
    const rank = new Map(primary.map((field, position) => [field.id, position]));
    const fields = [...table.fields.values()].map((field) => {
      const position = rank.get(field.id);
      return position === undefined ? field : { ...field, primary: true, sqlPrimaryOrder: position };
    });
    const indices = table.indices.map((entry) => ({
      ...entry, fields: verifyFields(table, entry.fields, dialect, table.address.offset).map(({ name }) => name),
    }));
    const uniqueConstraints = table.unique.map((entry) => ({
      name: entry.name, fields: verifyFields(table, entry.fields, dialect, entry.offset).map(({ name }) => name),
    }));
    const inherits = table.parents.flatMap((parent) => {
      const target = tableFor(parent, table.address.schema);
      if (!target || target.address.schema !== table.address.schema || target.id === table.id) {
        warn(parent.offset, "Inheritance from " + parent.name + " requires another table in the same diagram schema.");
        return [];
      }
      return [target.address.name];
    });
    result.push({
      id: table.id, name: table.address.name, ...typeProperties(table.address), x: 48 + 288 * (index % 4), y: rowTop,
      color: "", comment: table.comment, fields, indices, uniqueConstraints, inherits,
      ...(table.primary?.name ? { sqlPrimaryKeyName: table.primary.name } : {}),
      ...(table.checks.length ? { sqlTableChecks: table.checks } : {}),
      ...(table.withoutRowid ? { sqlWithoutRowid: true } : {}),
      ...(table.strict ? { sqlStrict: true } : {}),
    });
    rowHeight = Math.max(rowHeight, 48 + 38 * fields.length);
    if (index % 4 === 3) {
      rowTop += rowHeight + 56;
      rowHeight = 0;
    }
  }
  return { result, primaryFields };
}

function sameColumns(fields: readonly string[], sample: ReadonlySet<string>, dialect: SqlDialect): boolean {
  return fields.length === sample.size && fields.every((name) => sample.has(identifierKey(name, dialect)));
}

function uniqueOwner(table: TableDraft, fields: readonly DiagramField[], dialect: SqlDialect): boolean {
  if (fields.length === 1 && fields[0].unique) return true;
  const names = new Set(fields.map((field) => identifierKey(field.name, dialect)));
  return Boolean(table.primary && sameColumns(table.primary.fields, names, dialect))
    || table.unique.some((entry) => sameColumns(entry.fields, names, dialect))
    || table.indices.some((entry) => entry.unique && sameColumns(entry.fields, names, dialect));
}

function relationshipName(table: TableDraft, key: ForeignKey, names: Set<string>, dialect: SqlDialect): string {
  if (key.name) {
    const unique = identifierKey(key.name, dialect);
    if (names.has(unique)) throw new SqlSyntaxError("Duplicate foreign key name " + key.name + ".", key.offset);
    names.add(unique);
    return key.name;
  }
  const base = "fk_" + table.address.name + "_" + key.fields.join("_");
  let name = base;
  for (let counter = 2; names.has(identifierKey(name, dialect)); counter++) name = base + "_" + counter;
  names.add(identifierKey(name, dialect));
  return name;
}

function relationships(context: ParserContext, tableFor: ReturnType<typeof tableResolver>, primary: ReadonlyMap<string, DiagramField[]>) {
  const { tables, dialect, warn } = context;
  const profile = getDialect(dialect);
  const links: DiagramRelationship[] = [];
  for (const table of tables.values()) {
    const names = new Set<string>();
    for (const key of table.foreignKeys) {
      const left = verifyFields(table, key.fields, dialect, key.offset);
      if (!profile.actions.includes(key.remove) || !profile.updateActions.includes(key.update)) {
        throw new SqlSyntaxError("The foreign key action is unavailable for the selected dialect.", key.offset);
      }
      const target = tableFor(key.target, table.address.schema);
      if (!target) {
        warn(key.offset, "Foreign key target " + key.target.name + " is absent or ambiguous. The link was omitted.");
        continue;
      }
      if (!key.targetFields && isMysqlDialect(dialect)) {
        throw new SqlSyntaxError("MySQL and MariaDB foreign keys require an explicit target column list.", key.offset);
      }
      const right = key.targetFields ? verifyFields(target, key.targetFields, dialect, key.offset) : primary.get(target.id) ?? [];
      if (left.length !== right.length) {
        throw new SqlSyntaxError("The two sides of a foreign key must have the same number of columns.", key.offset);
      }
      if (left.some((field, index) => !fieldsAreCompatible(field, right[index], dialect))) {
        warn(key.offset, "Some column types on foreign key " + (key.name || key.fields.join(", ")) + " differ. Verify compatibility in the selected database.");
      }
      const [first, ...rest] = left.map((field, index): RelationshipFields => ({ startFieldId: field.id, endFieldId: right[index].id }));
      links.push({
        id: "sql:relationship:" + (links.length + 1), name: relationshipName(table, key, names, dialect),
        startTableId: table.id, endTableId: target.id, fields: [first, ...rest],
        cardinality: uniqueOwner(table, left, dialect) ? "one_to_one" : "many_to_one",
        deleteConstraint: key.remove, updateConstraint: key.update, color: "",
        ...(!key.name ? { sqlAnonymous: true } : {}),
      });
    }
  }
  return links;
}

export function parseSql(input: string, dialect: SqlDialect): SqlImportResult {
  try {
    if (input.length > sqlInputByteLimit || new TextEncoder().encode(input).byteLength > sqlInputByteLimit) {
      throw new SqlSyntaxError("The SQL input exceeds 2 MiB.", 0);
    }
    const warnings: string[] = [];
    const context: ParserContext = {
      dialect, tables: new Map(), enums: new Map(), types: new Map(), deferred: [],
      warn(offset, message) {
        if (warnings.length === 100) warnings.push("Additional SQL import warnings were omitted.");
        if (warnings.length > 100) return;
        const { line, column } = sourcePosition(input, offset);
        warnings.push("Line " + line + ", column " + column + ". " + message);
      },
    };
    const statements = splitStatements(lexSql(input, dialect), input, dialect);
    for (const tokens of statements) readStatement(tokens, context);
    if (!context.tables.size && !context.types.size && !context.enums.size) {
      throw new SqlSyntaxError("The input contains no table, enumeration or type definition that can be imported.", statements[0]?.[0].offset ?? 0);
    }
    const resolveTable = tableResolver(context);
    applyDeferred(context, resolveTable);
    const { result: tables, primaryFields } = finishTables(context, resolveTable);
    const content: DiagramContent = {
      tables, relationships: relationships(context, resolveTable, primaryFields), notes: [], areas: [], views: [],
      types: [...context.types.values()], enums: [...context.enums.values()],
    };
    return { ok: true, content, warnings };
  } catch (error) {
    if (!(error instanceof SqlSyntaxError)) throw error;
    return { ok: false, ...sourcePosition(input, error.offset), message: error.message };
  }
}
