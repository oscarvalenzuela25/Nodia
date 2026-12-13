import { decodeLegacyDocument, LegacyDocumentError } from "../../library/legacy/documentCodec";
import type { ImportProblem, ImportResult } from "./formatTypes";

function jsonSyntax(text: string, error: unknown): ImportProblem {
  const detail = error instanceof SyntaxError ? error.message : undefined;
  const lineAndColumn = detail?.match(/\bline (\d+)[,\s]+column (\d+)/i);
  if (lineAndColumn) return { code: "syntax", line: Number(lineAndColumn[1]), column: Number(lineAndColumn[2]), detail };
  const offset = detail?.match(/\bposition (\d+)/i);
  if (offset) {
    const prefix = text.slice(0, Number(offset[1]));
    const lines = prefix.split(/\r\n|\r|\n/);
    return { code: "syntax", line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1, detail };
  }
  return { code: "syntax", detail };
}

export function parseImportedJson(text: string, fallbackName: string): ImportResult {
  let input: unknown;
  try {
    input = JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    return { ok: false, problem: jsonSyntax(text, error) };
  }
  try {
    const document = decodeLegacyDocument(input, { fallbackName });
    return { ok: true, document, warnings: [] };
  } catch (error) {
    return { ok: false, problem: {
      code: "structure",
      detail: error instanceof LegacyDocumentError ? error.path : undefined,
    } };
  }
}
