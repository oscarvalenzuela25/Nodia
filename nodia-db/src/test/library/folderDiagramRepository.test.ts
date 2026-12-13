/// <reference types="node" />
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyDiagram } from "../../modules/library/domain/document";
import {
  FolderCreationError,
  FolderDiagramRepository,
  folderFilename,
  isFolderPickerSupported,
  pickDiagramFolder,
} from "../../modules/library/infrastructure/folderDiagramRepository";
import type { FolderDirectoryHandle, FolderFileHandle, FolderPermissionMode } from "../../modules/library/infrastructure/folder/types";

class MemoryFile implements FolderFileHandle {
  readonly kind = "file";
  readonly name: string;
  readonly lastModified: number;
  contents: string;
  closeError?: Error;
  onWrite?: () => void;

  constructor(name: string, contents = "", lastModified = 1_700_000_000_000) {
    this.name = name;
    this.contents = contents;
    this.lastModified = lastModified;
  }

  getFile = vi.fn(async () => {
    const bytes = new TextEncoder().encode(this.contents);
    return {
      size: bytes.byteLength,
      lastModified: this.lastModified,
      arrayBuffer: async () => bytes.buffer,
    };
  });

  abort = vi.fn(async () => undefined);
  close = vi.fn(async () => {
    if (this.closeError) throw this.closeError;
    this.contents = this.#pending;
  });

  createWritable = vi.fn(async () => ({
    write: async (bytes: Uint8Array<ArrayBuffer>) => {
      this.#pending = new TextDecoder().decode(bytes);
      this.onWrite?.();
    },
    close: this.close,
    abort: this.abort,
  }));

  #pending = "";
}

class MemoryFolder implements FolderDirectoryHandle {
  readonly kind = "directory";
  readonly name = "Synthetic folder";
  readonly files = new Map<string, MemoryFile>();
  readonly directories = new Set<string>();
  readonly states: Record<FolderPermissionMode, PermissionState> = {
    read: "granted",
    readwrite: "granted",
  };
  newFile?: (name: string) => MemoryFile;

  removeEntry = vi.fn(async (filename: string) => {
    if (!this.files.delete(filename)) throw new DOMException(filename, "NotFoundError");
  });
  getFileHandle = vi.fn(async (filename: string, options?: { create?: boolean }) => {
    if (this.directories.has(filename)) throw new DOMException(filename, "TypeMismatchError");

    let file = this.files.get(filename);
    if (!file && options?.create) {
      file = this.newFile?.(filename) ?? new MemoryFile(filename);
      this.files.set(filename, file);
    }
    if (!file) throw new DOMException(filename, "NotFoundError");
    return file;
  });
  queryPermission = vi.fn(async ({ mode }: { mode: FolderPermissionMode }) => this.states[mode]);
  requestPermission = vi.fn(async ({ mode }: { mode: FolderPermissionMode }) => this.states[mode]);

  async *values() {
    yield* this.files.values();
    for (const name of this.directories) yield { kind: "directory", name } as const;
  }
}

function folderWith(...files: MemoryFile[]) {
  const folder = new MemoryFolder();
  files.forEach((file) => folder.files.set(file.name, file));
  return folder;
}

function historical(title: string, id = "original-id") {
  return JSON.stringify({
    diagramId: id,
    name: title,
    database: "postgresql",
    tables: [],
    references: [],
    areas: [],
    views: [],
    notes: [],
    zoom: 1,
    pan: { x: 0, y: 0 },
  });
}

