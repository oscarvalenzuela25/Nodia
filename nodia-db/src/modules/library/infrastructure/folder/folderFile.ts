import type { DiagramDocument } from "../../domain/document";
import { DiagramStorageError, storageError } from "../../domain/storage";
import { decodeLegacyDocument, encodeLegacyDocument } from "../../legacy/documentCodec";
import type { FolderFileHandle } from "./types";

const maxFolderDocumentBytes = 16 * 1024 * 1024;

export interface FileSnapshot {
  bytes: Uint8Array<ArrayBuffer>;
  revision: string;
  lastModified: number;
}

export function hasJsonExtension(filename: string): boolean {
  return filename.length > 5 && filename.toLowerCase().endsWith(".json");
}

export function assertFolderFilename(filename: string): void {
  if (!hasJsonExtension(filename) || Array.from(filename).some((character) =>
    character === "/" || character === "\\" || character.charCodeAt(0) < 32
  )) {
    throw new DiagramStorageError("invalid");
  }
}

export function suggestFolderFilename(title: string): string | undefined {
  const stem = Array.from(title.normalize("NFC").trim().replace(/\.json$/iu, ""), (character) =>
    character.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(character) ? "-" : character,
  ).join("").replace(/[.\s]+$/u, "");
  if (!stem) return undefined;

  const reservedName = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu;
  return `${reservedName.test(stem) ? "_" : ""}${stem}.json`;
}

export function folderFilename(title: string): string {
  const filename = suggestFolderFilename(title);
  if (!filename) throw new DiagramStorageError("invalid");
  return filename;
}

function assertDocumentSize(byteLength: number): void {
  if (byteLength > maxFolderDocumentBytes) {
    throw new DiagramStorageError("limit");
  }
}

async function fingerprint(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"));
  return `sha256:${hex.join("")}`;
}

export async function readFolderFile(file: FolderFileHandle): Promise<FileSnapshot> {
  const handleSnapshot = await file.getFile();
  assertDocumentSize(handleSnapshot.size);
  const bytes = new Uint8Array(await handleSnapshot.arrayBuffer());
  assertDocumentSize(bytes.byteLength);

  return { bytes, revision: await fingerprint(bytes), lastModified: handleSnapshot.lastModified };
}

export function decodeFolderFile(filename: string, snapshot: FileSnapshot): DiagramDocument {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(snapshot.bytes);
    const data: unknown = JSON.parse(text);
    if (typeof data !== "object" || data === null || !("tables" in data) || !Array.isArray(data.tables)) {
      throw new DiagramStorageError("invalid");
    }
    return decodeLegacyDocument(data, {
      kind: "diagram",
      sourceKey: `folder:${filename}`,
      fallbackName: filename.slice(0, -5),
    });
  } catch (error) {
    if (error instanceof DiagramStorageError) throw error;
    throw new DiagramStorageError("invalid", { cause: error });
  }
}

export async function encodeFolderFile(document: DiagramDocument) {
  if (document.kind !== "diagram") throw new DiagramStorageError("invalid");

  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const text = `${JSON.stringify(encodeLegacyDocument(document, "folder"), null, 2)}\n`;
    bytes = new TextEncoder().encode(text);
  } catch (error) {
    throw new DiagramStorageError("invalid", { cause: error });
  }
  assertDocumentSize(bytes.byteLength);
  return { bytes, revision: await fingerprint(bytes) };
}

export async function writeFolderFile(
  file: FolderFileHandle,
  bytes: Uint8Array<ArrayBuffer>,
  verifyExpectedRevision: () => Promise<void>,
): Promise<void> {
  const options = { keepExistingData: false, mode: "exclusive" } as const;
  let writable;

  try {
    writable = await file.createWritable(options);
    await writable.write(bytes);
    await verifyExpectedRevision();
    await writable.close();
  } catch (error) {
    try {
      await writable?.abort();
    } catch {
      // The writable can already be finished after a failed close.
    }
    throw folderStorageError(error);
  }
}

export function fileSystemErrorName(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "name" in error && typeof error.name === "string"
    ? error.name
    : undefined;
}

export function folderStorageError(error: unknown): DiagramStorageError {
  const name = fileSystemErrorName(error);
  if (name === "NoModificationAllowedError") {
    return new DiagramStorageError("blocked", { cause: error });
  }
  if (name === "NotReadableError") {
    return new DiagramStorageError("conflict", { cause: error });
  }
  if (name === "TypeMismatchError" || name === "TypeError") {
    return new DiagramStorageError("invalid", { cause: error });
  }
  return storageError(error);
}
