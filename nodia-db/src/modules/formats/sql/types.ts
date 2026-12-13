import type { DiagramContent } from "../../library/domain/document";

export const sqlDialects = ["postgresql", "mysql", "mariadb", "sqlite", "transactsql", "oraclesql"] as const;
export type SqlDialect = typeof sqlDialects[number];

export type SqlImportResult =
  | { readonly ok: true; readonly content: DiagramContent; readonly warnings: readonly string[] }
  | { readonly ok: false; readonly line: number; readonly column: number; readonly message: string };

export type SqlExportResult = { readonly text: string; readonly warnings: readonly string[] };

export function isMysqlDialect(dialect: SqlDialect): boolean {
  return dialect === "mysql" || dialect === "mariadb";
}

export const sqlInputByteLimit = 2 * 1024 * 1024;
