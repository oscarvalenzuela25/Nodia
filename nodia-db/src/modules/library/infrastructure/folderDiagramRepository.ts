import { duplicateDiagramDocument, type DiagramDocument } from "../domain/document";
import { DiagramStorageError, type DocumentSummary, type SavedDocument, type StorageErrorCode } from "../domain/storage";
import {
  assertFolderFilename,
  decodeFolderFile,
  encodeFolderFile,
  fileSystemErrorName,
  folderStorageError,
  hasJsonExtension,
  readFolderFile,
  writeFolderFile,
  type FileSnapshot,
} from "./folder/folderFile";
import { readRememberedFolder, writeRememberedFolder } from "./folder/rememberedFolder";
import { isFolderDirectoryHandle, type FolderDirectoryHandle, type FolderPermissionMode } from "./folder/types";

export { folderFilename, suggestFolderFilename } from "./folder/folderFile";
export { forgetRememberedDiagramFolder } from "./folder/rememberedFolder";
export type { FolderPermissionMode } from "./folder/types";

export interface FolderDocumentSummary extends DocumentSummary {
  filename: string;
}

export interface FolderFileIssue {
  filename: string;
  code: StorageErrorCode;
  revision?: string;
  empty?: boolean;
}

export interface FolderListing {
  documents: FolderDocumentSummary[];
  issues: FolderFileIssue[];
}

type CopyDestination = Parameters<typeof duplicateDiagramDocument>[1] & { filename: string };

type FolderPickerWindow = Window & {
  showDirectoryPicker?: (options: { mode: "read" }) => Promise<unknown>;
};

const writeLockName = "nodia-db:folder-writes";
let queuedWrite: Promise<void> = Promise.resolve();

function runWithWriteLock<T>(operation: () => Promise<T>): Promise<T> {
  const lockManager = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (lockManager) return lockManager.request(writeLockName, operation);

  const result = queuedWrite.then(operation);
  queuedWrite = result.then(() => undefined, () => undefined);
  return result;
}

function assertRevision(current: string, expected: string) {
  if (current !== expected) throw new DiagramStorageError("conflict");
}

export class FolderCreationError extends DiagramStorageError {
  readonly filename: string;
  readonly entryState: "empty" | "unknown";

  constructor(error: DiagramStorageError, filename: string, entryState: FolderCreationError["entryState"]) {
    super(error.code, { cause: error });
    this.name = "FolderCreationError";
    this.filename = filename;
    this.entryState = entryState;
  }
}

export class FolderDiagramRepository {
  readonly #directory: FolderDirectoryHandle;

  constructor(directory: FolderDirectoryHandle) {
    this.#directory = directory;
  }

  get folderName(): string {
    return this.#directory.name;
  }

  remember(): Promise<void> {
    return writeRememberedFolder(this.#directory);
  }

  async queryPermission(mode: FolderPermissionMode = "read"): Promise<PermissionState> {
    try {
      return await this.#directory.queryPermission({ mode });
    } catch (error) {
      throw folderStorageError(error);
    }
  }

  async requestPermission(mode: FolderPermissionMode = "read"): Promise<PermissionState> {
    try {
      return await this.#directory.requestPermission({ mode });
    } catch (error) {
      throw folderStorageError(error);
    }
  }

  async list(): Promise<FolderListing> {
    await this.#requirePermission("read");
    const documents: FolderDocumentSummary[] = [];
    const issues: FolderFileIssue[] = [];
    try {
      for await (const entry of this.#directory.values()) {
        if (entry.kind !== "file" || !hasJsonExtension(entry.name)) continue;

        let snapshot: FileSnapshot | undefined;
        try {
          assertFolderFilename(entry.name);
          snapshot = await readFolderFile(entry);
          const document = decodeFolderFile(entry.name, snapshot);
          documents.push({
            filename: entry.name,
            kind: document.kind,
            id: document.id,
            name: document.name,
            database: document.database,
            lastModified: new Date(snapshot.lastModified).toISOString(),
            tableCount: document.content.tables.length,
            revision: snapshot.revision,
          });
        } catch (error) {
          const storage = folderStorageError(error);
          if (storage.code === "permission") throw storage;
          issues.push({
            filename: entry.name,
            code: storage.code,
            revision: snapshot?.revision,
            empty: snapshot?.bytes.byteLength === 0,
          });
        }
      }
    } catch (error) {
      throw folderStorageError(error);
    }
    documents.sort((left, right) =>
      (right.lastModified ?? "").localeCompare(left.lastModified ?? "") || left.filename.localeCompare(right.filename),
    );
    return { documents, issues };
  }

  async open(filename: string): Promise<SavedDocument> {
    assertFolderFilename(filename);
    await this.#requirePermission("read");
    try {
      const file = await this.#directory.getFileHandle(filename);
      const snapshot = await readFolderFile(file);
      return { document: decodeFolderFile(filename, snapshot), revision: snapshot.revision };
    } catch (error) {
      throw folderStorageError(error);
    }
  }

  async create(filename: string, document: DiagramDocument): Promise<SavedDocument> {
    assertFolderFilename(filename);
    return await this.#mutate(() => this.#create(filename, document));
  }

  async save(filename: string, document: DiagramDocument, expectedRevision: string): Promise<SavedDocument> {
    assertFolderFilename(filename);
    return await this.#mutate(async () => {
      const file = await this.#directory.getFileHandle(filename);
      const snapshot = await readFolderFile(file);
      assertRevision(snapshot.revision, expectedRevision);
      const existing = decodeFolderFile(filename, snapshot);
      if (existing.id !== document.id) throw new DiagramStorageError("conflict");

      const { bytes, revision } = await encodeFolderFile(document);
      if (revision !== snapshot.revision) {
        await writeFolderFile(file, bytes, () => this.#checkBeforeClose(filename, expectedRevision));
      }
      return { document, revision };
    });
  }

