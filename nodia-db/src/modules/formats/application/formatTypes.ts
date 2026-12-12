import type { DiagramDocument } from "../../library/domain/document";
import { sqlDialects, sqlInputByteLimit, type SqlDialect } from "../sql/types";

export { sqlDialects, type SqlDialect };
export type ImportFormat = "json" | "dbml" | "sql";

export type ImportProblem = {
  code: "empty" | "size" | "encoding" | "file" | "syntax" | "structure" | "worker";
  line?: number;
  column?: number;
  detail?: string;
};

export type ImportResult =
  | { ok: true; document: DiagramDocument; warnings: readonly string[] }
  | { ok: false; problem: ImportProblem };

export const importByteLimits: Record<ImportFormat, number> = {
  json: 8 * 1024 * 1024,
  dbml: 2 * 1024 * 1024,
  sql: sqlInputByteLimit,
};

export function isSqlDialect(value: string): value is SqlDialect {
  return sqlDialects.some((dialect) => dialect === value);
}
