import { BlobWriter, Uint8ArrayReader, ZipReader, ZipWriter, type FileEntry } from "@zip.js/zip.js";
import { portableName } from "../application/download";
import { sha256, type TransferEntry, type TransferFile } from "../application/transfer";
import type { DiagramDocument } from "../domain/document";
import { DiagramStorageError } from "../domain/storage";
import { isControlCharacter } from "../domain/text";
import { decodeLegacyDocument, encodeLegacyDocument, LegacyDocumentError } from "./documentCodec";

const MiB = 1024 * 1024;
const maxArchiveBytes = 64 * MiB;
const maxExpandedBytes = 48 * MiB;
const maxDocumentBytes = 8 * MiB;
const maxEntries = 1000;

function decodeEntry(path: string, json: string, kind?: DiagramDocument["kind"]): TransferEntry {
  try {
    const value: unknown = JSON.parse(json);
    const options = kind ? { kind, sourceKey: path } : undefined;
    return { path, document: decodeLegacyDocument(value, options) };
  } catch (error) {
    return {
      path, issue: "invalid_document", detail: error instanceof LegacyDocumentError ? error.path : undefined,
    };
  }
}

function safePath(path: string) {
  if (path.length > 512 || /^[a-z]:/i.test(path) || path.includes("\\") || [...path].some(isControlCharacter)) return false;
  const segments = path.replace(/\/$/, "").split("/");
  return segments.every((segment) => segment && segment !== "." && segment !== "..");
}

async function readEntry(entry: FileEntry, remainingBytes: number) {
  const limit = Math.min(maxDocumentBytes, remainingBytes);
  if (entry.uncompressedSize > limit) throw new DiagramStorageError("limit");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const pieces: string[] = [];
  let length = 0;
  let exceeded = false;
  let malformedText = false;
  try {
    await entry.getData(new WritableStream<Uint8Array>({
      write(chunk) {
        length += chunk.byteLength;
        if (length > limit) {
          exceeded = true;
          throw new DiagramStorageError("limit");
        }
        if (malformedText) return;
        try { pieces.push(decoder.decode(chunk, { stream: true })); }
        catch { malformedText = true; }
      },
    }), { checkSignature: true, useWebWorkers: false });
    if (length !== entry.uncompressedSize) throw new DiagramStorageError("invalid");
  } catch (error) {
    if (exceeded) throw new DiagramStorageError("limit", { cause: error });
    throw error;
  }
  if (!malformedText) {
    try { pieces.push(decoder.decode()); }
    catch { malformedText = true; }
  }
  return { text: malformedText ? null : pieces.join(""), length };
}

async function readArchive(bytes: Uint8Array<ArrayBuffer>): Promise<TransferEntry[]> {
  const reader = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false });
  const entries: TransferEntry[] = [];
  const seen = new Set<string>();
  let declaredBytes = 0;
  let expandedBytes = 0;
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      const path = entry.filename;
      if (seen.size >= maxEntries) throw new DiagramStorageError("limit");
      if (!safePath(path) || seen.has(path) || entry.encrypted) throw new DiagramStorageError("invalid");
      seen.add(path);
      if (entry.directory) continue;
      declaredBytes += entry.uncompressedSize;
      if (declaredBytes > maxExpandedBytes || entry.uncompressedSize > maxDocumentBytes) {
        throw new DiagramStorageError("limit");
      }
      const match = /^(diagrams|templates)\/.+\.(json|ddb)$/i.exec(path);
      if (!match) {
        entries.push({ path, issue: "unsupported_entry" });
        continue;
      }
      const { text, length } = await readEntry(entry, maxExpandedBytes - expandedBytes);
      expandedBytes += length;
      const kind = match[1].toLowerCase() === "templates" ? "template" : "diagram";
      entries.push(text === null ? { path, issue: "invalid_document" } : decodeEntry(path, text, kind));
    }
    if (!entries.length) throw new DiagramStorageError("invalid");
    return entries;
  } catch (error) {
    if (error instanceof DiagramStorageError) throw error;
    throw new DiagramStorageError("invalid", { cause: error });
  } finally {
    await reader.close();
  }
}

export async function readTransferFile(file: File): Promise<TransferFile> {
  if (file.size > maxArchiveBytes) throw new DiagramStorageError("limit");
  const isArchive = /\.zip$/i.test(file.name);
  if (!isArchive && !/\.(json|ddb)$/i.test(file.name)) throw new DiagramStorageError("invalid");
  if (!isArchive && file.size > maxDocumentBytes) throw new DiagramStorageError("limit");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const fingerprint = await sha256(bytes);
  if (isArchive) return { fingerprint, entries: await readArchive(bytes) };
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { fingerprint, entries: [decodeEntry(file.name, text)] };
  } catch (error) {
    throw new DiagramStorageError("invalid", { cause: error });
  }
}

export async function writeLegacyBackup(documents: readonly DiagramDocument[]): Promise<Blob> {
  if (documents.length > maxEntries) throw new DiagramStorageError("limit");
  const writer = new ZipWriter(new BlobWriter("application/zip"), {
    level: 0, useWebWorkers: false,
  });
  let total = 0;
  try {
    for (const [index, document] of documents.entries()) {
      const folder = document.kind === "template" ? "templates" : "diagrams";
      const json = new TextEncoder().encode(JSON.stringify(encodeLegacyDocument(document, "zip")));
      total += json.byteLength;
      if (json.byteLength > maxDocumentBytes || total > maxExpandedBytes) {
        throw new DiagramStorageError("limit");
      }
      await writer.add(`${folder}/${portableName(document.name)}(${index + 1}).json`, new Uint8ArrayReader(json));
    }
  } catch (error) {
    await writer.close().catch(() => undefined);
    throw error;
  }
  return writer.close();
}