  async duplicate(filename: string, expectedRevision: string, destination: CopyDestination): Promise<SavedDocument> {
    assertFolderFilename(filename);
    assertFolderFilename(destination.filename);
    return await this.#mutate(async () => {
      const file = await this.#directory.getFileHandle(filename);
      const snapshot = await readFolderFile(file);
      assertRevision(snapshot.revision, expectedRevision);
      const original = decodeFolderFile(filename, snapshot);
      if (original.id === destination.id) throw new DiagramStorageError("invalid");
      const copy = duplicateDiagramDocument(original, destination);
      return this.#create(destination.filename, copy);
    });
  }

  async remove(filename: string, expectedRevision: string): Promise<void> {
    assertFolderFilename(filename);
    return await this.#mutate(async () => {
      const file = await this.#directory.getFileHandle(filename);
      const snapshot = await readFolderFile(file);
      assertRevision(snapshot.revision, expectedRevision);
      if (snapshot.bytes.byteLength > 0) decodeFolderFile(filename, snapshot);
      await this.#directory.removeEntry(filename, { recursive: false });
    });
  }

  async #requirePermission(mode: FolderPermissionMode): Promise<void> {
    if (await this.queryPermission(mode) !== "granted") {
      throw new DiagramStorageError("permission");
    }
  }

  async #checkBeforeClose(filename: string, expectedRevision: string): Promise<void> {
    await this.#requirePermission("readwrite");
    const file = await this.#directory.getFileHandle(filename);
    const snapshot = await readFolderFile(file);
    assertRevision(snapshot.revision, expectedRevision);
  }

  async #mutate<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await runWithWriteLock(async () => {
        await this.#requirePermission("readwrite");
        return await operation();
      });
    } catch (error) {
      throw folderStorageError(error);
    }
  }

  async #checkFilenameAvailable(filename: string): Promise<void> {
    try {
      await this.#directory.getFileHandle(filename);
    } catch (error) {
      const name = fileSystemErrorName(error);
      if (name === "NotFoundError") return;
      if (name !== "TypeMismatchError") throw error;
    }
    throw new DiagramStorageError("conflict");
  }

  async #create(filename: string, document: DiagramDocument): Promise<SavedDocument> {
    const { bytes, revision } = await encodeFolderFile(document);
    await this.#checkFilenameAvailable(filename);
    const file = await this.#directory.getFileHandle(filename, { create: true });

    try {
      // A file created concurrently can be returned for create:true.
      if ((await file.getFile()).size !== 0) throw new DiagramStorageError("conflict");
      const initial = await readFolderFile(file);
      if (initial.bytes.byteLength !== 0) throw new DiagramStorageError("conflict");

      await writeFolderFile(file, bytes, () => this.#checkBeforeClose(filename, initial.revision));
    } catch (error) {
      const storage = folderStorageError(error);
      if (storage.code === "conflict") throw storage;

      const empty = await this.#isEntryEmpty(filename);
      throw new FolderCreationError(storage, filename, empty ? "empty" : "unknown");
    }
    return { document, revision };
  }

  async #isEntryEmpty(filename: string): Promise<boolean> {
    try {
      const entry = await this.#directory.getFileHandle(filename);
      return (await entry.getFile()).size === 0;
    } catch {
      return false;
    }
  }
}

function getPickerWindow(): FolderPickerWindow | undefined {
  return typeof window === "undefined" ? undefined : window;
}

export function isFolderPickerSupported(): boolean {
  const host = getPickerWindow();
  return host?.isSecureContext === true && typeof host.showDirectoryPicker === "function";
}

export async function pickDiagramFolder(): Promise<FolderDiagramRepository | null> {
  const host = getPickerWindow();
  if (!host?.isSecureContext || typeof host.showDirectoryPicker !== "function") {
    throw new DiagramStorageError("unsupported");
  }
  try {
    const directory = await host.showDirectoryPicker({ mode: "read" });
    if (!isFolderDirectoryHandle(directory)) throw new DiagramStorageError("unsupported");
    return new FolderDiagramRepository(directory);
  } catch (error) {
    if (fileSystemErrorName(error) === "AbortError") return null;
    throw folderStorageError(error);
  }
}

export async function restoreRememberedDiagramFolder(): Promise<FolderDiagramRepository | null> {
  if (!isFolderPickerSupported()) return null;
  const directory = await readRememberedFolder();
  if (directory === undefined) return null;
  if (!isFolderDirectoryHandle(directory)) throw new DiagramStorageError("invalid");
  return new FolderDiagramRepository(directory);
}
