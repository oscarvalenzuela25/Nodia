import {
  columnSetUnique, databaseSchema, fieldLabel, foreignKey, names, oneLine, qualifiedName, referentialActions, stringLiteral,
  type ExportField, type ExportModel, type ExportTable,
} from "./model";

const pyBool = (value: boolean) => value ? "True" : "False";
const pyString = stringLiteral;

function djangoScalar(field: ExportField) {
  const [length] = field.args;
  switch (field.type) {
    case "integer": return field.base === "SMALLINT" || field.base === "SMALLSERIAL" ? "SmallIntegerField" : "IntegerField";
    case "bigint": return "BigIntegerField";
    case "decimal": return "DecimalField";
    case "float": return "FloatField";
    case "boolean": return "BooleanField";
    case "json": return "JSONField";
    case "binary": return "BinaryField";
    case "uuid": return "UUIDField";
    case "date": return "DateField";
    case "time": return "TimeField";
    case "timestamp": return "DateTimeField";
    case "text": return length > 0 && /^(?:N?CHAR|N?VARCHAR2?)$/.test(field.base) ? "CharField" : "TextField";
    case "enum": return field.values.length ? "CharField" : "TextField";
    case "set": case "other": return "TextField";
  }
}

function djangoTableName(table: ExportTable, dialect: ExportModel["dialect"]) {
  if (!table.schema) return table.source.name;
  const quote = dialect === "mysql" || dialect === "mariadb" ? String.fromCharCode(96) : '"';
  const quoteName = (value: string) => quote + value.replaceAll(quote, quote + quote) + quote;
  return quoteName(table.schema) + "." + quoteName(table.source.name);
}

