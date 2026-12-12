import type { DiagramEntityId } from "../../library/domain/document";

export interface DbmlSite {
  offset: number;
  line: number;
  column: number;
}

export type DbmlProblemCode =
  | "syntax"
  | "limit"
  | "unsupported"
  | "identity"
  | "reference"
  | "dependent"
  | "worker";

export interface DbmlProblem extends DbmlSite {
  code: DbmlProblemCode;
  detail?: string;
}

export interface DbmlName {
  name: string;
  schemaName: string | null;
}

export interface DbmlField {
  id?: DiagramEntityId;
  site: DbmlSite;
  name: string;
  type: string;
  typeSchema: string | null;
  size: string | null;
  default: string | number | boolean;
  defaultKind: "number" | "string" | "boolean" | "expression" | null;
  check: string;
  primary: boolean;
  unique: boolean;
  notNull: boolean;
  increment: boolean;
  comment: string;
}

export interface DbmlIndex {
  ordinal?: number;
  constraint: boolean;
  name: string;
  fields: string[];
  unique: boolean;
}

export interface DbmlTable extends DbmlName {
  id?: DiagramEntityId;
  site: DbmlSite;
  comment: string;
  color?: string;
  fields: DbmlField[];
  indices: DbmlIndex[];
  primaryColumns: string[];
}

export interface DbmlEndpoint extends DbmlName {
  fields: string[];
}

export interface DbmlRelationship {
  id?: DiagramEntityId;
  site: DbmlSite;
  name: string;
  start: DbmlEndpoint;
  end: DbmlEndpoint;
  cardinality: string;
  updateConstraint: string;
  deleteConstraint: string;
  color?: string;
}

export interface DbmlEnum extends DbmlName {
  key?: string;
  inline?: { tableId: DiagramEntityId; fieldId: DiagramEntityId };
  site: DbmlSite;
  values: string[];
}

export interface DbmlProjection {
  tables: DbmlTable[];
  relationships: DbmlRelationship[];
  enums: DbmlEnum[];
}

export type DbmlParseResult =
  | { ok: true; projection: DbmlProjection }
  | { ok: false; problems: DbmlProblem[] };

export const dbmlStart: DbmlSite = { offset: 0, line: 1, column: 1 };
export const maxDbmlBytes = 2 * 1024 * 1024;

export function qualifiedKey(name: string, schemaName: string | null) {
  return JSON.stringify([schemaName || "public", name]);
}
