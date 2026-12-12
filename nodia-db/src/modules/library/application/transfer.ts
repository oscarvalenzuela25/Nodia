import { duplicateDiagramDocument, sameDiagramContent, stableDiagramJson, type DiagramDocument } from "../domain/document";
import {
  type BrowserDiagramRepository, type DocumentAddress, type RestoreBatch, type RestoreReceiptEntry,
  type SavedDocument,
} from "../domain/storage";

export type TransferEntry =
  | { path: string; document: DiagramDocument }
  | { path: string; issue: "invalid_document" | "unsupported_entry"; detail?: string };

export interface TransferFile {
  fingerprint: string;
  entries: TransferEntry[];
}

type ReviewedEntry =
  | { path: string; status: "invalid" | "duplicate"; detail?: string }
  | { path: string; status: "new"; document: DiagramDocument }
  | { path: string; status: "same"; document: DiagramDocument; current: SavedDocument }
  | { path: string; status: "conflict"; document: DiagramDocument; current: SavedDocument; differences: string[] };

export interface TransferPreview {
  fingerprint: string;
  entries: ReviewedEntry[];
}

export type ConflictChoice = "skip" | "copy" | "replace";

function addressKey(document: DocumentAddress) {
  return JSON.stringify([document.kind, document.id]);
}

function address({ kind, id }: DocumentAddress): DocumentAddress {
  return { kind, id };
}

function describeDifferences(current: DiagramDocument, incoming: DiagramDocument) {
  const differences: string[] = [];
  if (current.name !== incoming.name) differences.push("name");
  if (current.database !== incoming.database) differences.push("database");
  for (const key of ["tables", "relationships", "notes", "areas", "views"] as const) {
    if (stableDiagramJson(current.content[key]) !== stableDiagramJson(incoming.content[key])) differences.push(key);
  }
  const types = (document: DiagramDocument) => [document.content.types, document.content.enums];
  if (stableDiagramJson(types(current)) !== stableDiagramJson(types(incoming))) differences.push("types");
  if (stableDiagramJson(current.viewport) !== stableDiagramJson(incoming.viewport)) differences.push("viewport");
  const metadata = ({ metadata }: DiagramDocument) => [
    metadata.custom ?? null, metadata.gistId || null, metadata.loadedFromGistId || null, metadata.extras,
  ];
  if (stableDiagramJson(metadata(current)) !== stableDiagramJson(metadata(incoming))) differences.push("metadata");
  return differences;
}

export async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function reviewTransfer(
  repository: BrowserDiagramRepository,
  transfer: TransferFile,
): Promise<TransferPreview> {
  const firstByAddress = new Map<string, Extract<TransferEntry, { document: DiagramDocument }>>();
  const inconsistent = new Set<string>();
  for (const entry of transfer.entries) {
    if (!("document" in entry)) continue;
    const key = addressKey(entry.document);
    const first = firstByAddress.get(key);
    if (!first) firstByAddress.set(key, entry);
    else if (!sameDiagramContent(first.document, entry.document)) inconsistent.add(key);
  }

  const addresses = [...firstByAddress.entries()]
    .filter(([key]) => !inconsistent.has(key))
    .map(([, entry]) => address(entry.document));
  const stored = await repository.readAll(addresses);
  const currentByAddress = new Map(stored.map((item) => [addressKey(item.document), item]));

  return {
    fingerprint: transfer.fingerprint,
    entries: transfer.entries.map((entry): ReviewedEntry => {
      const { path } = entry;
      if (!("document" in entry)) return { path, status: "invalid", detail: entry.detail ?? entry.issue };
      const { document } = entry;
      const key = addressKey(document);
      if (inconsistent.has(key)) return { path, status: "invalid", detail: "duplicate_identity" };
      if (firstByAddress.get(key) !== entry) return { path, status: "duplicate" };
      const current = currentByAddress.get(key);
      if (!current) return { path, status: "new", document };
      if (sameDiagramContent(document, current.document)) return { path, status: "same", document, current };
      return { path, status: "conflict", document, current, differences: describeDifferences(current.document, document) };
    }),
  };
}

export async function restoreTransfer(
  repository: BrowserDiagramRepository,
  preview: TransferPreview,
  choices: ReadonlyMap<string, ConflictChoice>,
  copyName: (name: string) => string,
) {
  const permittedChoices = preview.entries
    .filter((entry) => entry.status === "conflict" || entry.status === "same")
    .flatMap(({ path }) => {
      const choice = choices.get(path);
      return choice && choice !== "skip" ? [[path, choice] as const] : [];
    });
  const id = await sha256(new TextEncoder().encode(JSON.stringify([preview.fingerprint, permittedChoices])));
  const prior = await repository.getRestoreReceipt(id);
  if (prior) return { receipt: prior, replayed: true };

  const writes: Array<RestoreBatch["writes"][number]> = [];
  const checks: Array<RestoreBatch["checks"][number]> = [];
  const entries: RestoreReceiptEntry[] = preview.entries.map((entry) => {
    const { path, status } = entry;
    if (status === "invalid") return { path, outcome: "invalid" };
    if (status === "duplicate") return { path, outcome: "skipped" };
    if (!("document" in entry)) return { path, outcome: "invalid" };
    const { document } = entry;
    const target = address(document);
    if (status === "new") {
      writes.push({ document, expectedRevision: null });
      return { path, outcome: "imported", address: target };
    }
    if (status === "same") {
      checks.push({ address: target, revision: entry.current.revision });
      return { path, outcome: "unchanged", address: target };
    }
    const choice = choices.get(path);
    if (choice === "replace") {
      writes.push({ document, expectedRevision: entry.current.revision });
      return { path, outcome: "replaced", address: target };
    }
    if (choice === "copy") {
      const copy = duplicateDiagramDocument(document, {
        id: crypto.randomUUID(), name: copyName(document.name), lastModified: new Date().toISOString(),
      });
      writes.push({ document: copy, expectedRevision: null });
      return { path, outcome: "copied", address: address(copy) };
    }
    return { path, outcome: "skipped", address: target };
  });
  const receipt = await repository.applyRestore({ receipt: { id, entries }, writes, checks });
  return { receipt, replayed: false };
}
