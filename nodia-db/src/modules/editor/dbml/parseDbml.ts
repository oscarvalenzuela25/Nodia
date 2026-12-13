import {
  Compiler, DEFAULT_ENTRY, getRelationshipOp, MemoryProjectLayout, SyntaxTokenKind,
  type Column, type Database, type Index, type Ref, type SyntaxToken, type TokenPosition,
} from "@dbml/parse";
import type { DiagramEntityId } from "../../library/domain/document";
import {
  dbmlStart, maxDbmlBytes, type DbmlEnum, type DbmlField, type DbmlIndex, type DbmlParseResult,
  type DbmlProblem, type DbmlRelationship, type DbmlSite, type DbmlTable,
} from "./types";

function sourceSites(source: string) {
  const starts = [0];
  for (let offset = 0; offset < source.length; offset++) {
    if (source.charCodeAt(offset) === 10) starts.push(offset + 1);
  }
  return (offset: number): DbmlSite => {
    let low = 0;
    let high = starts.length;
    while (low + 1 < high) {
      const mid = (low + high) >>> 1;
      if (starts[mid] <= offset) low = mid;
      else high = mid;
    }
    return { offset, line: low + 1, column: offset - starts[low] + 1 };
  };
}

function markersByLine(tokens: readonly SyntaxToken[]) {
  const lines = new Map<number, Map<string, unknown>>();
  const visited = new Set<number>();
  for (const token of tokens) {
    for (const comment of [...token.leadingTrivia, ...token.trailingTrivia]) {
      if (comment.kind !== SyntaxTokenKind.SINGLE_LINE_COMMENT || visited.has(comment.start)) continue;
      visited.add(comment.start);
      const match = /^ nodia:([a-z]+):(\S+)\s*$/.exec(comment.value);
      if (!match) continue;
      try {
        const value: unknown = JSON.parse(decodeURIComponent(match[2]));
        const line = comment.startPos.line + 1;
        const markers = lines.get(line) ?? new Map<string, unknown>();
        markers.set(match[1], value);
        lines.set(line, markers);
      } catch {
        // These comments travel with DBML as hints. Tampered values carry no identity.
      }
    }
  }
  return (line: number, kind: string) => lines.get(line)?.get(kind);
}

type Markers = ReturnType<typeof markersByLine>;

function isEntityId(value: unknown): value is DiagramEntityId {
  return typeof value === "string" && value.length > 0 || typeof value === "number" && Number.isSafeInteger(value);
}

function entityId(value: unknown) {
  return isEntityId(value) ? value : undefined;
}

function readField(item: Column, primary: Set<string>, markers: Markers): DbmlField {
  const args = item.type.args;
  const name = args === null ? item.type.type_name : item.type.type_name.slice(0, item.type.type_name.lastIndexOf("(")).trim();
  const defaultValue = item.dbdefault;
  const value = defaultValue?.type === "boolean" ? String(defaultValue.value).toLowerCase() === "true" : defaultValue?.value ?? "";
  return {
    id: entityId(markers(item.token.end.line, "field")),
    site: { ...item.token.start },
    name: item.name,
    type: name,
    typeSchema: item.type.schemaName,
    size: args,
    default: value,
    defaultKind: defaultValue?.type ?? null,
    check: item.checks[0]?.expression ?? "",
    primary: item.pk === true || primary.has(item.name),
    unique: item.unique === true,
    notNull: item.not_null === true,
    increment: item.increment === true,
    comment: item.note?.value ?? "",
  };
}

function readIndex(item: Index, markers: Markers): DbmlIndex {
  const line = item.token.end.line;
  const constraint = markers(line, "constraint");
  const index = markers(line, "index");
  const ordinal = typeof constraint === "number" ? constraint : typeof index === "number" ? index : undefined;
  return {
    ordinal: ordinal !== undefined && Number.isSafeInteger(ordinal) && ordinal >= 0 ? ordinal : undefined,
    constraint: item.unique === true && typeof constraint === "number",
    name: item.name ?? "",
    fields: item.columns.map(({ value }) => value),
    unique: item.unique === true,
  };
}

