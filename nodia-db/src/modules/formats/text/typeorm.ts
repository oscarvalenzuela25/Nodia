import {
  fieldLabel, foreignKey, names, oneLine, qualifiedName, referentialActions, stringLiteral,
  type ExportField, type ExportModel,
} from "./model";

function columnType(field: ExportField, dialect: ExportModel["dialect"]) {
  const pg = dialect === "postgresql" || dialect === "generic";
  const mysql = dialect === "mysql" || dialect === "mariadb";
  const oracle = dialect === "oraclesql";
  const sqlServer = dialect === "transactsql";
  const sqlite = dialect === "sqlite";
  if (sqlServer && field.base === "ROWVERSION") return "rowversion";
  const converters = {
    integer: /^(?:SMALLINT|SMALLSERIAL)$/.test(field.base) && !oracle ? "smallint" : oracle ? "number" : "int",
    bigint: oracle ? "number" : "bigint",
    decimal: oracle ? "number" : "decimal",
    float: pg ? (field.base === "REAL" ? "real" : "double precision") : "float",
    text: oracle ? "clob" : sqlServer ? "nvarchar" : "text",
    uuid: pg ? "uuid" : sqlServer ? "uniqueidentifier" : oracle ? "varchar2" : "varchar",
    boolean: pg || sqlite ? "boolean" : oracle ? "number" : sqlServer ? "bit" : "tinyint",
    json: pg ? (field.base === "JSONB" ? "jsonb" : "json") : mysql ? "json" : "simple-json",
    binary: pg ? "bytea" : sqlServer ? "varbinary" : "blob",
    date: "date",
    time: oracle ? "varchar2" : pg && field.base === "TIMETZ" ? "time with time zone" : "time",
    timestamp: pg && field.base === "TIMESTAMPTZ" ? "timestamptz" : pg || oracle ? "timestamp"
      : sqlite ? "datetime" : sqlServer && field.base === "DATETIMEOFFSET" ? "datetimeoffset" : sqlServer ? "datetime2" : "datetime",
    enum: field.values.length && (pg || mysql) ? "enum" : "simple-enum",
    set: mysql && field.values.length ? "set" : "simple-array",
    other: oracle ? "clob" : sqlServer ? "nvarchar" : "text",
  };
  if (mysql && /^(?:TINYINT|MEDIUMINT|BINARY|VARBINARY|TINYBLOB|MEDIUMBLOB|LONGBLOB|TINYTEXT|MEDIUMTEXT|LONGTEXT)$/.test(field.base)) {
    return field.base.toLowerCase();
  }
  if (field.type === "text" && /^(?:N?CHAR|N?VARCHAR2?)$/.test(field.base)) {
    if (oracle) return /CHAR$/.test(field.base) ? field.base.toLowerCase() : field.base.startsWith("N") ? "nvarchar2" : "varchar2";
    return sqlServer ? field.base.replace(/2$/, "").toLowerCase() : field.base.includes("VAR") ? "varchar" : "char";
  }
  if (field.type === "enum" && !field.values.length) return converters.other;
  return converters[field.type];
}

