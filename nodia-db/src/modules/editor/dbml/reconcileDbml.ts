import {
  stableDiagramJson, type DiagramDocument, type DiagramEntityId, type DiagramEnum,
  type DiagramField, type DiagramIndex, type DiagramRelationship, type DiagramTable,
  type DiagramUniqueConstraint, type LegacyJsonObject, type LegacyJsonValue, type RelationshipFields,
} from "../../library/domain/document";
import { dbmlBacktick, defaultForDbml, schemaOf } from "./projectDbml";
import {
  dbmlStart, qualifiedKey, type DbmlField, type DbmlIndex, type DbmlProblem,
  type DbmlProjection, type DbmlRelationship, type DbmlSite,
} from "./types";

type Review =
  | { ok: true; document: DiagramDocument; removed: number }
  | { ok: false; problems: DbmlProblem[] };

class ReconciliationError extends Error {
  readonly problem: DbmlProblem;
  constructor(problem: DbmlProblem) {
    super(problem.code);
    this.problem = problem;
  }
}

function invalid(code: DbmlProblem["code"], site: DbmlSite, detail?: string): never {
  throw new ReconciliationError({ ...site, code, detail });
}

type MatchHint = { id?: DiagramEntityId; site: DbmlSite };

function matcher<T extends { id: DiagramEntityId }, Draft extends MatchHint>(
  current: readonly T[],
  draft: readonly Draft[],
  nameOfCurrent: (item: T) => string,
  nameOfDraft: (item: Draft) => string,
) {
  const oldIds = new Map(current.map((item) => [item.id, item]));
  const oldNames = new Map<string, T | null>();
  for (const item of current) {
    const key = nameOfCurrent(item);
    oldNames.set(key, oldNames.has(key) ? null : item);
  }
  const reserved = new Set(draft.map(({ id }) => id));
  const used = new Set<DiagramEntityId>();
  return (item: Draft): T | undefined => {
    const byId = item.id === undefined ? undefined : oldIds.get(item.id);
    const byName = oldNames.get(nameOfDraft(item));
    const match = byId ?? (byName && !reserved.has(byName.id) ? byName : undefined);
    if (!match) return undefined;
    if (used.has(match.id)) invalid("identity", item.site);
    used.add(match.id);
    return match;
  };
}

function schemaProperties(old: LegacyJsonObject | undefined, key: string, next: string | null) {
  if (!next && old?.[key] !== undefined) return { [key]: null };
  return next ? { [key]: next } : {};
}

function mergeField(
  field: DbmlField, base: DiagramField | undefined, inline: readonly string[] | undefined, useImportedIds: boolean,
): DiagramField {
  const { size, values, dbmlDefaultType, ...prior } = (base ?? {}) as Partial<DiagramField>;
  const originalDefault = base?.default;
  const renderedDefault = originalDefault === undefined ? "" : defaultForDbml(originalDefault, dbmlDefaultType);
  const previousKind = dbmlDefaultType ?? (originalDefault === ""
    ? null
    : renderedDefault.startsWith("'") ? "string"
    : renderedDefault.startsWith(dbmlBacktick) || renderedDefault.toLowerCase() === "null" ? "expression"
    : /^(?:true|false)$/i.test(renderedDefault) ? "boolean" : "number");
  const sameDefault = originalDefault !== undefined && String(field.default) === String(originalDefault)
    && field.defaultKind === previousKind;
  const nextDefaultKind = sameDefault ? dbmlDefaultType
    : field.defaultKind === "string" || field.defaultKind === "expression" ? field.defaultKind : undefined;
  const type = inline ? base?.type ?? "ENUM" : base?.type.toLowerCase() === field.type.toLowerCase() ? base.type : field.type.toUpperCase();
  return {
    ...prior,
    id: base?.id ?? (useImportedIds ? field.id : undefined) ?? crypto.randomUUID(),
    name: field.name,
    type,
    ...schemaProperties(base, "dbmlTypeSchema", field.typeSchema),
    ...(field.size !== null ? { size: String(size ?? "") === field.size ? size : field.size } : {}),
    ...(inline ? { values: inline } : values && base && !["ENUM", "SET"].includes(base.type.toUpperCase()) ? { values } : {}),
    default: sameDefault ? originalDefault : field.default,
    ...(nextDefaultKind !== undefined ? { dbmlDefaultType: nextDefaultKind } : {}),
    check: field.check,
    primary: field.primary,
    unique: field.unique,
    notNull: field.notNull,
    increment: field.increment,
    comment: field.comment,
  };
}