function readTable(item: Database["tables"][number], markers: Markers): DbmlTable {
  const primaryColumns = item.indexes.filter((entry) => entry.pk).flatMap((entry) => entry.columns.map(({ value }) => value));
  const primary = new Set(primaryColumns);
  return {
    id: entityId(markers(item.token.start.line, "table")),
    site: { ...item.token.start },
    name: item.name,
    schemaName: item.schemaName,
    color: item.headerColor,
    comment: item.note?.value ?? "",
    fields: item.fields.map((field) => readField(field, primary, markers)),
    indices: item.indexes.filter((entry) => !entry.pk).map((entry) => readIndex(entry, markers)),
    primaryColumns,
  };
}

const cardinalities = { "-": "one_to_one", "<": "one_to_many", ">": "many_to_one", "<>": "many_to_many" } as const;

function constraint(value: string | undefined) {
  if (!value) return "No action";
  return value[0].toUpperCase() + value.slice(1).toLowerCase();
}

function readRelationship(item: Ref, markers: Markers): DbmlRelationship {
  const [left, right] = item.endpoints;
  const op = getRelationshipOp(left.relation, right.relation).replaceAll("?", "") as keyof typeof cardinalities;
  return {
    id: entityId(markers(item.token.end.line, "ref")),
    site: { ...item.token.start },
    name: item.name ?? "",
    start: { name: left.tableName, schemaName: left.schemaName, fields: left.fieldNames },
    end: { name: right.tableName, schemaName: right.schemaName, fields: right.fieldNames },
    cardinality: cardinalities[op],
    updateConstraint: constraint(item.onUpdate),
    deleteConstraint: constraint(item.onDelete),
    color: item.color,
  };
}

function readEnum(item: Database["enums"][number], markers: Markers): DbmlEnum {
  const key = markers(item.token.start.line, "enum");
  const inline = markers(item.token.start.line, "inline");
  return {
    key: typeof key === "string" ? key : undefined,
    inline: Array.isArray(inline) && inline.length === 2 && isEntityId(inline[0]) && isEntityId(inline[1])
      ? { tableId: inline[0], fieldId: inline[1] }
      : undefined,
    site: { ...item.token.start },
    name: item.name,
    schemaName: item.schemaName,
    values: item.values.map(({ name }) => name),
  };
}

function unsupported(db: Database): DbmlSite | undefined {
  const tokens: TokenPosition[] = [
    ...[...db.notes, ...db.deps, ...db.tableGroups, ...db.tablePartials, ...db.records, ...db.diagramViews]
      .map((entry) => entry.token),
    ...db.tables.flatMap((table) => [
      ...table.checks.map((entry) => entry.token),
      ...table.indexes.filter((item) => item.columns.some((column) => column.type !== "column" || column.sortOrder)
        || item.note || item.type).map((item) => item.token),
      ...table.fields.filter((field) => field.checks.length > 1 || field.inline_deps.length > 0)
        .map((field) => field.token),
    ]),
    ...db.refs.filter((item) => item.inactive || item.note).map((item) => item.token),
    ...db.enums.flatMap((item) => item.values.filter((value) => value.note).map((value) => value.token)),
  ];
  if (tokens.length) return { ...tokens[0].start };
  if (db.diagramType === "arch") return dbmlStart;
  return undefined;
}

export function parseDbml(source: string): DbmlParseResult {
  if (source.length > maxDbmlBytes || new TextEncoder().encode(source).byteLength > maxDbmlBytes) {
    return { ok: false, problems: [{ ...dbmlStart, code: "limit" }] };
  }

  const layout = new MemoryProjectLayout();
  layout.setSource(DEFAULT_ENTRY, source);
  const compiler = new Compiler(layout);
  const report = compiler.interpretFile(DEFAULT_ENTRY);
  const database = report.getValue();
  const errors = report.getErrors();
  if (errors.length) {
    const site = sourceSites(source);
    const problems: DbmlProblem[] = errors.slice(0, 20).map((error) => ({
      ...site(error.start), code: "syntax", detail: error.diagnostic,
    }));
    return { ok: false, problems };
  }
  if (!database) {
    return { ok: false, problems: [{ ...dbmlStart, code: "syntax" }] };
  }
  const foreign = unsupported(database);
  if (foreign) return { ok: false, problems: [{ ...foreign, code: "unsupported" }] };

  const markers = markersByLine(compiler.parse.tokens(DEFAULT_ENTRY));
  return {
    ok: true,
    projection: {
      tables: database.tables.map((table) => readTable(table, markers)),
      relationships: database.refs.map((relationship) => readRelationship(relationship, markers)),
      enums: database.enums.map((item) => readEnum(item, markers)),
    },
  };
}
