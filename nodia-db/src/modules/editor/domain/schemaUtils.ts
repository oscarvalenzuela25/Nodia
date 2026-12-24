import type { DiagramEntityId, LegacyJsonObject, LegacyJsonValue } from "../../library/domain/document";
import { isControlCharacter } from "../../library/domain/text";
import { editorError } from "./editorError";

export type Position = { readonly x: number; readonly y: number };

export function nameKey(value: string): string {
  return value.trim().toLowerCase();
}

export function requireName(value: string): string {
  const name = value.trim();
  if (!name || [...name].some(isControlCharacter)) editorError("invalid-name", value);
  return name;
}

export function requireUniqueName(name: string, records: readonly { readonly name: string }[]): void {
  if (hasName(name, records)) editorError("duplicate-name", name);
}

export function hasName(name: string, records: readonly { readonly name: string }[]): boolean {
  const key = nameKey(name);
  return records.some((record) => nameKey(record.name) === key);
}

export function isEntityId(value: unknown): value is DiagramEntityId {
  return (typeof value === "string" && value.trim() !== "") ||
    (typeof value === "number" && Number.isSafeInteger(value));
}

export function requireId(id: DiagramEntityId): void {
  if (!isEntityId(id)) editorError("invalid-value");
}

export function requirePosition({ x, y }: Position): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) editorError("invalid-position");
}

export function requireSize(value: number): void {
  if (!Number.isFinite(value) || value <= 0) editorError("invalid-size");
}

export function isJsonObject(value: LegacyJsonValue | undefined): value is LegacyJsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function replaceAt<T>(records: readonly T[], index: number, record: T): readonly T[] {
  return records[index] === record ? records : records.with(index, record);
}
