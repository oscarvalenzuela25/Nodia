import { fieldLabel, names, qualifiedName, stringLiteral, type ExportField, type ExportModel } from "./model";

const scalar = {
  integer: "number", bigint: "bigint | string", decimal: "string", float: "number", text: "string", uuid: "string",
  boolean: "boolean", date: "Date | string", time: "string", timestamp: "Date | string",
  binary: "Uint8Array", json: "unknown", other: "unknown",
};

export function typescript(model: ExportModel, kysely: boolean) {
  const name = names("pascal", ["Database", "Generated", "ColumnType", "Date", "Array", "Uint8Array"]);
  const tableNames = new Map(model.tables.map((table) => [table, name(table.source.name + (kysely ? " table" : ""), "Table")]));
  const enumNames = new Map(model.document.content.enums.filter((item) => item.values.length)
    .map((item) => [item, name(item.name, "Enum")]));
  const lines: string[] = [];
  let hasGenerated = false;
  for (const [item, type] of enumNames) {
    lines.push("export type " + type + " = " + [...new Set(item.values)].map(stringLiteral).join(" | ") + ";", "");
  }
  for (const table of model.tables) {
    const typeName = tableNames.get(table);
    lines.push("export interface " + typeName + " {");
    const rows = table.fields.map((field) => {
      let type = field.type === "enum" || field.type === "set"
        ? (field.enumDefinition && enumNames.get(field.enumDefinition) || field.values.map(stringLiteral).join(" | ") || "string")
        : scalar[field.type];
      if (field.type === "set" && kysely && (model.dialect === "mysql" || model.dialect === "mariadb")) type = "string";
      else if (field.type === "set") type = "Array<" + type + ">";
      for (let dimension = 0; dimension < field.dimensions; dimension++) type = "Array<" + type + ">";
      if (field.nullable && type !== "unknown") type += " | null";
      if (field.type === "other") model.warn("Column type is unknown to TypeScript: " + fieldLabel(table, field));
      const generated = field.generated || field.defaultValue !== undefined;
      return { field, type, generated };
    });
    for (const { field, type, generated } of rows) {
      if (kysely && generated) hasGenerated = true;
      lines.push("  " + stringLiteral(field.source.name) + ": " + (kysely && generated ? "Generated<" + type + ">" : type) + ";");
    }
    lines.push("}", "");
    if (!kysely) {
      lines.push("export interface " + name("New " + typeName, "NewTable") + " {");
      for (const { field, type, generated } of rows) {
        lines.push("  " + stringLiteral(field.source.name) + (generated || field.nullable ? "?" : "") + ": " + type + ";");
      }
      lines.push("}", "");
    }
  }
  if (kysely) {
    if (hasGenerated) lines.unshift('import type { Generated } from "kysely";', "");
    lines.push("export interface Database {");
    for (const table of model.tables) {
      lines.push("  " + stringLiteral(qualifiedName(table)) + ": " + tableNames.get(table) + ";");
      if (table.source.name.includes(".") || table.schema?.includes(".")) {
        model.warn("Kysely can interpret dots in identifiers as qualification: " + qualifiedName(table));
      }
    }
    lines.push("}");
  }
  if (model.tables.some((table) => table.fields.some((field: ExportField) => field.type === "bigint" || field.type === "decimal"))) {
    model.warn("Exact numeric values are typed as strings or bigints. Match the runtime driver configuration.");
  }
  if (model.relations.length || model.tables.some((table) => table.primary.length || table.indexes.length
    || table.fields.some((field) => field.source.check || field.source.unique))) {
    model.warn("Type declarations describe rows and inserts without encoding relational constraints.");
  }
  return lines.join("\n").trimEnd() + "\n";
}
