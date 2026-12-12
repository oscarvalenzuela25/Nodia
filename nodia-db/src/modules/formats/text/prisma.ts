import {
  columnSetUnique, databaseSchema, fieldLabel, foreignKey, names, oneLine, qualifiedName, referentialActions, sqlDefault,
  sqlType, stringLiteral, type ExportField, type ExportModel, type ExportTable,
} from "./model";

type Provider = "postgresql" | "mysql" | "sqlite" | "sqlserver";

function providerFor(model: ExportModel): Provider {
  switch (model.dialect) {
    case "postgresql": case "mysql": case "sqlite": return model.dialect;
    case "mariadb": return "mysql";
    case "transactsql": return "sqlserver";
    default:
      model.warn("Prisma output targets PostgreSQL for " + oneLine(model.document.database) + ". Review native column types before adoption.");
      return "postgresql";
  }
}

const prismaTypes = {
  integer: "Int", bigint: "BigInt", decimal: "Decimal", float: "Float", text: "String", uuid: "String",
  boolean: "Boolean", json: "Json", binary: "Bytes", date: "DateTime", time: "DateTime", timestamp: "DateTime",
};

const actionName = { "No action": "NoAction", Restrict: "Restrict", Cascade: "Cascade", "Set null": "SetNull", "Set default": "SetDefault" };

function nativeType(field: ExportField, provider: Provider) {
  if (provider === "sqlite") return "";
  const [length, scale] = field.args;
  const postgresql = provider === "postgresql";
  if (field.type === "decimal" && length > 0 && (scale ?? 0) <= length) return "Decimal(" + length + ", " + (scale ?? 0) + ")";
  if (field.type === "uuid") return postgresql ? "Uuid" : provider === "sqlserver" ? "UniqueIdentifier" : "";
  if (field.base === "SMALLINT" || field.base === "SMALLSERIAL") return field.unsigned && provider === "mysql" ? "UnsignedSmallInt" : "SmallInt";
  if (field.base === "TINYINT" && !postgresql) return field.unsigned && provider === "mysql" ? "UnsignedTinyInt" : "TinyInt";
  if (provider === "mysql" && field.unsigned) {
    if (field.base === "MEDIUMINT") return "UnsignedMediumInt";
    if (field.type === "integer") return "UnsignedInt";
    if (field.type === "bigint") return "UnsignedBigInt";
  }
  if (provider === "mysql" && field.base === "MEDIUMINT") return "MediumInt";
  if (field.base === "DATE") return "Date";
  if (field.base === "TIME") return "Time";
  if (field.base === "TIMESTAMPTZ" && postgresql) return "Timestamptz";
  if (field.base === "TIMETZ" && postgresql) return "Timetz";
  if (field.base === "TIMESTAMP" && provider !== "sqlserver") return "Timestamp";
  if (field.base === "DATETIMEOFFSET" && provider === "sqlserver") return "DateTimeOffset";
  if (field.base === "DATETIME" && !postgresql) return "DateTime";
  if (field.type === "text" && length > 0) {
    if (field.base === "CHAR") return "Char(" + length + ")";
    if (/^VARCHAR2?$/.test(field.base)) return "VarChar(" + length + ")";
    if (provider === "sqlserver" && field.base === "NCHAR") return "NChar(" + length + ")";
    if (provider === "sqlserver" && /^NVARCHAR2?$/.test(field.base)) return "NVarChar(" + length + ")";
  }
  if (postgresql && field.base === "JSON") return "Json";
  if (postgresql && field.base === "REAL") return "Real";
  return "";
}

function prismaDefault(field: ExportField, scalar: string, generated: boolean) {
  if (generated) return "autoincrement()";
  const value = field.defaultValue;
  if (!value) return undefined;
  if (scalar === "DateTime" && value.kind === "expression" && /^(?:now\(\)|current_timestamp(?:\(\))?)$/i.test(value.value)) return "now()";
  if (value.kind === "number" && /^(?:Int|BigInt|Decimal|Float)$/.test(scalar) && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value.value)) {
    return value.value;
  }
  if (value.kind === "literal") {
    if (value.value === null) return undefined;
    if (typeof value.value === "boolean" && scalar === "Boolean") return String(value.value);
    if (typeof value.value === "string" && scalar === "String") return stringLiteral(value.value);
  }
  const expression = sqlDefault(field);
  return expression === undefined ? undefined : "dbgenerated(" + stringLiteral(expression) + ")";
}

