import {
  databaseSchema, fieldLabel, foreignKey, names, oneLine, referentialActions, sqlDefault, sqlType, stringLiteral,
  type ExportField, type ExportModel, type ExportTable,
} from "./model";

type Core = "pg" | "mysql" | "sqlite";

function coreFor(model: ExportModel): Core {
  if (model.dialect === "mysql" || model.dialect === "mariadb") return "mysql";
  if (model.dialect === "sqlite") return "sqlite";
  if (model.dialect !== "postgresql") model.warn("Drizzle output targets PostgreSQL for " + oneLine(model.document.database) + ".");
  return "pg";
}

type Factory = [builder: string, options?: string];

function columnFactory(field: ExportField, core: Core): Factory | undefined {
  const [length, scale] = field.args;
  const numericOptions = length > 0 && (scale ?? 0) <= length ? "precision: " + length + ", scale: " + (scale ?? 0) : "";
  const unsigned = field.unsigned && core === "mysql" ? "unsigned: true" : "";
  if (field.type === "integer" || field.type === "bigint") {
    if (core === "sqlite") return field.type === "bigint" ? ["blob", 'mode: "bigint"'] : ["integer"];
    if (field.base === "BIGSERIAL" && core === "pg") return ["bigserial", 'mode: "bigint"'];
    if (field.type === "bigint") return ["bigint", ['mode: "bigint"', unsigned].filter(Boolean).join(", ")];
    if (core === "pg" && field.base === "SMALLSERIAL") return ["smallserial"];
    if (core === "pg" && field.base === "SERIAL") return ["serial"];
    if (field.base === "SMALLINT") return ["smallint", unsigned];
    if (core === "mysql" && field.base === "TINYINT") return ["tinyint", unsigned];
    if (core === "mysql" && field.base === "MEDIUMINT") return ["mediumint", unsigned];
    return [core === "mysql" ? "int" : "integer", unsigned];
  }
  if (field.type === "decimal") return [core === "mysql" ? "decimal" : "numeric", core === "sqlite" ? "" : numericOptions];
  if (field.type === "float") {
    if (core === "pg") return [field.base === "REAL" ? "real" : "doublePrecision"];
    return [core === "mysql" && field.base !== "FLOAT" ? "double" : core === "mysql" ? "float" : "real"];
  }
  if (field.type === "boolean") return core === "sqlite" ? ["integer", 'mode: "boolean"'] : ["boolean"];
  if (field.type === "json") return core === "sqlite" ? ["text", 'mode: "json"'] : [field.base === "JSONB" && core === "pg" ? "jsonb" : "json"];
  if (field.type === "binary") {
    if (core === "sqlite") return ["blob", 'mode: "buffer"'];
    if (core === "mysql") {
      const binaries: Record<string, string> = { BINARY: "binary", VARBINARY: "varbinary" };
      if (binaries[field.base]) return [binaries[field.base], length > 0 ? "length: " + length : ""];
    }
    return undefined;
  }
  if (field.type === "uuid") return core === "pg" ? ["uuid"] : core === "mysql" ? ["char", "length: 36"] : ["text"];
  if (field.type === "date" || field.type === "time" || field.type === "timestamp") {
    if (core === "sqlite") return ["text"];
    if (field.type === "date") return ["date", 'mode: "string"'];
    if (field.type === "time") return ["time", core === "pg" && field.base === "TIMETZ" ? "withTimezone: true" : ""];
    const builder = core === "mysql" && /^DATETIME/.test(field.base) ? "datetime" : "timestamp";
    return [builder, core === "pg" && field.base === "TIMESTAMPTZ" ? 'mode: "string", withTimezone: true' : 'mode: "string"'];
  }
  if (field.type === "text") {
    if (core === "sqlite") return ["text"];
    if (core === "mysql" && /^(?:TINYTEXT|MEDIUMTEXT|LONGTEXT)$/.test(field.base)) {
      return [{ TINYTEXT: "tinytext", MEDIUMTEXT: "mediumtext", LONGTEXT: "longtext" }[field.base] ?? "text"];
    }
    if (/^N?CHAR$/.test(field.base)) return ["char", length > 0 ? "length: " + length : ""];
    if (/^N?VARCHAR2?$/.test(field.base) && (core === "pg" || length > 0)) return ["varchar", length > 0 ? "length: " + length : ""];
    return ["text"];
  }
  return undefined;
}

