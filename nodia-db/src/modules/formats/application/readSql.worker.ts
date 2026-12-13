import { createEmptyDiagram } from "../../library/domain/document";
import { parseSql } from "../sql";
import type { ImportResult } from "./formatTypes";
import type { SqlImportRequest } from "./readImport";

self.onmessage = ({ data }: MessageEvent<SqlImportRequest>) => {
  const parsed = parseSql(data.text, data.database);
  const result: ImportResult = parsed.ok ? {
    ok: true,
    document: {
      ...createEmptyDiagram({ id: crypto.randomUUID(), name: data.name, database: data.database, fitOnOpen: true }),
      content: parsed.content,
    },
    warnings: parsed.warnings,
  } : {
    ok: false,
    problem: { code: "syntax", line: parsed.line, column: parsed.column, detail: parsed.message },
  };
  self.postMessage(result);
};