function mergeIndices(items: readonly DbmlIndex[], base: DiagramTable | undefined) {
  const indices: DiagramIndex[] = [];
  const uniqueConstraints: DiagramUniqueConstraint[] = [];
  const taken = new Set<DiagramUniqueConstraint>();
  for (const item of items) {
    const current = item.constraint ? base?.uniqueConstraints ?? [] : base?.indices ?? [];
    const byPosition = item.ordinal !== undefined ? current[item.ordinal] : undefined;
    const byName = item.name ? current.find((entry) => entry.name === item.name) : undefined;
    const previous = byPosition ?? byName ?? current.find((entry) => stableDiagramJson(entry.fields) === stableDiagramJson(item.fields));
    const existing = previous && !taken.has(previous) ? previous : undefined;
    if (existing) taken.add(existing);
    const next = { ...existing, name: item.name, fields: item.fields };
    if (item.constraint) uniqueConstraints.push(next);
    else indices.push({ ...next, unique: item.unique });
  }
  const removed = (base?.indices.length ?? 0) + (base?.uniqueConstraints?.length ?? 0) - taken.size;
  return {
    indices,
    ...(base?.uniqueConstraints || uniqueConstraints.length ? { uniqueConstraints } : {}),
    removed,
  };
}

function mergeRelationship(
  item: DbmlRelationship,
  prior: DiagramRelationship | undefined,
  tables: Map<string, DiagramTable>,
  useImportedIds: boolean,
): DiagramRelationship {
  const start = tables.get(qualifiedKey(item.start.name, item.start.schemaName));
  const end = tables.get(qualifiedKey(item.end.name, item.end.schemaName));
  if (!start || !end || !item.start.fields.length || item.end.fields.length !== item.start.fields.length) {
    return invalid("reference", item.site);
  }
  if (new Set(item.start.fields).size !== item.start.fields.length || new Set(item.end.fields).size !== item.end.fields.length) {
    return invalid("reference", item.site);
  }
  const leftFields = new Map(start.fields.map((field) => [field.name, field.id]));
  const rightFields = new Map(end.fields.map((field) => [field.name, field.id]));
  const buildPair = (name: string, index: number): RelationshipFields => {
    const startFieldId = leftFields.get(name);
    const endFieldId = rightFields.get(item.end.fields[index]);
    if (startFieldId === undefined || endFieldId === undefined) return invalid("reference", item.site);
    const previous = prior?.fields.find((pair) => pair.startFieldId === startFieldId && pair.endFieldId === endFieldId);
    return { ...previous, startFieldId, endFieldId };
  };
  const [first, ...rest] = item.start.fields.map(buildPair);
  return {
    ...prior,
    id: prior?.id ?? (useImportedIds ? item.id : undefined) ?? crypto.randomUUID(),
    name: item.name || prior?.name || `fk_${start.name}_${item.start.fields[0]}`,
    startTableId: start.id,
    endTableId: end.id,
    fields: [first, ...rest],
    cardinality: item.cardinality,
    deleteConstraint: item.deleteConstraint,
    updateConstraint: item.updateConstraint,
    ...(item.color ? { color: item.color } : {}),
  };
}

function asObject(value: LegacyJsonValue | undefined): LegacyJsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as LegacyJsonObject : undefined;
}

function protectViewDependencies(previous: DiagramDocument, tables: readonly DiagramTable[]) {
  const index = (items: readonly DiagramTable[]) => new Map(items.map((table) => [table.id, new Set(table.fields.map((field) => field.id))]));
  const before = index(previous.content.tables);
  const after = index(tables);
  const known = (map: ReturnType<typeof index>, table: LegacyJsonValue | undefined, field: LegacyJsonValue | undefined) => {
    if (typeof table !== "number" && typeof table !== "string") return false;
    const fields = map.get(table);
    if (field === undefined || field === null) return fields !== undefined;
    return (typeof field === "number" || typeof field === "string") && fields?.has(field) === true;
  };
  for (const view of previous.content.views) {
    const verify = (table: LegacyJsonValue | undefined, field?: LegacyJsonValue) => {
      if (known(before, table, field) && !known(after, table, field)) invalid("dependent", dbmlStart, view.name);
    };
    verify(view.baseTableId);
    for (const item of [...view.columns, ...view.conditions]) verify(item.tableId ?? view.baseTableId, item.fieldId);
    for (const join of view.joins) {
      verify(join.tableId);
      const on = asObject(join.on);
      if (on) {
        verify(on.leftTableId ?? view.baseTableId, on.leftFieldId);
        verify(join.tableId, on.rightFieldId);
      }
    }
  }
}

function mergeEnums(
  input: DbmlProjection,
  base: readonly DiagramEnum[],
  usedInline: Set<string>,
) {
  const byKey = new Map(base.map((item) => [qualifiedKey(item.name, schemaOf(item)), item]));
  const used = new Set<DiagramEnum>();
  const enums = input.enums
    .filter((item) => !usedInline.has(qualifiedKey(item.name, item.schemaName)))
    .map((item) => {
      const key = item.key ?? qualifiedKey(item.name, item.schemaName);
      const previous = byKey.get(key);
      if (previous && used.has(previous)) invalid("identity", item.site);
      if (previous) used.add(previous);
      return { ...previous, name: item.name, values: item.values, ...schemaProperties(previous, "schemaName", item.schemaName) };
    });
  return { enums, removed: base.length - used.size };
}

function requireDistinctMarkers(items: readonly MatchHint[]) {
  const ids = new Set<DiagramEntityId>();
  for (const item of items) {
    if (item.id === undefined) continue;
    if (ids.has(item.id)) invalid("identity", item.site);
    ids.add(item.id);
  }
}

