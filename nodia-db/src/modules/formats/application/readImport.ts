import { startDbmlParse } from "../../editor/dbml/parseJob";
import { reconcileDbml } from "../../editor/dbml/reconcileDbml";
import { createEmptyDiagram } from "../../library/domain/document";
import { importByteLimits, type ImportFormat, type ImportProblem, type ImportResult, type SqlDialect } from "./formatTypes";
import { workerJob } from "./workerJob";

interface Source {
  text?: string;
  file?: File;
}

type ReadResult = { ok: true; text: string } | { ok: false; problem: ImportProblem };

async function readSource(source: Source, limit: number, signal: AbortSignal): Promise<ReadResult> {
  let text = source.text ?? "";
  const { file } = source;
  if (file) {
    if (file.size > limit) return { ok: false, problem: { code: "size" } };
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return { ok: false, problem: { code: "file" } };
    }
    signal.throwIfAborted();
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return { ok: false, problem: { code: "encoding" } };
    }
  }
  if (text.length > limit || (!file && new TextEncoder().encode(text).byteLength > limit)) {
    return { ok: false, problem: { code: "size" } };
  }
  return text.trim() ? { ok: true, text } : { ok: false, problem: { code: "empty" } };
}

export interface SqlImportRequest {
  text: string;
  database: SqlDialect;
  name: string;
}

async function parseDbml(text: string, name: string, database: string, signal: AbortSignal): Promise<ImportResult> {
  const work = startDbmlParse(text);
  signal.addEventListener("abort", work.cancel, { once: true });
  try {
    const result = await work.result;
    signal.throwIfAborted();
    if (!result) return { ok: false, problem: { code: "worker" } };
    const base = createEmptyDiagram({ id: crypto.randomUUID(), name, database, fitOnOpen: true });
    const reconciled = result.ok ? reconcileDbml(base, result.projection, { useImportedIds: true }) : result;
    if (reconciled.ok) return { ok: true, document: reconciled.document, warnings: [] };
    const first = reconciled.problems[0];
    return { ok: false, problem: {
      code: first.code === "worker" ? "worker" : first.code === "limit" ? "size" : "syntax",
      line: first.line, column: first.column, detail: first.detail,
    } };
  } finally {
    signal.removeEventListener("abort", work.cancel);
  }
}

export async function readImport(
  format: ImportFormat, source: Source, sqlDatabase: SqlDialect, dbmlDatabase: string,
  fallbackName: string, signal: AbortSignal,
): Promise<ImportResult> {
  try {
    const read = await readSource(source, importByteLimits[format], signal);
    signal.throwIfAborted();
    if (!read.ok) return read;
    const name = source.file?.name.replace(/\.[^.]+$/, "").trim() || fallbackName;
    switch (format) {
      case "dbml": return await parseDbml(read.text, name, dbmlDatabase, signal);
      case "json": return await workerJob<{ text: string; name: string }, ImportResult>(
        () => new Worker(new URL("./readJson.worker.ts", import.meta.url), { type: "module" }),
        { text: read.text, name }, signal,
      );
      case "sql": return await workerJob<SqlImportRequest, ImportResult>(
        () => new Worker(new URL("./readSql.worker.ts", import.meta.url), { type: "module" }),
        { text: read.text, database: sqlDatabase, name }, signal,
      );
    }
  } catch (error) {
    if (signal.aborted) throw error;
    return { ok: false, problem: { code: "worker" } };
  }
}
