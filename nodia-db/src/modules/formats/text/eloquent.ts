import { foreignKey, names, oneLine, qualifiedName, type ExportField, type ExportModel } from "./model";

function phpString(value: string) {
  return "'" + value.replaceAll("\\", "\\\\").replaceAll("'", "\\'") + "'";
}

function cast(field: ExportField) {
  if (field.dimensions || field.type === "set") return undefined;
  switch (field.type) {
    case "integer": return "integer";
    case "decimal": return "decimal:" + (field.args[1] ?? 0);
    case "float": return "float";
    case "boolean": return "boolean";
    case "json": return "array";
    case "date": return "date";
    case "timestamp": return "datetime";
    default: return undefined;
  }
}

export function eloquent(model: ExportModel) {
  const allocateClass = names("pascal", ["Model", "Authenticatable", "Relation"]);
  const entities = new Map(model.tables.map((table) => {
    const members = names("camel", ["getKey", "getAttribute", "getTable", "hasOne", "hasMany", "belongsTo", "save", "delete", "update", "newQuery", "attributes", "casts",
      ...table.fields.map((field) => field.source.name)]);
    return [table, { name: allocateClass(table.source.name, "Record"), members, methods: [] as string[], usable: table.primary.length === 1 }] as const;
  }));
  for (const relation of model.relations) {
    const { child, parent, local, remote } = foreignKey(relation);
    const from = entities.get(child);
    const to = entities.get(parent);
    if (relation.source.cardinality === "many_to_many" || local.length !== 1 || !from?.usable || !to?.usable) {
      model.warn("Eloquent omits a relationship requiring a composite key or junction table: " + oneLine(relation.source.name));
      continue;
    }
    const one = relation.source.cardinality === "one_to_one";
    const owned = [to.name + "::class", phpString(local[0].source.name), phpString(remote[0].source.name)];
    const inverse = [from.name + "::class", phpString(local[0].source.name), phpString(remote[0].source.name)];
    from.methods.push([
      "    public function " + from.members(parent.source.name, "referencedRecord") + "()",
      "    {", "        return $this->belongsTo(" + owned.join(", ") + ");", "    }",
    ].join("\n"));
    to.methods.push([
      "    public function " + to.members(child.source.name + (one ? "" : " records"), "referringRecords") + "()",
      "    {", "        return $this->" + (one ? "hasOne" : "hasMany") + "(" + inverse.join(", ") + ");", "    }",
    ].join("\n"));
  }
  const header = ["<?php", "", "namespace App\\Models;", "", "use Illuminate\\Database\\Eloquent\\Model;"].join("\n");
  const bodies: string[] = [];
  for (const [table, entity] of entities) {
    if (!entity.usable) model.warn("Eloquent emits an abstract model for a table without one usable primary key: " + oneLine(qualifiedName(table)));
    if (table.source.name.includes(".") || table.schema?.includes(".")) {
      model.warn("Eloquent can interpret dots in identifiers as qualification: " + oneLine(qualifiedName(table)));
    }
    const primary = entity.usable ? table.primary[0] : undefined;
    const body = [(entity.usable ? "" : "abstract ") + "class " + entity.name + " extends Model", "{",
      "    protected $table = " + phpString(qualifiedName(table)) + ";", "    public $timestamps = false;"];
    if (primary) body.push(
      "    protected $primaryKey = " + phpString(primary.source.name) + ";",
      "    protected $keyType = " + phpString(primary.type === "integer" ? "int" : "string") + ";",
      "    public $incrementing = " + primary.generated + ";",
    );
    const casts = table.fields.flatMap((field) => {
      const value = cast(field);
      return value ? ["        " + phpString(field.source.name) + " => " + phpString(value) + ","] : [];
    });
    if (casts.length) body.push("", "    protected $casts = [", ...casts, "    ];");
    if (entity.methods.length) body.push("", entity.methods.join("\n\n"));
    body.push("}");
    bodies.push(body.join("\n"));
  }
  if (model.tables.length) model.warn("Eloquent models use existing tables. Defaults, checks and indexes belong to migrations.");
  return [header, ...bodies].join("\n\n") + "\n";
}