export function django(model: ExportModel) {
  const allocateClass = names("pascal", ["Model", "Meta"]);
  const entities = new Map(model.tables.flatMap((table) => {
    if (!table.primary.length) {
      model.warn("Django omits an unmanaged model without a primary key: " + oneLine(qualifiedName(table)));
      return [];
    }
    const allocateMember = names("snake", ["pk", "objects", "save", "clean", "refresh_from_db", "serializable_value"]);
    return [[table, { name: allocateClass(table.source.name, "Record"), members: new Map(table.fields.map((field) => [field, allocateMember(field.source.name, "column")])) }] as const];
  }));
  const foreign = new Map<ExportField, { helper: string; args: string[] }>();
  for (const relation of model.relations) {
    const { child, parent, local, remote } = foreignKey(relation);
    const target = entities.get(parent);
    if (relation.source.cardinality === "many_to_many" || local.length !== 1 || !entities.has(child)
      || !target || parent.primary.length !== 1 || !columnSetUnique(parent, remote) || foreign.has(local[0])
      || local[0].generated || child.primary.length > 1 && local[0].source.primary) {
      model.warn("Django omits a relationship without a supported single-column mapping: " + oneLine(relation.source.name));
      continue;
    }
    const actions = referentialActions(relation);
    const deleteOption = actions.onDelete === "Cascade" ? "CASCADE" : actions.onDelete === "Restrict" ? "RESTRICT"
      : actions.onDelete === "Set null" && local[0].nullable ? "SET_NULL" : "DO_NOTHING";
    if (actions.onUpdate && actions.onUpdate !== "No action" || actions.onDelete === "Set default"
      || actions.onDelete === "Set null" && !local[0].nullable) {
      model.warn("Django does not reproduce every referential action for " + oneLine(relation.source.name) + ".");
    }
    foreign.set(local[0], {
      helper: columnSetUnique(child, local) ? "OneToOneField" : "ForeignKey",
      args: [
        pyString(target.name), "on_delete=models." + deleteOption,
        "to_field=" + pyString(target.members.get(remote[0]) ?? ""), 'related_name="+"', "db_index=False",
      ],
    });
  }
  const modules = ["from django.db import models"];
  const blocks: string[] = [];
  let needsNow = false;
  let needsDecimal = false;
  for (const [table, entity] of entities) {
    const memberList = (fields: readonly ExportField[]) => fields.map((field) => pyString(entity.members.get(field) ?? "")).join(", ");
    const lines = ["class " + entity.name + "(models.Model):"];
    if (table.primary.length > 1) lines.push("    pk = models.CompositePrimaryKey(" + memberList(table.primary) + ")");
    const hasArray = model.dialect === "postgresql";
    for (const field of table.fields) {
      const [length, scale] = field.args;
      const reference = foreign.get(field);
      const auto = field.generated && table.primary.length === 1 && field.source.primary && ["integer", "bigint"].includes(field.type);
      const helper = reference?.helper ?? (auto ? field.type === "bigint" ? "BigAutoField" : field.base === "SMALLINT" ? "SmallAutoField" : "AutoField" : djangoScalar(field));
      const args = [
        ...(reference?.args ?? []),
        "db_column=" + pyString(field.source.name),
        !auto && !field.source.primary && "null=" + pyBool(field.nullable),
        table.primary.length === 1 && field.source.primary && "primary_key=True",
        field.source.unique && reference?.helper !== "OneToOneField" && "unique=True",
      ].filter((option): option is string => typeof option === "string");
      if (field.generated && !auto) model.warn("Django omits unsupported identity generation: " + fieldLabel(table, field));
      if (field.unsigned) model.warn("Django omits unsigned column storage: " + fieldLabel(table, field));
      if (helper === "DecimalField") {
        const precision = length > 0 ? length : 65;
        args.push("max_digits=" + precision, "decimal_places=" + (length > 0 ? Math.min(scale ?? 0, precision) : 30));
        if (!length) model.warn("Django requires explicit decimal precision and scale: " + fieldLabel(table, field));
      }
      if (helper === "CharField") {
        const max = field.type === "enum" ? field.values.reduce((previous, value) => Math.max(previous, [...value].length), 1) : length;
        args.push("max_length=" + max);
        if (field.type === "enum") args.push("choices=[" + [...new Set(field.values)].map((value) => "(" + pyString(value) + ", " + pyString(value) + ")").join(", ") + "]");
      }
      if (field.type === "other" || field.type === "set") model.warn("Django approximates the column type: " + fieldLabel(table, field));
      if (field.source.check) model.warn("Django omits raw SQL check expressions.");
      if (field.defaultValue && !auto) {
        const value = field.defaultValue;
        if (value.kind === "literal" && value.value === null && field.nullable) args.push("db_default=None");
        else if (value.kind === "literal" && typeof value.value === "boolean") args.push("db_default=" + pyBool(value.value));
        else if (value.kind === "literal" && typeof value.value === "string" && ["text", "enum", "uuid", "date", "time", "timestamp"].includes(field.type)) {
          args.push("db_default=" + pyString(value.value));
        } else if (value.kind === "number" && helper === "DecimalField") {
          needsDecimal = true;
          args.push("db_default=Decimal(" + pyString(value.value) + ")");
        } else if (value.kind === "number" && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value.value)
          && ["integer", "bigint", "float"].includes(field.type)) args.push("db_default=" + value.value);
        else if (value.kind === "expression" && field.type === "timestamp" && /^(?:now\(\)|current_timestamp(?:\(\))?)$/i.test(value.value)) {
          needsNow = true;
          args.push("db_default=Now()");
        } else model.warn("Django omits a default that needs a database expression: " + fieldLabel(table, field));
      }
      let expression = "models." + helper + "(" + args.join(", ") + ")";
      if (field.dimensions && hasArray && !reference && !field.source.primary && !auto) {
        const scalarOptions = args.filter((arg) => /^(?:max_length|max_digits|decimal_places|choices)=/.test(arg));
        expression = "models." + helper + "(" + scalarOptions.join(", ") + ")";
        for (let dimension = 1; dimension <= field.dimensions; dimension++) {
          const rootOptions = dimension === field.dimensions
            ? args.filter((arg) => /^(?:db_column|null|unique|db_default)=/.test(arg)) : [];
          expression = "ArrayField(" + [expression, ...rootOptions].join(", ") + ")";
        }
      } else if (field.dimensions) model.warn("Django omits unsupported array dimensions: " + fieldLabel(table, field));
      lines.push("    " + entity.members.get(field) + " = " + expression);
    }
    lines.push("", "    class Meta:", "        managed = False", "        db_table = " + pyString(djangoTableName(table, model.dialect)));
    const allocateIndex = names("snake");
    const indexes: string[] = [];
    const constraints: string[] = [];
    for (const [i, entry] of table.indexes.entries()) {
      let index = entry.name;
      if (!/^[A-Za-z][A-Za-z0-9_]{0,29}$/.test(index)) {
        index = allocateIndex(entity.name.slice(0, 15) + " index " + (i + 1), "index");
        if (entry.name) model.warn("Django changes an index name to satisfy identifier limits: " + oneLine(entry.name));
      }
      if (entry.unique) constraints.push("            models.UniqueConstraint(fields=[" + memberList(entry.fields) + "], name=" + pyString(index) + "),");
      else indexes.push("            models.Index(fields=[" + memberList(entry.fields) + "], name=" + pyString(index) + "),");
    }
    if (indexes.length) lines.push("        indexes = [", ...indexes, "        ]");
    if (constraints.length) lines.push("        constraints = [", ...constraints, "        ]");
    blocks.push(lines.join("\n"));
  }
  if (needsNow) modules.push("from django.db.models.functions import Now");
  if (needsDecimal) modules.unshift("from decimal import Decimal");
  if (blocks.some((block) => block.includes(" = ArrayField("))) modules.push("from django.contrib.postgres.fields import ArrayField");
  return ["# Django 5.2+ models for existing tables.", modules.join("\n"), ...blocks].join("\n\n") + "\n";
}

