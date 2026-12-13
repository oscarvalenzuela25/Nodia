export type DocumentKind = "diagram" | "template";

/** Legacy identifiers are scoped to their collection. Fields are scoped to their table. */
export type DiagramEntityId = string | number;

export type LegacyJsonScalar = null | boolean | number | string;
export type LegacyJsonValue = LegacyJsonScalar | LegacyJsonObject | readonly LegacyJsonValue[];
export type LegacyJsonObject = { readonly [key: string]: LegacyJsonValue };

type NamedEntity = LegacyJsonObject & {
  readonly id: DiagramEntityId;
  readonly name: string;
};

export type DiagramPosition = LegacyJsonObject & {
  readonly x: number;
  readonly y: number;
};

type PositionedEntity = LegacyJsonObject & DiagramPosition & {
  readonly id: DiagramEntityId;
  readonly color: string;
};

export type DiagramField = NamedEntity & {
  readonly type: string;
  readonly default: string | number | boolean;
  readonly check: string;
  readonly primary: boolean;
  readonly unique: boolean;
  readonly notNull: boolean;
  readonly increment: boolean;
  readonly comment: string;
  readonly size?: string | number;
  readonly values?: readonly string[];
};

export type DiagramUniqueConstraint = LegacyJsonObject & {
  readonly id?: DiagramEntityId;
  readonly name: string;
  readonly fields: readonly string[];
};

export type DiagramIndex = DiagramUniqueConstraint & { readonly unique: boolean };

export type DiagramTable = NamedEntity & PositionedEntity & {
  readonly fields: readonly DiagramField[];
  readonly indices: readonly DiagramIndex[];
  readonly uniqueConstraints?: readonly DiagramUniqueConstraint[];
  readonly inherits?: readonly string[];
  readonly comment: string;
};

export type RelationshipFields = LegacyJsonObject & {
  readonly startFieldId: DiagramEntityId;
  readonly endFieldId: DiagramEntityId;
};

export type DiagramRelationship = NamedEntity & {
  readonly startTableId: DiagramEntityId;
  readonly endTableId: DiagramEntityId;
  readonly fields: readonly [RelationshipFields, ...RelationshipFields[]];
  readonly cardinality: string;
  readonly updateConstraint: string;
  readonly deleteConstraint: string;
};

export type DiagramArea = NamedEntity & PositionedEntity & {
  readonly width: number;
  readonly height: number;
};

export type DiagramNote = PositionedEntity & {
  readonly title: string;
  readonly content: string;
  readonly width?: number;
  readonly height: number;
};

export type DiagramView = NamedEntity & PositionedEntity & {
  readonly baseTableId: DiagramEntityId | null;
  readonly joins: readonly LegacyJsonObject[];
  readonly columns: readonly LegacyJsonObject[];
  readonly conditions: readonly LegacyJsonObject[];
};

export type DiagramEnum = LegacyJsonObject & {
  readonly name: string;
  readonly values: readonly string[];
};

export type DiagramType = LegacyJsonObject & {
  readonly name: string;
  readonly fields: readonly LegacyJsonObject[];
};

export type DiagramContent = {
  readonly tables: readonly DiagramTable[];
  readonly relationships: readonly DiagramRelationship[];
  readonly notes: readonly DiagramNote[];
  readonly areas: readonly DiagramArea[];
  readonly views: readonly DiagramView[];
  readonly types: readonly DiagramType[];
  readonly enums: readonly DiagramEnum[];
};

export type DiagramViewport = {
  readonly pan: DiagramPosition;
  readonly zoom: number;
  /** Let the canvas frame the content on open until the user establishes a saved view. */
  readonly fitOnOpen?: true;
};

export type DiagramMetadata = {
  readonly lastModified: string | null;
  readonly legacyLocalId?: DiagramEntityId;
  readonly custom?: number | boolean;
  readonly gistId?: string;
  readonly loadedFromGistId?: string;
  readonly extras: LegacyJsonObject;
};

export type DiagramDocument = {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly kind: DocumentKind;
  readonly name: string;
  readonly database: string;
  readonly metadata: DiagramMetadata;
  readonly content: DiagramContent;
  readonly viewport: DiagramViewport;
};

type NewDiagram = {
  readonly id: string;
  readonly name: string;
  readonly database: string;
  readonly kind?: DocumentKind;
  readonly lastModified?: string | null;
  readonly fitOnOpen?: true;
};

export function createEmptyDiagram({
  id,
  name,
  database,
  kind = "diagram",
  lastModified = null,
  fitOnOpen,
}: NewDiagram): DiagramDocument {
  return {
    schemaVersion: 1,
    id,
    kind,
    name,
    database,
    metadata: {
      lastModified,
      ...(kind === "template" ? { custom: 1 } : {}),
      extras: {},
    },
    content: { tables: [], relationships: [], notes: [], areas: [], views: [], types: [], enums: [] },
    viewport: { pan: { x: 0, y: 0 }, zoom: 1, ...(fitOnOpen ? { fitOnOpen } : {}) },
  };
}

type DuplicateOptions = Pick<NewDiagram, "id" | "name" | "lastModified"> & {
  readonly database?: string;
};

export function duplicateDiagramDocument(
  document: DiagramDocument,
  { id, name, database = document.database, lastModified = null }: DuplicateOptions,
): DiagramDocument {
  const { custom, extras } = document.metadata;
  return {
    ...document,
    id,
    name,
    database,
    metadata: {
      lastModified,
      ...(custom === undefined ? {} : { custom }),
      extras: structuredClone(extras),
    },
    content: structuredClone(document.content),
    viewport: structuredClone(document.viewport),
  };
}

export function stableDiagramJson(value: LegacyJsonValue): string {
  return JSON.stringify(value, (_key: string, item: LegacyJsonValue) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return item;
    const fields = item as LegacyJsonObject;
    return Object.fromEntries(Object.keys(fields).sort().map((key) => [key, fields[key]]));
  });
}

function comparableContent({ kind, name, database, content, viewport, metadata }: DiagramDocument) {
  return {
    kind,
    name,
    database,
    content,
    viewport,
    custom: metadata.custom ?? null,
    gistId: metadata.gistId || null,
    loadedFromGistId: metadata.loadedFromGistId || null,
    extras: metadata.extras,
  };
}

/** Document identity and packaging metadata are compared separately from user data. */
export function sameDiagramContent(left: DiagramDocument, right: DiagramDocument): boolean {
  return stableDiagramJson(comparableContent(left)) === stableDiagramJson(comparableContent(right));
}
