import { buildViewQuery } from "../../editor/domain/views";
import { foreignKey, oneLine, qualifiedName, sqlDefault, sqlType, type ExportModel } from "./model";

const cardinality = {
  one_to_one: "||--||", one_to_many: "||--o{", many_to_one: "}o--||", many_to_many: "}o--o{",
};

function mermaidLabel(text: string) {
  return oneLine(text).replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("`", "&#96;");
}

function mermaidWord(text: string, fallback: string) {
  const token = text.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^A-Za-z0-9_()[\]-]+/g, "_");
  return /^[A-Za-z]/.test(token) ? token : fallback + token;
}

export function mermaid(model: ExportModel, reportLosses = true) {
  const ids = new Map(model.tables.map((table, index) => [table, "table" + (index + 1)]));
  const foreign = new Set(model.relations.filter((link) => link.source.cardinality !== "many_to_many")
    .flatMap((link) => foreignKey(link).local));
  const lines = ["erDiagram"];
  for (const table of model.tables) {
    const header = "  " + ids.get(table) + '["' + mermaidLabel(qualifiedName(table)) + '"]';
    if (!table.fields.length) {
      lines.push(header);
      continue;
    }
    lines.push(header + " {");
    const used = new Set<string>();
    for (const field of table.fields) {
      const raw = field.source;
      const sourceType = sqlType(field);
      const type = mermaidWord(sourceType, "type");
      const token = mermaidWord(raw.name, "field");
      const base = /^(?:PK|FK|UK)$/i.test(token) ? "column_" + token : token;
      let name = base;
      for (let count = 2; used.has(name); count++) name = base + "_" + count;
      used.add(name);
      const keys = [raw.primary && "PK", foreign.has(field) && "FK", raw.unique && "UK"].filter(Boolean);
      const description = [
        name !== raw.name && "SQL name: " + raw.name, type !== sourceType && "SQL type: " + sourceType, raw.comment,
      ].filter(Boolean);
      const comment = description.length ? ' "' + mermaidLabel(description.join(" · ")) + '"' : "";
      lines.push("    " + type + " " + name + (keys.length ? " " + keys.join(", ") : "") + comment);
    }
    lines.push("  }");
  }
  for (const relation of model.relations) {
    const marker = cardinality[relation.source.cardinality as keyof typeof cardinality];
    if (!marker) {
      model.warn("Unknown Mermaid cardinality: " + oneLine(relation.source.name));
      continue;
    }
    const text = mermaidLabel(relation.source.name || "references");
    lines.push("  " + ids.get(relation.start) + " " + marker + " " + ids.get(relation.end) + ' : "' + text + '"');
  }
  if (reportLosses) {
    if (model.relations.some((link) => link.left.length > 1)) model.warn("Mermaid shows composite relationships without encoding individual column pairs.");
    if (model.tables.some((table) => table.indexes.length || table.fields.some((field) => field.defaultValue || field.source.check))) {
      model.warn("Mermaid omits defaults, checks and index definitions.");
    }
    const { views, enums, types, notes, areas } = model.document.content;
    if (views.length || enums.length || types.length || notes.length || areas.length) {
      model.warn("Mermaid describes the tables and links. Standalone views, types, enumerations, notes and areas are outside the diagram.");
    }
  }
  return lines.join("\n") + "\n";
}

function markdownText(text: string) {
  return oneLine(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/[\\`*_{}[\]#+!~]/g, "\\$&").replace(/^-/g, "\\-").replaceAll("|", "&#124;");
}

function row(values: readonly string[]) {
  return "| " + values.map(markdownText).join(" | ") + " |";
}

function grid(columns: readonly string[], rows: readonly (readonly string[])[]) {
  return [row(columns), "| " + columns.map(() => "---").join(" | ") + " |", ...rows.map(row)].join("\n");
}

function fence(language: string, value: string) {
  const longest = (value.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 2);
  const delimiter = "`".repeat(longest + 1);
  return delimiter + language + "\n" + value.trimEnd() + "\n" + delimiter;
}

export function markdown(model: ExportModel) {
  const { document } = model;
  const sections = ["# " + markdownText(document.name || "Database documentation"), "**Database:** " + markdownText(document.database)];
  if (model.tables.length) sections.push("## Tables");
  for (const table of model.tables) {
    const title = ["### " + markdownText(qualifiedName(table))];
    if (table.source.comment) title.push(markdownText(table.source.comment));
    const columns = table.fields.map((field) => {
      const raw = field.source;
      const flags = [raw.primary && "PK", raw.unique && "Unique", !field.nullable && "Not null", field.generated && "Generated"].filter(Boolean);
      return [raw.name, sqlType(field), flags.join(", "), sqlDefault(field) ?? "", raw.check, raw.comment];
    });
    if (columns.length) title.push(grid(["Column", "Type", "Constraints", "Default", "Check", "Comment"], columns));
    if (table.primary.length) title.push("**Primary key:** " + table.primary.map((field) => markdownText(field.source.name)).join(", "));
    if (table.indexes.length) title.push(grid(["Index", "Columns", "Unique"], table.indexes.map((index) => [
      index.name, index.fields.map((field) => field.source.name).join(", "), index.unique ? "Yes" : "",
    ])));
    if (table.source.inherits?.length) title.push("**Inherits:** " + table.source.inherits.map(markdownText).join(", "));
    sections.push(title.join("\n\n"));
  }
  if (model.relations.length) sections.push("## Relationships", grid(
    ["Relationship", "From", "To", "Cardinality", "On update", "On delete"],
    model.relations.map((link) => [
      link.source.name,
      qualifiedName(link.start) + " (" + link.left.map((field) => field.source.name).join(", ") + ")",
      qualifiedName(link.end) + " (" + link.right.map((field) => field.source.name).join(", ") + ")",
      link.source.cardinality, link.source.updateConstraint, link.source.deleteConstraint,
    ]),
  ));
  const { views, types, enums, notes, areas } = document.content;
  if (enums.length) sections.push("## Enumerations", grid(["Name", "Values"], enums.map((entry) => [entry.name, entry.values.join(", ")])));
  if (types.length) {
    sections.push("## Types", ...types.map((item) => [
      "### " + markdownText(item.name),
      typeof item.comment === "string" && markdownText(item.comment),
      typeof item.baseType === "string" && "**Base type:** " + markdownText(item.baseType),
      item.fields.length && grid(["Name", "Type"], item.fields.map((field) => [String(field.name ?? ""), String(field.type ?? "")])),
    ].filter(Boolean).join("\n\n")));
  }
  if (views.length) {
    sections.push("## Views");
    for (const view of views) {
      const result = buildViewQuery(view, document.content.tables, model.dialect);
      if (result.issues.length) model.warn("Invalid query for view: " + oneLine(view.name));
      sections.push([
        "### " + markdownText(view.name) + (view.materialized === true ? " (materialized)" : ""),
        typeof view.comment === "string" && markdownText(view.comment),
        result.sql && !result.issues.length && fence("sql", result.sql),
      ].filter(Boolean).join("\n\n"));
    }
  }
  if (notes.length) sections.push("## Notes", ...notes.map((note) => [
    "### " + markdownText(note.title), note.content.split(/\r?\n/).map(markdownText).join("\n"),
  ].join("\n\n")));
  if (areas.length) sections.push("## Areas", ...areas.map((area) => "- " + markdownText(area.name)));
  if (model.tables.length) sections.push("## Diagram", fence("mermaid", mermaid(model, false)));
  return sections.join("\n\n") + "\n";
}