const newDocument = () => createEmptyDiagram({
  id: "new-diagram",
  name: "New diagram",
  database: "postgresql",
});

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("folder selection and permissions", () => {
  it("gates the native picker on a secure context and asks for read access first", async () => {
    const folder = folderWith();
    const picker = vi.fn(async () => folder);
    vi.stubGlobal("showDirectoryPicker", picker);
    vi.stubGlobal("isSecureContext", false);

    expect(isFolderPickerSupported()).toBe(false);
    await expect(pickDiagramFolder()).rejects.toMatchObject({ code: "unsupported" });
    expect(picker).not.toHaveBeenCalled();

    vi.stubGlobal("isSecureContext", true);
    expect(isFolderPickerSupported()).toBe(true);
    const selection = pickDiagramFolder();
    expect(picker).toHaveBeenCalledWith({ mode: "read" });
    expect((await selection)?.folderName).toBe(folder.name);
  });

  it("keeps cancellation distinct from denial and never prompts during automatic operations", async () => {
    const folder = folderWith(new MemoryFile("schema.json", historical("Existing")));
    const repository = new FolderDiagramRepository(folder);
    vi.stubGlobal("showDirectoryPicker", vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError")));
    vi.stubGlobal("isSecureContext", true);
    expect(await pickDiagramFolder()).toBeNull();

    folder.states.read = "prompt";
    await expect(repository.list()).rejects.toMatchObject({ code: "permission" });
    expect(folder.requestPermission).not.toHaveBeenCalled();

    folder.states.read = "denied";
    expect(await repository.requestPermission("read")).toBe("denied");

    folder.states.read = "granted";
    folder.states.readwrite = "prompt";
    const opened = await repository.open("schema.json");
    await expect(repository.save("schema.json", opened.document, opened.revision)).rejects.toMatchObject({ code: "permission" });
    expect(folder.requestPermission).toHaveBeenCalledTimes(1);
  });
});

describe("folder snapshots", () => {
  it("lists compatible JSON by disk recency and reports malformed and oversized JSON individually", async () => {
    const oversized = new MemoryFile("large.json");
    const readBytes = vi.fn(async () => new ArrayBuffer(0));
    oversized.getFile.mockResolvedValue({ size: 17 * 1024 * 1024, lastModified: 1, arrayBuffer: readBytes });
    const folder = folderWith(
      new MemoryFile("old.json", historical("Older"), 1),
      new MemoryFile("NEW.JSON", historical("Newer", "recent-id"), 2),
      new MemoryFile("invalid.json", "{bad"),
      new MemoryFile("settings.json", '{"name":"Settings","theme":"dark"}'),
      new MemoryFile("notes.md", "outside inventory"),
      oversized,
    );
    folder.directories.add("subdirectory.json");
    const repository = new FolderDiagramRepository(folder);

    const result = await repository.list();
    expect(result.documents.map(({ filename, name }) => ({ filename, name }))).toEqual([
      { filename: "NEW.JSON", name: "Newer" },
      { filename: "old.json", name: "Older" },
    ]);
    expect(result.issues).toMatchObject([
      { filename: "invalid.json", code: "invalid", empty: false },
      { filename: "settings.json", code: "invalid", empty: false },
      { filename: "large.json", code: "limit" },
    ]);
    expect(readBytes).not.toHaveBeenCalled();
    const otherJson = result.issues.find((issue) => issue.filename === "settings.json");
    expect(otherJson?.revision).toBeTruthy();
    await expect(repository.remove("settings.json", otherJson!.revision!)).rejects.toMatchObject({ code: "invalid" });
    expect(folder.removeEntry).not.toHaveBeenCalled();
  });

  it("opens a historical diagram without metadata using the file name and a stable ID", async () => {
    const file = new MemoryFile("viejo.json", '{"tables":[]}');
    const repository = new FolderDiagramRepository(folderWith(file));
    const opened = await repository.open(file.name);
    file.contents = '{"database":"generic","tables":[]}';

    expect(opened.document.name).toBe("viejo");
    expect((await repository.open(file.name)).document.id).toBe(opened.document.id);
  });

  it("preserves the logical identity while the filename remains an independent lookup", async () => {
    const file = new MemoryFile("cuentas diciembre.json", historical("Contabilidad", "accounting-id"));
    const folder = folderWith(file);
    const repository = new FolderDiagramRepository(folder);
    const opened = await repository.open(file.name);
    expect(opened.document).toMatchObject({ id: "accounting-id", name: "Contabilidad" });

    const changed = { ...opened.document, name: "Contabilidad actualizada" };
    const saved = await repository.save(file.name, changed, opened.revision);
    expect(saved.revision).not.toBe(opened.revision);
    expect(await repository.open(file.name)).toEqual(saved);

    await expect(repository.save(file.name, { ...changed, id: "other-id" }, saved.revision)).rejects.toMatchObject({ code: "conflict" });
    await expect(repository.open("../cuentas diciembre.json")).rejects.toMatchObject({ code: "invalid" });
  });
});

describe("folder commits", () => {
  it("does not write before the expected revision matches and detects a same-size external edit", async () => {
    const file = new MemoryFile("schema.json", historical("Alpha"));
    const repository = new FolderDiagramRepository(folderWith(file));
    const original = await repository.open(file.name);
    file.contents = historical("Bravo");

    await expect(repository.save(file.name, { ...original.document, name: "Local" }, original.revision)).rejects.toMatchObject({ code: "conflict" });
    expect(file.createWritable).not.toHaveBeenCalled();
    expect(file.contents).toBe(historical("Bravo"));
  });

  it("aborts a staged stream if an external edit becomes observable before close", async () => {
    const file = new MemoryFile("schema.json", historical("Alpha"));
    const repository = new FolderDiagramRepository(folderWith(file));
    const original = await repository.open(file.name);
    file.onWrite = () => { file.contents = historical("External edit"); };

    await expect(repository.save(file.name, { ...original.document, name: "Local" }, original.revision)).rejects.toMatchObject({ code: "conflict" });
    expect(file.abort).toHaveBeenCalledOnce();
    expect(file.close).not.toHaveBeenCalled();
    expect(file.contents).toBe(historical("External edit"));
  });

  it("preserves the prior revision when close fails, then accepts an explicit retry", async () => {
    const file = new MemoryFile("schema.json", historical("Alpha"));
    const repository = new FolderDiagramRepository(folderWith(file));
    const original = await repository.open(file.name);
    const draft = { ...original.document, name: "Unsaved draft" };
    file.closeError = new DOMException("disk quota", "QuotaExceededError");

    await expect(repository.save(file.name, draft, original.revision)).rejects.toMatchObject({ code: "quota" });
    expect(file.close).toHaveBeenCalledOnce();
    expect(file.abort).toHaveBeenCalledOnce();
    expect(await repository.open(file.name)).toEqual(original);

    file.closeError = undefined;
    const result = await repository.save(file.name, draft, original.revision);
    expect(await repository.open(file.name)).toEqual(result);
  });

  it("serializes overlapping writers before reading the same base revision", async () => {
    const file = new MemoryFile("schema.json", historical("Before"));
    const directory = folderWith(file);
    const first = new FolderDiagramRepository(directory);
    const other = new FolderDiagramRepository(directory);
    const original = await first.open(file.name);
    const firstWrite = first.save(file.name, { ...original.document, name: "First" }, original.revision);
    const secondWrite = other.save(file.name, { ...original.document, name: "Second" }, original.revision);

    const [result, conflict] = await Promise.allSettled([firstWrite, secondWrite]);
    expect(result).toMatchObject({ status: "fulfilled" });
    expect(conflict).toMatchObject({ status: "rejected", reason: { code: "conflict" } });
    expect(file.close).toHaveBeenCalledOnce();
  });

  it("does not overwrite an entry created externally during a new-file request", async () => {
    const folder = folderWith();
    folder.newFile = (filename) => new MemoryFile(filename, historical("Concurrent file"));
    const repository = new FolderDiagramRepository(folder);

    await expect(repository.create("same.json", newDocument())).rejects.toMatchObject({ code: "conflict" });
    expect(folder.files.get("same.json")?.contents).toBe(historical("Concurrent file"));
    expect(folder.removeEntry).not.toHaveBeenCalled();
  });

  it("reports an empty entry left by a failed create so it can be removed by its observed revision", async () => {
    const folder = folderWith();
    folder.newFile = (filename) => {
      const file = new MemoryFile(filename);
      file.closeError = new DOMException("disk quota", "QuotaExceededError");
      return file;
    };
    const repository = new FolderDiagramRepository(folder);

    const error = await repository.create("copy.json", newDocument()).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(FolderCreationError);
    expect(error).toMatchObject({ filename: "copy.json", entryState: "empty", code: "quota" });
    expect(folder.removeEntry).not.toHaveBeenCalled();

    const { issues } = await repository.list();
    const [issue] = issues;
    expect(issue).toMatchObject({ filename: "copy.json", empty: true, code: "invalid" });
    expect(issue.revision).toBeTruthy();
    await repository.remove(issue.filename, issue.revision!);
    expect(await repository.list()).toEqual({ documents: [], issues: [] });
  });

  it("copies into a fresh name and refuses deletion of a replaced copy until reopened", async () => {
    const base = new MemoryFile("schema.json", historical("Shared source"));
    const folder = folderWith(base);
    const repository = new FolderDiagramRepository(folder);
    const original = await repository.open(base.name);

    const duplicate = await repository.duplicate(base.name, original.revision, {
      filename: "copy.json",
      id: "new-identity",
      name: "Copy",
    });
    expect(duplicate.document).toMatchObject({ id: "new-identity", name: "Copy" });
    expect(await repository.open(base.name)).toEqual(original);

    const copy = folder.files.get("copy.json")!;
    copy.contents = historical("External", "external-id");
    await expect(repository.remove(copy.name, duplicate.revision)).rejects.toMatchObject({ code: "conflict" });
    expect(folder.removeEntry).not.toHaveBeenCalled();

    const reopened = await repository.open(copy.name);
    await repository.remove(copy.name, reopened.revision);
    expect(await repository.open(base.name)).toEqual(original);
    await expect(repository.open(copy.name)).rejects.toMatchObject({ code: "not-found" });
  });
});

it("produces portable JSON filenames while preserving the title's Unicode text", () => {
  expect(folderFilename(" Fábrica / 2026.JSON ")).toBe("Fábrica - 2026.json");
  expect(folderFilename("NUL")).toBe("_NUL.json");
  expect(() => folderFilename("  ")).toThrow();
});
