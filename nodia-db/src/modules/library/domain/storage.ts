import type { DiagramDocument } from "./document";

export type DocumentAddress = Pick<DiagramDocument, "id" | "kind">;

export interface DocumentSummary extends DocumentAddress {
  name: string;
  database: string;
  lastModified: string | null;
  tableCount?: number;
  revision: string;
}

export interface SavedDocument {
  document: DiagramDocument;
  revision: string;
}

export interface DiagramRepository {
  list(): Promise<DocumentSummary[]>;
  open(address: DocumentAddress): Promise<SavedDocument>;
  save(document: DiagramDocument, expectedRevision: string | null): Promise<SavedDocument>;
  remove(address: DocumentAddress, expectedRevision: string): Promise<void>;
}

export type RestoreOutcome = "imported" | "replaced" | "copied" | "unchanged" | "skipped" | "invalid";

export interface RestoreReceiptEntry {
  path: string;
  outcome: RestoreOutcome;
  address?: DocumentAddress;
}

export interface RestoreReceipt {
  id: string;
  entries: readonly RestoreReceiptEntry[];
}

export interface RestoreBatch {
  receipt: RestoreReceipt;
  writes: ReadonlyArray<{ document: DiagramDocument; expectedRevision: string | null }>;
  checks: ReadonlyArray<{ address: DocumentAddress; revision: string }>;
}

export interface BrowserDiagramRepository extends DiagramRepository {
  hasDocuments(): Promise<boolean>;
  readAll(addresses?: readonly DocumentAddress[]): Promise<SavedDocument[]>;
  getRestoreReceipt(id: string): Promise<RestoreReceipt | undefined>;
  applyRestore(batch: RestoreBatch): Promise<RestoreReceipt>;
}

export type StorageErrorCode =
  | "blocked"
  | "cancelled"
  | "conflict"
  | "invalid"
  | "limit"
  | "not-found"
  | "permission"
  | "quota"
  | "unsupported"
  | "io";

export class DiagramStorageError extends Error {
  readonly code: StorageErrorCode;

  constructor(code: StorageErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "DiagramStorageError";
    this.code = code;
  }
}

export function storageError(error: unknown): DiagramStorageError {
  if (error instanceof DiagramStorageError) return error;
  const name = typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
  const options = { cause: error };
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return new DiagramStorageError("permission", options);
    case "QuotaExceededError":
      return new DiagramStorageError("quota", options);
    case "NotFoundError":
      return new DiagramStorageError("not-found", options);
    case "NoModificationAllowedError":
      return new DiagramStorageError("conflict", options);
    default:
      return new DiagramStorageError("io", options);
  }
}