function sqlalchemyType(field: ExportField, model: ExportModel) {
  const [length, scale] = field.args;
  const fromMysql = model.dialect === "mysql" || model.dialect === "mariadb";
  const fromPostgres = model.dialect === "postgresql";
  const args = field.values.map(pyString);
  let type: string;
  switch (field.type) {
    case "integer":
    case "bigint": {
      const raw = field.type === "bigint" ? "BigInteger" : field.base === "SMALLINT" || field.base === "SMALLSERIAL" ? "SmallInteger" : "Integer";
      const native = field.type === "bigint" ? "BIGINT" : field.base === "TINYINT" ? "TINYINT" : field.base === "MEDIUMINT" ? "MEDIUMINT" : raw === "SmallInteger" ? "SMALLINT" : "INTEGER";
      type = fromMysql ? "mysql." + native + "(unsigned=" + pyBool(field.unsigned) + ")" : "sa." + raw + "()";
      break;
    }
    case "decimal": type = "sa.Numeric(" + (length > 0 ? length + ", " + (scale ?? 0) : "") + ")"; break;
    case "float": type = field.base === "REAL" ? "sa.REAL()" : "sa.Float()"; break;
    case "binary": type = fromPostgres ? "postgresql.BYTEA()" : field.base === "ROWVERSION" ? "mssql.ROWVERSION()" : "sa.LargeBinary(" + (length || "") + ")"; break;
    case "json": type = fromPostgres && field.base === "JSONB" ? "postgresql.JSONB()" : "sa.JSON()"; break;
    case "boolean": type = "sa.Boolean()"; break;
    case "uuid": type = "sa.Uuid()"; break;
    case "date": type = "sa.Date()"; break;
    case "time": type = "sa.Time(timezone=" + pyBool(field.base === "TIMETZ") + ")"; break;
    case "timestamp": type = "sa.DateTime(timezone=" + pyBool(field.base === "TIMESTAMPTZ" || field.base === "DATETIMEOFFSET") + ")"; break;
    case "enum": {
      const item = field.enumDefinition;
      const schema = item && databaseSchema(item);
      if (item) args.push("name=" + pyString(item.name));
      if (schema) args.push("schema=" + pyString(schema));
      type = args.length && (item || fromMysql) ? (item ? "sa.Enum(" : "mysql.ENUM(") + args.join(", ") + ")" : "sa.Text()";
      break;
    }
    case "set": type = fromMysql && args.length ? "mysql.SET(" + args.join(", ") + ")" : "sa.Text()"; break;
    case "text": type = length > 0 && /^(?:N?CHAR|N?VARCHAR2?)$/.test(field.base)
      ? (field.base.includes("VAR") ? "sa.String(" : "sa.CHAR(") + length + ")" : "sa.Text()"; break;
    default: type = "sa.Text()";
  }
  if (field.dimensions && fromPostgres) type = "postgresql.ARRAY(" + type + ", dimensions=" + field.dimensions + ")";
  return type;
}