export function prisma(model: ExportModel) {
  const provider = providerFor(model);
  const canUseSchemas = provider === "postgresql" || provider === "sqlserver";
  const tables = model.tables.filter((table) => {
    if (!table.fields.length) model.warn("Prisma omits empty model: " + oneLine(qualifiedName(table)));
    if (table.schema && !canUseSchemas) model.warn("Prisma omits schema qualification: " + oneLine(qualifiedName(table)));
    return table.fields.length > 0;
  });
  const useSchemas = canUseSchemas && (tables.some((table) => table.schema !== undefined)
    || model.document.content.enums.some((entry) => databaseSchema(entry) !== undefined));
  const defaultSchema = provider === "sqlserver" ? "dbo" : "public";
  const schemas = new Set(tables.map((table) => table.schema ?? defaultSchema));
  const allocateModelName = names("pascal", ["Int", "BigInt", "Decimal", "Float", "Boolean", "String", "DateTime", "Json", "Bytes", "Unsupported"]);
  function describeEnum(raw: string, values: readonly string[], schema?: string) {
    if (provider === "sqlserver" || !values.length) return undefined;
    const alias = allocateModelName(raw, "Enumeration");
    const allocateValue = names("pascal");
    const members = new Map([...new Set(values)].map((value) => [value, allocateValue(value, "Value")]));
    const body = [...members].map(([value, name]) => "  " + name + (name === value ? "" : " @map(" + stringLiteral(value) + ")"));
    if (alias !== raw) body.push("  @@map(" + stringLiteral(raw) + ")");
    if (useSchemas) {
      schemas.add(schema ?? defaultSchema);
      body.push("  @@schema(" + stringLiteral(schema ?? defaultSchema) + ")");
    }
    return { alias, members, text: ["enum " + alias + " {", ...body, "}"].join("\n") };
  }
  const enumerations = new Map(model.document.content.enums.map((entry) => [entry, describeEnum(entry.name, entry.values, databaseSchema(entry))]));
  const inline: NonNullable<ReturnType<typeof describeEnum>>[] = [];
  const tableInfos = new Map(tables.map((table) => {
    const alias = allocateModelName(table.source.name, "Model");
    const allocateField = names("camel");
    const columns = new Map(table.fields.map((field) => {
      let enumeration = field.enumDefinition ? enumerations.get(field.enumDefinition) : undefined;
      if (!field.enumDefinition && field.type === "enum" && provider === "mysql") {
        enumeration = describeEnum(table.source.name + "_" + field.source.name, field.values);
        if (enumeration) inline.push(enumeration);
      }
      const unsupported = field.type === "other" || field.type === "set" || field.type === "enum" && !enumeration
        || provider === "sqlserver" && (field.type === "json" || field.base === "ROWVERSION") || field.dimensions > 0 && provider !== "postgresql";
      if (unsupported) model.warn("Prisma column type is unsupported: " + fieldLabel(table, field));
      if (field.dimensions > 1) model.warn("Prisma describes a one-dimensional scalar list for " + fieldLabel(table, field) + ".");
      return [field, {
        alias: allocateField(field.source.name, "column"),
        scalar: unsupported ? "Unsupported(" + stringLiteral(sqlType(field)) + ")"
          : enumeration?.alias ?? prismaTypes[field.type as keyof typeof prismaTypes],
        unsupported, enumeration,
      }] as const;
    }));
    const valid = (key: readonly ExportField[]) => key.length > 0 && key.every((field) => !field.nullable && !columns.get(field)?.unsupported && !field.dimensions);
    const ignored = !valid(table.primary) && !table.fields.some((field) => field.source.unique && valid([field]))
      && !table.indexes.some((index) => index.unique && valid(index.fields));
    if (ignored) model.warn("Prisma ignores model without a supported required unique key: " + oneLine(qualifiedName(table)));
    return [table, { alias, columns, ignored, allocateField, relations: [] as string[] }] as const;
  }));
  const showColumns = (table: ExportTable, fields: readonly ExportField[]) => fields.map((field) => tableInfos.get(table)?.columns.get(field)?.alias).join(", ");
  for (const [index, relation] of model.relations.entries()) {
    const { child, parent, local, remote } = foreignKey(relation);
    const from = tableInfos.get(child);
    const to = tableInfos.get(parent);
    const fieldProblem = (table: ExportTable, fields: readonly ExportField[]) =>
      fields.some((field) => field.dimensions || tableInfos.get(table)?.columns.get(field)?.unsupported);
    if (relation.source.cardinality === "many_to_many" || !from || !to || from.ignored || to.ignored
      || !columnSetUnique(parent, remote) || fieldProblem(child, local) || fieldProblem(parent, remote)) {
      model.warn("Prisma omits a relationship without representable owning columns and unique target: " + oneLine(relation.source.name));
      continue;
    }
    const name = stringLiteral("Relation" + (index + 1));
    const optional = local.some((field) => field.nullable);
    const one = columnSetUnique(child, local);
    if (relation.source.cardinality === "one_to_one" && !one) {
      model.warn("Prisma uses a list inverse for a relationship whose owning columns are not unique: " + oneLine(relation.source.name));
    }
    const actions = referentialActions(relation);
    for (const key of ["onDelete", "onUpdate"] as const) {
      if (actions[key] === "Set null" && !local.every((field) => field.nullable) || provider === "sqlserver" && actions[key] === "Restrict"
        || provider === "mysql" && actions[key] === "Set default") {
        model.warn("Prisma changes an unsupported referential action to NoAction: " + oneLine(relation.source.name));
        actions[key] = "No action";
      }
    }
    const args = [
      name,
      "fields: [" + showColumns(child, local) + "]",
      "references: [" + showColumns(parent, remote) + "]",
      actions.onDelete && "onDelete: " + actionName[actions.onDelete],
      actions.onUpdate && "onUpdate: " + actionName[actions.onUpdate],
      relation.source.name && provider !== "sqlite" && "map: " + stringLiteral(relation.source.name),
    ].filter(Boolean);
    from.relations.push("  " + from.allocateField(parent.source.name, "related") + " " + to.alias
      + (optional ? "?" : "") + " @relation(" + args.join(", ") + ")");
    to.relations.push("  " + to.allocateField(child.source.name + " records", "relatedRecords") + " " + from.alias
      + (one ? "?" : "[]") + " @relation(" + name + ")");
  }
  const headers = [
    'generator client {\n  provider = "prisma-client"\n  output   = "./generated/prisma"\n}',
    "datasource db {\n  provider = " + stringLiteral(provider)
      + (useSchemas ? "\n  schemas  = [" + [...schemas].map(stringLiteral).join(", ") + "]" : "") + "\n}",
  ];
  const models: string[] = [];
  for (const [table, info] of tableInfos) {
    const body: string[] = [];
    for (const [field, column] of info.columns) {
      const scalarList = !column.unsupported && field.dimensions > 0;
      const native = column.enumeration || column.unsupported ? "" : nativeType(field, provider);
      const canGenerate = field.generated && ["Int", "BigInt"].includes(column.scalar) && !scalarList
        && (provider !== "sqlite" || table.primary.length === 1 && table.primary[0] === field && column.scalar === "Int");
      if (field.generated && !canGenerate && field.base !== "ROWVERSION") model.warn("Prisma omits unsupported autoincrement: " + fieldLabel(table, field));
      const enumDefault = field.defaultValue?.kind === "literal" && typeof field.defaultValue.value === "string"
        ? column.enumeration?.members.get(field.defaultValue.value) : undefined;
      const fallback = scalarList ? undefined : enumDefault ?? prismaDefault(field, column.scalar, canGenerate);
      if (scalarList && field.nullable) model.warn("Prisma scalar lists cannot be nullable: " + fieldLabel(table, field));
      if (field.source.check) model.warn("Prisma omits check constraints.");
      const annotations = [
        table.primary.length === 1 && field.source.primary && !column.unsupported && !scalarList && "@id",
        field.source.unique && !column.unsupported && !scalarList && !(table.primary.length === 1 && field.source.primary) && "@unique",
        native && "@db." + native, fallback && "@default(" + fallback + ")",
        column.alias !== field.source.name && "@map(" + stringLiteral(field.source.name) + ")",
      ].filter(Boolean);
      body.push("  " + column.alias + " " + column.scalar + (scalarList ? "[]" : field.nullable ? "?" : "")
        + (annotations.length ? " " + annotations.join(" ") : ""));
    }
    body.push(...info.relations);
    if (table.primary.length > 1 && table.primary.every((field) => !field.dimensions && !info.columns.get(field)?.unsupported)) {
      body.push("  @@id([" + showColumns(table, table.primary) + "])");
    }
    for (const index of table.indexes) {
      if (index.unique && index.fields.some((field) => field.dimensions || info.columns.get(field)?.unsupported)) {
        model.warn("Prisma omits a unique constraint with an unsupported column: " + oneLine(index.name));
        continue;
      }
      body.push("  @@" + (index.unique ? "unique" : "index") + "([" + showColumns(table, index.fields) + "]"
        + (index.name ? ", map: " + stringLiteral(index.name) : "") + ")");
    }
    if (info.alias !== table.source.name) body.push("  @@map(" + stringLiteral(table.source.name) + ")");
    if (useSchemas) body.push("  @@schema(" + stringLiteral(table.schema ?? defaultSchema) + ")");
    if (info.ignored) body.push("  @@ignore");
    models.push(["model " + info.alias + " {", ...body, "}"].join("\n"));
  }
  const enumBlocks = [...enumerations.values(), ...inline].flatMap((entry) => entry ? [entry.text] : []);
  return [...headers, ...enumBlocks, ...models].join("\n\n") + "\n";
}
