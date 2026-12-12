import type { DiagramDocument } from "../../library/domain/document";
import { markdown, mermaid } from "./documentation";
import { drizzle } from "./drizzle";
import { eloquent } from "./eloquent";
import { exportModel, type ExportModel } from "./model";
import { prisma } from "./prisma";
import { django, sqlalchemy } from "./python";
import { typeorm } from "./typeorm";
import { typescript } from "./typescript";

export type TextExportFormat = "mermaid" | "markdown" | "prisma" | "drizzle" | "typescript"
  | "typeorm" | "eloquent" | "django" | "sqlalchemy" | "kysely";

const exporters: Record<TextExportFormat, (model: ExportModel) => string> = {
  mermaid, markdown, prisma, drizzle, typeorm, eloquent, django, sqlalchemy,
  typescript: (model) => typescript(model, false),
  kysely: (model) => typescript(model, true),
};

export function generateTextExport(document: DiagramDocument, format: TextExportFormat): { text: string; warnings: readonly string[] } {
  const warnings = new Set<string>();
  const model = exportModel(document, (message) => warnings.add(message));
  if (format !== "mermaid" && format !== "markdown") {
    const { views, types, enums, notes, areas, tables } = document.content;
    if (views.length) model.warn("Standalone views are only included in the Markdown, SQL and JSON outputs.");
    if (notes.length || areas.length) model.warn("Notes and canvas areas are outside the code export.");
    if (types.length) model.warn("Standalone database types and domains are outside the code export.");
    if (enums.length && !["prisma", "drizzle", "typescript", "kysely"].includes(format)) {
      model.warn("Standalone enumerations appear only when mapped by a column.");
    }
    if (tables.some((table) => table.inherits?.length)) model.warn("Database table inheritance requires a separate migration.");
  }
  return { text: exporters[format](model), warnings: [...warnings] };
}