export function sqlalchemy(model: ExportModel) {
  const allocateClass = names("pascal", ["Base"]);
  const allocateBinding = names("snake", ["sa", "postgresql", "mysql", "metadata"]);
  const tables = new Map(model.tables.map((table) => {
    const allocateColumn = names("snake", ["metadata", "registry", "query", "mapper"]);
    return [table, {
      binding: allocateBinding(table.source.name + " table", "table"),
      cls: allocateClass(table.source.name, "Record"),
      keys: new Map(table.fields.map((field) => [field, allocateColumn(field.source.name, "column")])),
    }] as const;
  }));
  const exports: string[] = [];
  const imports = ["import sqlalchemy as sa", "from sqlalchemy.orm import DeclarativeBase"];
  if (model.dialect === "postgresql") imports.push("from sqlalchemy.dialects import postgresql");
  if (model.dialect === "transactsql") imports.push("from sqlalchemy.dialects import mssql");
  if (model.dialect === "mysql" || model.dialect === "mariadb") imports.push("from sqlalchemy.dialects import mysql");
  exports.push(imports.join("\n"), "class Base(DeclarativeBase):\n    pass");
  const foreignKeys: string[] = [];
  for (const [table, info] of tables) {
    const expressions: string[] = [];
    const keys = (fields: readonly ExportField[]) => fields.map((field) => pyString(info.keys.get(field) ?? "")).join(", ");
    for (const field of table.fields) {
      const args = [pyString(field.source.name), sqlalchemyType(field, model), "key=" + pyString(info.keys.get(field) ?? ""),
        "nullable=" + pyBool(field.nullable)];
      if (field.generated && (field.type === "integer" || field.type === "bigint")) {
        if (field.source.primary && model.dialect !== "sqlite") args.push("autoincrement=True");
        else if (model.dialect !== "sqlite") model.warn("SQLAlchemy omits non-primary identity: " + fieldLabel(table, field));
      }
      if (model.dialect === "sqlite" && field.generated && (table.primary.length !== 1 || !field.source.primary || field.type !== "integer")) {
        model.warn("SQLAlchemy cannot use SQLite autoincrement on " + fieldLabel(table, field) + ".");
      }
      if (field.base === "ROWVERSION") args.push("server_default=sa.FetchedValue()", "server_onupdate=sa.FetchedValue()");
      if (field.defaultValue && !field.generated) {
        const value = field.defaultValue;
        const defaultValue = value.kind === "literal"
          ? typeof value.value === "string" ? pyString(value.value) : value.value === null ? "sa.null()" : value.value ? "sa.true()" : "sa.false()"
          : "sa.text(" + pyString(value.value) + ")";
        args.push("server_default=" + defaultValue);
      }
      if (field.source.unique) args.push("unique=True");
      if (field.source.comment) args.push("comment=" + pyString(field.source.comment));
      if (field.type === "other" || field.type === "set" && !["mysql", "mariadb"].includes(model.dialect)
        || field.dimensions && model.dialect !== "postgresql") model.warn("SQLAlchemy approximates the column type: " + fieldLabel(table, field));
      expressions.push("    sa.Column(" + args.join(", ") + "),");
      if (field.source.check) expressions.push("    sa.CheckConstraint(" + pyString(field.source.check) + "),");
    }
    if (table.primary.length) expressions.push("    sa.PrimaryKeyConstraint(" + keys(table.primary) + "),");
    for (const [i, entry] of table.indexes.entries()) {
      const name = pyString(entry.name || table.source.name + "_index_" + (i + 1));
      if (entry.constraint) expressions.push("    sa.UniqueConstraint(" + keys(entry.fields) + ", name=" + name + "),");
      else expressions.push("    sa.Index(" + name + ", " + keys(entry.fields) + ", unique=" + pyBool(entry.unique) + "),");
    }
    if (table.schema) expressions.push("    schema=" + pyString(table.schema) + ",");
    if (table.source.comment) expressions.push("    comment=" + pyString(table.source.comment) + ",");
    if (model.dialect === "sqlite" && table.primary.length === 1 && table.primary[0].generated && table.primary[0].type === "integer") {
      expressions.push("    sqlite_autoincrement=True,");
    }
    exports.push([info.binding + " = sa.Table(", "    " + pyString(table.source.name) + ",", "    Base.metadata,", ...expressions, ")"].join("\n"));
    for (const relation of model.relations) {
      const { child, parent, local, remote } = foreignKey(relation);
      if (child !== table) continue;
      if (relation.source.cardinality === "many_to_many") {
        model.warn("SQLAlchemy omits a many-to-many relation without an authored junction table: " + oneLine(relation.source.name));
        continue;
      }
      const target = tables.get(parent);
      const args = [
        "[" + keys(local) + "]",
        "[" + remote.map((field) => target?.binding + ".c[" + pyString(target?.keys.get(field) ?? "") + "]").join(", ") + "]",
      ];
      const actions = referentialActions(relation);
      if (relation.source.name) args.push("name=" + pyString(relation.source.name));
      if (actions.onDelete) args.push("ondelete=" + pyString(actions.onDelete.toUpperCase()));
      if (actions.onUpdate && model.dialect !== "oraclesql") args.push("onupdate=" + pyString(actions.onUpdate.toUpperCase()));
      foreignKeys.push(info.binding + ".append_constraint(sa.ForeignKeyConstraint(" + args.join(", ") + "))");
    }
  }
  if (foreignKeys.length) exports.push(foreignKeys.join("\n"));
  for (const [table, info] of tables) {
    if (table.primary.length) exports.push("class " + info.cls + "(Base):\n    __table__ = " + info.binding);
    else model.warn("SQLAlchemy exports table metadata without an ORM class for " + oneLine(qualifiedName(table)) + ".");
  }
  return exports.join("\n\n") + "\n";
}
