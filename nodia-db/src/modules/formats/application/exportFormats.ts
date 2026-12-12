import type { DiagramDocument } from "../../library/domain/document";
import type { TextExportFormat } from "../text";
import type { VisualFormat, VisualOptions } from "../visual/types";
import type { SqlDialect } from "./formatTypes";
import { workerJob } from "./workerJob";

export type ExportFormat = "json" | "dbml" | "sql" | TextExportFormat | VisualFormat;
export const exportFormats = {
  sql: { group: "schema", label: "SQL", extension: "sql", mime: "text/plain;charset=utf-8" },
  json: { group: "schema", label: "JSON", extension: "json", mime: "application/json;charset=utf-8" },
  dbml: { group: "schema", label: "DBML", extension: "dbml", mime: "text/plain;charset=utf-8" },
  mermaid: { group: "docs", label: "Mermaid", extension: "md", mime: "text/markdown;charset=utf-8" },
  markdown: { group: "docs", label: "Markdown", extension: "md", mime: "text/markdown;charset=utf-8" },
  svg: { group: "visual", label: "SVG", extension: "svg", mime: "image/svg+xml" },
  png: { group: "visual", label: "PNG", extension: "png", mime: "image/png" },
  jpeg: { group: "visual", label: "JPEG", extension: "jpeg", mime: "image/jpeg" },
  pdf: { group: "visual", label: "PDF", extension: "pdf", mime: "application/pdf" },
  prisma: { group: "code", label: "Prisma", extension: "prisma", mime: "text/plain;charset=utf-8" },
  drizzle: { group: "code", label: "Drizzle", extension: "ts", mime: "text/plain;charset=utf-8" },
  typescript: { group: "code", label: "TypeScript", extension: "ts", mime: "text/plain;charset=utf-8" },
  typeorm: { group: "code", label: "TypeORM", extension: "ts", mime: "text/plain;charset=utf-8" },
  eloquent: { group: "code", label: "Laravel Eloquent", extension: "php", mime: "text/plain;charset=utf-8" },
  django: { group: "code", label: "Django", extension: "py", mime: "text/plain;charset=utf-8" },
  sqlalchemy: { group: "code", label: "SQLAlchemy", extension: "py", mime: "text/plain;charset=utf-8" },
  kysely: { group: "code", label: "Kysely", extension: "ts", mime: "text/plain;charset=utf-8" },
} as const satisfies Record<ExportFormat, { group: string; label: string; extension: string; mime: string }>;

export type TextOutput = { text: string; warnings: readonly string[] };

export async function prepareExport(
  document: DiagramDocument, format: ExportFormat, dialect: SqlDialect, visual: VisualOptions, signal: AbortSignal,
): Promise<{ blob: Blob; text?: string; warnings: readonly string[] }> {
  const info = exportFormats[format];
  if (info.group === "visual") {
    const { generateDiagramVisual } = await import("../visual");
    signal.throwIfAborted();
    const blob = await generateDiagramVisual(document, format as VisualFormat, visual);
    signal.throwIfAborted();
    return { blob, warnings: [] };
  }

  let output: TextOutput;
  switch (format) {
    case "sql":
      output = await workerJob<{ document: DiagramDocument; dialect: SqlDialect }, TextOutput>(
        () => new Worker(new URL("./writeSql.worker.ts", import.meta.url), { type: "module" }),
        { document, dialect }, signal,
      );
      break;
    case "json":
    case "dbml":
      output = await workerJob<{ document: DiagramDocument; format: "json" | "dbml" }, TextOutput>(
        () => new Worker(new URL("./writeInterchange.worker.ts", import.meta.url), { type: "module" }),
        { document, format }, signal,
      );
      break;
    default:
      output = await workerJob<{ document: DiagramDocument; format: TextExportFormat }, TextOutput>(
        () => new Worker(new URL("./writeText.worker.ts", import.meta.url), { type: "module" }),
        { document, format: format as TextExportFormat }, signal,
      );
  }
  if (output.text.length > 8 * 1024 * 1024 || new TextEncoder().encode(output.text).byteLength > 8 * 1024 * 1024) {
    throw new RangeError("Export exceeds 8 MiB");
  }
  return { blob: new Blob([output.text], { type: info.mime }), text: output.text, warnings: output.warnings };
}

export type { VisualOptions } from "../visual/types";