export function drizzle(model: ExportModel) {
  const core = coreFor(model);
  const imported = new Set<string>();
  const addImport = (value: string) => { imported.add(value); return value; };
  const tableBuilder = addImport(core + "Table");
  const configType = core === "pg" ? "PgTableExtraConfigValue" : core === "mysql" ? "MySqlTableExtraConfigValue" : "SQLiteTableExtraConfigValue";
  const globalName = names("camel", [
    "sql", "pgTable", "mysqlTable", "sqliteTable", "pgSchema", "pgEnum", "mysqlEnum", "customType", "primaryKey", "foreignKey",
    "index", "uniqueIndex", "unique", "check", "integer", "int", "tinyint", "smallint", "mediumint", "bigint", "serial",
    "smallserial", "bigserial", "numeric", "decimal", "real", "float", "double", "doublePrecision", "boolean", "json", "jsonb",
    "uuid", "date", "time", "timestamp", "datetime", "char", "varchar", "text", "tinytext", "mediumtext", "longtext", "binary",
    "varbinary", "blob", configType,
  ]);
  const tables = model.tables.filter((table) => {
    if (!table.fields.length) model.warn("Drizzle omits empty table: " + oneLine(table.source.name));
    return table.fields.length;
  });
  const bindings = new Map(tables.map((table) => {
    const allocateColumn = names("camel");
    const fields = new Map(table.fields.map((field) => [field, allocateColumn(field.source.name, "column")]));
    return [table, { variable: globalName(table.source.name, "table"), fields }] as const;
  }));
  const schemaBindings = new Map<string, string>();
  const definitions: string[] = [];
  const schemaFor = (schema: string | undefined) => {
    if (!schema || core !== "pg" || schema === "public") return undefined;
    const existing = schemaBindings.get(schema);
    if (existing) return existing;
    const binding = globalName(schema + " schema", "schema");
    schemaBindings.set(schema, binding);
    definitions.push("export const " + binding + " = " + addImport("pgSchema") + "(" + stringLiteral(schema) + ");");
    return binding;
  };
  const enumerations = new Map(model.document.content.enums.flatMap((entry) => {
    if (core !== "pg" || !entry.values.length) return [];
    const binding = globalName(entry.name + " enum", "enumeration");
    const schema = schemaFor(databaseSchema(entry));
    const factory = schema ? schema + ".enum" : addImport("pgEnum");
    definitions.push("export const " + binding + " = " + factory + "(" + stringLiteral(entry.name)
      + ", [" + [...new Set(entry.values)].map(stringLiteral).join(", ") + "]);");
    return [[entry, binding] as const];
  }));
  const sqlExpression = (expression: string) => "sql.raw(" + stringLiteral(expression) + ")";
  let usesSql = false;
  let usesExtra = false;
  const col = (table: ExportTable, field: ExportField, ref = "table") => ref + "." + bindings.get(table)?.fields.get(field);
  const out: string[] = [];
  for (const [table, binding] of bindings) {
    const schema = schemaFor(table.schema);
    if (table.schema && core !== "pg") model.warn("Drizzle omits schema qualification: " + oneLine(table.source.name));
    const factory = schema ? schema + ".table" : tableBuilder;
    const fields = [...binding.fields].map(([field, property]) => {
      const raw = field.source;
      const enumeration = field.enumDefinition && enumerations.get(field.enumDefinition);
      const rawName = stringLiteral(raw.name);
      const builder = columnFactory(field, core);
      let expression: string;
      if (enumeration) expression = enumeration + "(" + rawName + ")";
      else if (field.type === "enum" && core === "mysql" && field.values.length) {
        expression = addImport("mysqlEnum") + "(" + rawName + ", [" + [...new Set(field.values)].map(stringLiteral).join(", ") + "])";
      } else if (builder) {
        const [helper, args] = builder;
        expression = addImport(helper) + "(" + rawName + (args ? ", { " + args + " }" : "") + ")";
      } else {
        const type = sqlType({ ...field, source: { ...raw, isArray: false, type: raw.type.replace(/\[\s*\]/g, "") } });
        model.warn("Drizzle uses a custom column definition for " + fieldLabel(table, field) + ".");
        if (field.type === "set" && core === "mysql" && field.values.length) {
          const setType = "set(" + field.values.map((value) => "'" + value.replaceAll("'", "''") + "'").join(", ") + ")";
          expression = addImport("customType") + "<{ data: string }>({ dataType: () => " + stringLiteral(setType) + " })(" + rawName + ")";
        } else if (field.type !== "enum" && /^[A-Za-z][A-Za-z0-9_., ()]*$/.test(type)) {
          expression = addImport("customType") + "<{ data: unknown }>({ dataType: () => " + stringLiteral(type) + " })(" + rawName + ")";
        } else expression = addImport("text") + "(" + rawName + ")";
      }
      if (field.dimensions && core !== "pg") model.warn("Drizzle omits array dimensions: " + fieldLabel(table, field));
      if (field.unsigned && core !== "mysql") model.warn("Drizzle omits unsigned storage: " + fieldLabel(table, field));
      if (core === "pg") expression += ".array()".repeat(field.dimensions);
      const solePrimary = table.primary.length === 1 && raw.primary;
      const sqliteIncrement = core === "sqlite" && field.generated && solePrimary && field.type === "integer";
      let generated = sqliteIncrement || core === "pg" && /SERIAL$/.test(field.base);
      if (field.generated && !generated && !field.dimensions && ["integer", "bigint"].includes(field.type)) {
        if (core === "pg" || core === "mysql") {
          expression += core === "pg" ? ".generatedByDefaultAsIdentity()" : ".autoincrement()";
          generated = true;
        }
      }
      if (field.generated && !generated) model.warn("Drizzle omits unsupported autoincrement: " + fieldLabel(table, field));
      if (solePrimary) expression += sqliteIncrement ? ".primaryKey({ autoIncrement: true })" : ".primaryKey()";
      else if (!field.nullable) expression += ".notNull()";
      if (raw.unique && !solePrimary) expression += ".unique()";
      const defaultValue = sqlDefault(field);
      if (defaultValue !== undefined && !generated) {
        usesSql = true;
        expression += ".default(" + sqlExpression(defaultValue) + ")";
      }
      return "  " + property + ": " + expression + ",";
    });
    const extra: string[] = [];
    if (table.primary.length > 1) {
      extra.push(addImport("primaryKey") + "({ columns: [" + table.primary.map((field) => col(table, field)).join(", ") + "] })");
    }
    for (const [index, entry] of table.indexes.entries()) {
      const name = stringLiteral(entry.name || table.source.name + "_index_" + (index + 1));
      const helper = entry.constraint ? "unique" : entry.unique ? "uniqueIndex" : "index";
      extra.push(addImport(helper) + "(" + name + ").on(" + entry.fields.map((field) => col(table, field)).join(", ") + ")");
    }
    for (const field of table.fields) {
      if (!field.source.check) continue;
      usesSql = true;
      extra.push(addImport("check") + "(" + stringLiteral(table.source.name + "_" + field.source.name + "_check")
        + ", " + sqlExpression(field.source.check) + ")");
    }
    for (const relation of model.relations) {
      const { child, parent, local, remote } = foreignKey(relation);
      if (child !== table) continue;
      const target = bindings.get(parent);
      if (!target || relation.source.cardinality === "many_to_many") {
        model.warn("Drizzle omits a relationship without an authored foreign key: " + oneLine(relation.source.name));
        continue;
      }
      const actions = referentialActions(relation);
      const parts = [
        relation.source.name && "name: " + stringLiteral(relation.source.name),
        "columns: [" + local.map((field) => col(table, field)).join(", ") + "]",
        "foreignColumns: [" + remote.map((field) => col(parent, field, parent === table ? "table" : target.variable)).join(", ") + "]",
      ].filter(Boolean);
      let key = addImport("foreignKey") + "({ " + parts.join(", ") + " })";
      if (actions.onDelete) key += ".onDelete(" + stringLiteral(actions.onDelete.toLowerCase()) + ")";
      if (actions.onUpdate) key += ".onUpdate(" + stringLiteral(actions.onUpdate.toLowerCase()) + ")";
      extra.push(key);
    }
    usesExtra ||= extra.length > 0;
    const config = extra.length ? ", (table): " + configType + "[] => [\n  " + extra.join(",\n  ") + ",\n]" : "";
    out.push("export const " + binding.variable + " = " + factory + "(" + stringLiteral(table.source.name) + ", {\n"
      + fields.join("\n") + "\n}" + config + ");");
  }
  const imports = ["import { " + [...imported].sort().join(", ") + (usesExtra ? ", type " + configType : "")
    + ' } from "drizzle-orm/' + core + '-core";'];
  if (usesSql) imports.push('import { sql } from "drizzle-orm";');
  return [imports.join("\n"), ...definitions, ...out].join("\n\n") + "\n";
}