export function reconcileDbml(previous: DiagramDocument, draft: DbmlProjection, { useImportedIds = false } = {}): Review {
  try {
    if (useImportedIds) {
      requireDistinctMarkers(draft.tables);
      requireDistinctMarkers(draft.relationships);
      for (const table of draft.tables) requireDistinctMarkers(table.fields);
    }
    const old = previous.content;
    const matchTable = matcher(old.tables, draft.tables, (item) => qualifiedKey(item.name, schemaOf(item)),
      (item) => qualifiedKey(item.name, item.schemaName));
    const tableBindings = new Map<string, DiagramTable>();
    const boundTables = new Map<DiagramEntityId, DiagramTable>();
    const markedInline = new Map(draft.enums.filter((item) => item.inline).map((item) => [qualifiedKey(item.name, item.schemaName), item]));
    const enumUses = new Map<string, number>();
    for (const table of draft.tables) for (const field of table.fields) {
      const key = qualifiedKey(field.type, field.typeSchema ?? table.schemaName);
      enumUses.set(key, (enumUses.get(key) ?? 0) + 1);
    }
    const usedInline = new Set<string>();
    let removed = 0;

    const tables = draft.tables.map((item, index): DiagramTable => {
      const base = matchTable(item);
      const id = base?.id ?? (useImportedIds ? item.id : undefined) ?? crypto.randomUUID();
      const matchField = matcher(base?.fields ?? [], item.fields, (field) => field.name, (field) => field.name);
      let retainedFields = 0;
      const fields = item.fields.map((field) => {
        const prior = matchField(field);
        if (prior) retainedFields += 1;
        const key = qualifiedKey(field.type, field.typeSchema ?? item.schemaName);
        const synthetic = markedInline.get(key);
        const fieldId = prior?.id ?? (useImportedIds ? field.id : undefined);
        const belongsToField = fieldId !== undefined && synthetic?.inline?.tableId === id
          && synthetic.inline.fieldId === fieldId && enumUses.get(key) === 1;
        if (belongsToField) usedInline.add(key);
        return mergeField(field, prior, belongsToField ? synthetic.values : undefined, useImportedIds);
      });
      const byName = new Map(fields.map(({ id, name }) => [name, id]));
      const primaryOrder = item.primaryColumns.map((name) => byName.get(name) ?? invalid("reference", item.site));
      const naturalOrder = fields.filter((field) => field.primary).map((field) => field.id);
      const hasDifferentPrimaryOrder = primaryOrder.length > 1 && primaryOrder.some((id, i) => id !== naturalOrder[i]);
      const { removed: droppedIndices, ...indexChanges } = mergeIndices(item.indices, base);
      removed += (base?.fields.length ?? 0) - retainedFields + droppedIndices;
      const next: DiagramTable & { dbmlPrimaryOrder?: DiagramEntityId[] } = {
        ...base,
        id,
        name: item.name,
        ...schemaProperties(base, "schemaName", item.schemaName),
        x: base?.x ?? 64 + (index % 4) * 260,
        y: base?.y ?? 64 + Math.floor(index / 4) * 220,
        color: item.color ?? base?.color ?? "#276579",
        fields,
        comment: item.comment,
        ...indexChanges,
      };
      if (hasDifferentPrimaryOrder) next.dbmlPrimaryOrder = primaryOrder;
      else delete next.dbmlPrimaryOrder;
      const key = qualifiedKey(item.name, item.schemaName);
      if (tableBindings.has(key)) return invalid("identity", item.site);
      tableBindings.set(key, next);
      if (base) boundTables.set(base.id, next);
      return next;
    });
    removed += old.tables.length - boundTables.size;

    const inherited = new Map(old.tables.map((table) => [table.name, table.id]));
    const keptTables = tables.map((table) => {
      const inherits = table.inherits?.map((name) => {
        const id = inherited.get(name);
        if (id === undefined) return name;
        const current = boundTables.get(id);
        if (!current) return invalid("dependent", dbmlStart, table.name);
        return current.name;
      });
      return inherits?.some((name, index) => name !== table.inherits?.[index]) ? { ...table, inherits } : table;
    });
    protectViewDependencies(previous, keptTables);

    const matchRelationship = matcher(old.relationships, draft.relationships, ({ name }) => name, ({ name }) => name);
    let retainedRelations = 0;
    const relationships = draft.relationships.map((item) => {
      const base = matchRelationship(item);
      if (base) retainedRelations += 1;
      return mergeRelationship(item, base, tableBindings, useImportedIds);
    });
    removed += old.relationships.length - retainedRelations;
    const enumReview = mergeEnums(draft, old.enums, usedInline);
    const content = { ...old, tables: keptTables, relationships, enums: enumReview.enums };
    return {
      ok: true,
      removed: removed + enumReview.removed,
      document: stableDiagramJson([keptTables, relationships, enumReview.enums]) === stableDiagramJson([old.tables, old.relationships, old.enums])
        ? previous : { ...previous, content },
    };
  } catch (error) {
    if (!(error instanceof ReconciliationError)) throw error;
    return { ok: false, problems: [error.problem] };
  }
}
