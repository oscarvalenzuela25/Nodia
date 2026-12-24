import { z } from "zod";
import { safeCanvasColor } from "../../domain/diagramColor";

export const schemaName = z.string().trim().min(1).max(120);

export function isColorDraft(value: string, original?: string) {
  // Keep imported values intact when the user edits other fields.
  return value === original || value === "" || safeCanvasColor(value) !== undefined;
}

export const colorDraft = (original: string) => z.string().refine((value) => isColorDraft(value, original));
