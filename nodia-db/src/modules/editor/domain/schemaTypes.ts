import {
  stableDiagramJson,
  type DiagramDocument, type DiagramEnum, type DiagramType, type LegacyJsonObject,
} from "../../library/domain/document";
import { baseDataType, getDialect, isKnownDataType, type EditorDomainOptions } from "./dialects";
import { editorError } from "./editorError";
import { nameKey, requireName, requireUniqueName } from "./schemaUtils";
import { withContent } from "./tables";

type TypeKind = "types" | "enums";

function typeReferences(value: DiagramType): string[] {
  const result = value.fields.flatMap(({ type }) => typeof type === "string" ? [type] : []);
  if (typeof value.baseType === "string") result.push(value.baseType);
  return result;
}

function sameType(value: string, name: string) {
  return baseDataType(value) === baseDataType(name);
}

function renameReferences(document: DiagramDocument, from: string, to: string): DiagramDocument {
  const rename = (type: string) => sameType(type, from) ? to + (type.match(/(?:\s*\[\s*\])+$/)?.[0] ?? "") : type;
  const tables = document.content.tables.map((table) => {
    let changed = false;
    const fields = table.fields.map((field) => {
      const type = rename(field.type);
      if (type === field.type) return field;
      changed = true;
      return { ...field, type };
    });
    return changed ? { ...table, fields } : table;
  });
  const types = document.content.types.map((item) => {
    const fields = item.fields.map((field) => typeof field.type === "string" && sameType(field.type, from)
      ? { ...field, type: rename(field.type) } : field);
    if (typeof item.baseType === "string" && sameType(item.baseType, from)) {
      return { ...item, baseType: rename(item.baseType), fields };
    }
    return { ...item, fields };
  });
  return withContent(document, { tables, types });
}

function checkUnused(document: DiagramDocument, name: string) {
  if (document.content.tables.some((table) => table.fields.some((field) => sameType(field.type, name)))
    || document.content.types.some((item) => !sameType(item.name, name) && typeReferences(item).some((type) => sameType(type, name)))) {
    editorError("in-use", name);
  }
}

function validateTypeName(document: DiagramDocument, kind: TypeKind, name: string, previousName?: string) {
  const profile = getDialect(document.database);
  if (profile.types.some((type) => sameType(type, name))) editorError("duplicate-name", name);
  const remaining = [
    ...document.content.types.filter((type) => kind !== "types" || nameKey(type.name) !== nameKey(previousName ?? "")),
    ...document.content.enums.filter((item) => kind !== "enums" || nameKey(item.name) !== nameKey(previousName ?? "")),
  ];
  requireUniqueName(name, remaining);
}

function validateType(document: DiagramDocument, value: DiagramType, options: EditorDomainOptions) {
  if (value.kind === "domain") {
    if (getDialect(document.database).id !== "postgresql") editorError("unsupported-feature", "domain");
    if (typeof value.baseType !== "string" || !isKnownDataType(document, value.baseType, options)) {
      editorError("invalid-type");
    }
  } else {
    if (!value.fields.length) editorError("invalid-value");
    const seen = new Set<string>();
    for (const field of value.fields) {
      if (typeof field.name !== "string") editorError("invalid-name");
      const name = nameKey(requireName(field.name));
      if (seen.has(name)) editorError("duplicate-name", name);
      seen.add(name);
      if (typeof field.type !== "string" || !isKnownDataType(document, field.type, options)) editorError("invalid-type");
    }
  }
  const known = new Map(document.content.types.map((item) => [baseDataType(item.name), item]));
  const name = baseDataType(value.name);
  const traversal = typeReferences(value).map(baseDataType);
  const visited = new Set<string>();
  for (let cursor = 0; cursor < traversal.length; cursor++) {
    const type = traversal[cursor];
    if (type === name) editorError("invalid-reference", value.name);
    if (visited.has(type)) continue;
    visited.add(type);
    const item = known.get(type);
    if (item) traversal.push(...typeReferences(item).map(baseDataType));
  }
}

function saveNamed<T extends { readonly name: string } & LegacyJsonObject>(
  items: readonly T[], value: T, previousName: string | undefined,
): readonly T[] {
  const index = items.findIndex((item) => nameKey(item.name) === nameKey(previousName ?? value.name));
  if (index < 0) {
    if (previousName !== undefined) editorError("missing-entity");
    return [...items, value];
  }
  const next = { ...items[index], ...value };
  return stableDiagramJson(next) === stableDiagramJson(items[index]) ? items : items.with(index, next);
}

export function saveType(
  document: DiagramDocument, value: DiagramType, previousName: string | undefined, options: EditorDomainOptions,
): DiagramDocument {
  if (!getDialect(document.database).hasTypes) editorError("unsupported-feature", "type");
  const name = requireName(value.name);
  const previous = previousName ?? document.content.types.find((item) => nameKey(item.name) === nameKey(name))?.name;
  validateTypeName(document, "types", name, previous);
  const next = { ...value, name };
  validateType(document, next, options);
  const updated = withContent(document, { types: saveNamed(document.content.types, next, previous) });
  return previous !== undefined && previous !== name ? renameReferences(updated, previous, name) : updated;
}

export function saveEnum(document: DiagramDocument, value: DiagramEnum, previousName?: string): DiagramDocument {
  if (!getDialect(document.database).hasEnums) editorError("unsupported-feature", "enum");
  const name = requireName(value.name);
  const previous = previousName ?? document.content.enums.find((item) => nameKey(item.name) === nameKey(name))?.name;
  validateTypeName(document, "enums", name, previous);
  if (!value.values.length || new Set(value.values).size !== value.values.length) editorError("invalid-value", "enum");
  const updated = withContent(document, { enums: saveNamed(document.content.enums, { ...value, name }, previous) });
  return previous !== undefined && previous !== name ? renameReferences(updated, previous, name) : updated;
}

export function removeNamedType(document: DiagramDocument, kind: TypeKind, name: string): DiagramDocument {
  const existing = document.content[kind];
  if (!existing.some((record) => nameKey(record.name) === nameKey(name))) editorError("missing-entity");
  checkUnused(document, name);
  if (kind === "types") return withContent(document, { types: document.content.types.filter((item) => nameKey(item.name) !== nameKey(name)) });
  return withContent(document, { enums: document.content.enums.filter((item) => nameKey(item.name) !== nameKey(name)) });
}