export function typeorm(model: ExportModel) {
  const dialect = model.dialect;
  const postgres = dialect === "postgresql" || dialect === "generic";
  const mysql = dialect === "mysql" || dialect === "mariadb";
  if (dialect === "generic") model.warn("TypeORM columns use PostgreSQL types for the generic dialect.");
  const className = names("pascal", ["EntitySchema"]);
  const entities = new Map(model.tables.flatMap((table) => {
    if (!table.primary.length) {
      model.warn("TypeORM omits an entity without a primary key: " + oneLine(qualifiedName(table)));
      return [];
    }
    const member = names("camel");
    return [[table, { name: className(table.source.name, "Entity"), columns: new Map(table.fields.map((field) => [field, member(field.source.name, "column")])) }] as const];
  }));
  const lines = ["// TypeORM EntitySchema definitions.", 'import { EntitySchema } from "typeorm";', ""];
  for (const [table, entity] of entities) {
    const schema = table.schema && (postgres || dialect === "transactsql" || dialect === "oraclesql");
    if (table.schema && !schema) model.warn("TypeORM omits schema qualification: " + oneLine(qualifiedName(table)));
    lines.push("export const " + entity.name + " = new EntitySchema({",
      "  name: " + stringLiteral(entity.name) + ",", "  tableName: " + stringLiteral(table.source.name) + ",");
    if (schema && table.schema) lines.push("  schema: " + stringLiteral(table.schema) + ",");
    lines.push("  columns: {");
    const order = [...table.primary, ...table.fields.filter((field) => !field.source.primary)];
    for (const field of order) {
      const column = entity.columns.get(field);
      const type = columnType(field, dialect);
      const [length, scale] = field.args;
      const options = [
        "name: " + stringLiteral(field.source.name),
        "type: " + stringLiteral(type),
        "nullable: " + field.nullable,
        field.source.primary && "primary: true",
        field.source.unique && "unique: true",
        field.source.comment && dialect !== "sqlite" && "comment: " + stringLiteral(field.source.comment),
        field.unsigned && mysql && "unsigned: true",
        type === "rowversion" && "insert: false, update: false",
      ].filter(Boolean);
      const generated = field.generated && (field.type === "integer" || field.type === "bigint")
        && (dialect !== "sqlite" || table.primary.length === 1 && table.primary[0] === field && field.type === "integer");
      if (generated) options.push('generated: "increment"');
      else if (field.generated && type !== "rowversion") model.warn("TypeORM omits unsupported autoincrement: " + fieldLabel(table, field));
      if (field.defaultValue && !generated) {
        const value = field.defaultValue;
        options.push("default: " + (value.kind === "literal"
          ? typeof value.value === "string" ? stringLiteral(value.value) : String(value.value)
          : "() => " + stringLiteral(value.value)));
      }
      if (/^(?:n?char|n?varchar2?|n?varchar|binary|varbinary)$/.test(type) && length > 0) options.push("length: " + length);
      if (field.type === "uuid" && /varchar/.test(type)) options.push("length: 36");
      if (field.type === "decimal" && length > 0 && (scale ?? 0) <= length) options.push("precision: " + length, "scale: " + (scale ?? 0));
      if (/^(?:enum|simple-enum|set)$/.test(type)) {
        options.push("enum: [" + [...new Set(field.values)].map(stringLiteral).join(", ") + "]");
        if (postgres && field.enumDefinition) options.push("enumName: " + stringLiteral(field.enumDefinition.name));
      }
      if (field.dimensions && postgres) options.push("array: true");
      if (field.dimensions > 1 || field.dimensions && !postgres) model.warn("TypeORM array dimensions are limited: " + fieldLabel(table, field));
      if (field.type === "other" || field.type === "set" && !mysql) model.warn("TypeORM approximates the column type: " + fieldLabel(table, field));
      lines.push("    " + column + ": { " + options.join(", ") + " },");
    }
    lines.push("  },");
    const columns = (fields: readonly ExportField[]) => fields.map((field) => stringLiteral(entity.columns.get(field) ?? "")).join(", ");
    const indexes = table.indexes.filter((index) => !index.constraint || mysql);
    if (indexes.length) lines.push("  indices: [", ...indexes.map((entry) => "    { "
      + (entry.name ? "name: " + stringLiteral(entry.name) + ", " : "") + "columns: [" + columns(entry.fields) + "], unique: " + entry.unique + " },"), "  ],");
    const uniques = table.indexes.filter((index) => index.constraint && !mysql);
    if (uniques.length) lines.push("  uniques: [", ...uniques.map((entry) => "    { "
      + (entry.name ? "name: " + stringLiteral(entry.name) + ", " : "") + "columns: [" + columns(entry.fields) + "] },"), "  ],");
    const checks = table.fields.filter((field) => field.source.check);
    if (checks.length) lines.push("  checks: [", ...checks.map((field) => "    { expression: " + stringLiteral(field.source.check) + " },"), "  ],");
    const foreignKeys: string[] = [];
    for (const relation of model.relations) {
      const { child, parent, local, remote } = foreignKey(relation);
      if (child !== table) continue;
      const target = entities.get(parent);
      if (!target || relation.source.cardinality === "many_to_many") {
        model.warn("TypeORM omits a relationship without a mapped target entity: " + oneLine(relation.source.name));
        continue;
      }
      const actions = referentialActions(relation);
      const fields = [
        "target: " + stringLiteral(target.name),
        "columnNames: [" + columns(local) + "]",
        "referencedColumnNames: [" + remote.map((field) => stringLiteral(target.columns.get(field) ?? "")).join(", ") + "]",
        relation.source.name && "name: " + stringLiteral(relation.source.name),
        actions.onDelete && "onDelete: " + stringLiteral(actions.onDelete.toUpperCase()),
        actions.onUpdate && "onUpdate: " + stringLiteral(actions.onUpdate.toUpperCase()),
      ].filter(Boolean);
      foreignKeys.push("    { " + fields.join(", ") + " },");
    }
    if (foreignKeys.length) lines.push("  foreignKeys: [", ...foreignKeys, "  ],");
    lines.push("});", "");
  }
  if (model.relations.length) model.warn("TypeORM defines foreign key metadata. Object navigation properties require explicit relations.");
  return lines.join("\n").trimEnd() + "\n";
}
