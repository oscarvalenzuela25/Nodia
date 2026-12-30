// @vitest-environment node

import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyDiagram, type DocumentKind } from "../../modules/library/domain/document";
import type { DocumentAddress, RestoreBatch } from "../../modules/library/domain/storage";
import { createIndexedDbDiagramRepository } from "../../modules/library/infrastructure/indexedDbDiagramRepository";

// The shared test setup clears browser storage. This suite uses Node's native structured clone.
vi.stubGlobal("localStorage", { clear: () => undefined });

afterEach(() => {
  vi.restoreAllMocks();
});

const name = "test-diagram-library";

function openTabs() {
  const indexedDB = new IDBFactory();
  return {
    indexedDB,
    first: createIndexedDbDiagramRepository({ name, indexedDB }),
    second: createIndexedDbDiagramRepository({ name, indexedDB }),
  };
}

function document(id: string, kind: DocumentKind = "diagram", lastModified: string | null = null) {
  return createEmptyDiagram({ id, kind, name: id, database: "generic", lastModified });
}

function address({ id, kind }: DocumentAddress): DocumentAddress {
  return { id, kind };
}

function openDatabase(indexedDB: IDBFactory, name: string, version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The older connection held the upgrade"));
  });
}

describe("IndexedDB diagram repository", () => {
  it("lists only metadata, orders by date and reads requested addresses in a single snapshot", async () => {
    const { first, second } = openTabs();
    expect(await second.hasDocuments()).toBe(false);
    const older = document("shared-id");
    const newer = document("shared-id", "template", "2026-12-11T17:27:15.000Z");
    const savedDiagram = await first.save(older, null);
    const savedTemplate = await first.save(newer, null);
    const offset = document("offset", "diagram", "2026-12-12T00:05:00+10:00");
    const savedOffset = await first.save(offset, null);

    expect(await second.hasDocuments()).toBe(true);
    expect(await second.list()).toEqual([
      {
        id: newer.id,
        kind: newer.kind,
        name: newer.name,
        database: newer.database,
        lastModified: newer.metadata.lastModified,
        tableCount: 0,
        revision: savedTemplate.revision,
      },
      {
        id: offset.id,
        kind: offset.kind,
        name: offset.name,
        database: offset.database,
        lastModified: offset.metadata.lastModified,
        tableCount: 0,
        revision: savedOffset.revision,
      },
      {
        id: older.id,
        kind: older.kind,
        name: older.name,
        database: older.database,
        lastModified: null,
        tableCount: 0,
        revision: savedDiagram.revision,
      },
    ]);
    expect(await second.open(newer)).toEqual(savedTemplate);
    expect(await second.readAll([newer, document("absent"), older, newer])).toEqual([
      savedTemplate,
      savedDiagram,
    ]);
    expect(await second.readAll([])).toEqual([]);
    expect(await second.readAll()).toHaveLength(3);
    await expect(second.open(document("absent"))).rejects.toMatchObject({ code: "not-found" });
  });

  it("captures the submitted document before waiting to persist", async () => {
    const { first } = openTabs();
    const draft = document("submitted");
    const saving = first.save(draft, null);
    Object.assign(draft, { name: "Edited later" });

    expect((await saving).document.name).toBe("submitted");
    expect((await first.open(draft)).document.name).toBe("submitted");
  });

  it("allows only one writer with the same revision across independent tabs", async () => {
    const { first, second } = openTabs();
    const original = document("shared");
    const { revision } = await first.save(original, null);
    const competing = await Promise.allSettled([
      first.save({ ...original, name: "First edit" }, revision),
      second.save({ ...original, name: "Second edit" }, revision),
    ]);
    const winner = competing.find((result) => result.status === "fulfilled");
    const loser = competing.find((result) => result.status === "rejected");

    expect(winner).toBeDefined();
    expect(loser?.reason).toMatchObject({ code: "conflict" });
    if (!winner) throw new Error("No edit committed");
    expect(await first.open(original)).toEqual(winner.value);
    expect(await second.open(original)).toEqual(winner.value);
    await expect(second.remove(original, revision)).rejects.toMatchObject({ code: "conflict" });
    expect(await first.list()).toMatchObject([{ revision: winner.value.revision }]);
  });

  it("rejects revisions from before deletion when an address is reused", async () => {
    const { first, second } = openTabs();
    const initial = document("recreated");
    const { revision } = await first.save(initial, null);
    await second.remove(initial, revision);
    expect(await first.list()).toEqual([]);
    await expect(first.save(initial, revision)).rejects.toMatchObject({ code: "conflict" });
    await first.save({ ...initial, name: "New document" }, null);

    await expect(second.save(initial, revision)).rejects.toMatchObject({ code: "conflict" });
    expect((await second.open(initial)).document.name).toBe("New document");
  });

  it.each(["checks", "writes"] as const)("rejects a restore if a revision in %s has changed", async (changed) => {
    const { first, second } = openTabs();
    const existing = document("existing");
    const { revision } = await first.save(existing, null);
    const added = document("restored");
    const replacement = { ...existing, name: "Restored content" };
    const outcome = changed === "checks" ? "unchanged" : "replaced";
    const batch: RestoreBatch = {
      receipt: {
        id: "stale-batch",
        entries: [
          { path: "diagrams/new.json", outcome: "imported", address: address(added) },
          { path: "diagrams/existing.json", outcome, address: address(existing) },
        ],
      },
      writes: [
        { document: added, expectedRevision: null },
        ...(changed === "writes" ? [{ document: replacement, expectedRevision: revision }] : []),
      ],
      checks: changed === "checks" ? [{ address: address(existing), revision }] : [],
    };
    const current = await second.save({ ...existing, name: "Updated by the other tab" }, revision);

    await expect(first.applyRestore(batch)).rejects.toMatchObject({ code: "conflict" });
    expect(await second.getRestoreReceipt(batch.receipt.id)).toBeUndefined();
    expect(await second.readAll()).toEqual([current]);
    expect(await second.list()).toMatchObject([{ id: existing.id, revision: current.revision }]);
  });

  it("commits a shared restore receipt once and returns it on later retries", async () => {
    const { first, second } = openTabs();
    const original = document("retained");
    const { revision } = await first.save(original, null);
    const restored = document("added-template", "template");
    const batch: RestoreBatch = {
      receipt: {
        id: "same-input-and-decisions",
        entries: [
          { path: "templates/import.json", address: address(restored), outcome: "copied" },
          { path: "diagrams/current.json", address: address(original), outcome: "unchanged" },
        ],
      },
      writes: [{ document: restored, expectedRevision: null }],
      checks: [{ address: address(original), revision }],
    };

    expect(await Promise.all([first.applyRestore(batch), second.applyRestore(batch)])).toEqual([
      batch.receipt,
      batch.receipt,
    ]);
    expect(await second.getRestoreReceipt(batch.receipt.id)).toEqual(batch.receipt);
    expect(await second.list()).toHaveLength(2);
    await second.save({ ...original, name: "Current edit" }, revision);
    const restoredRevision = (await second.open(restored)).revision;
    const updated = await second.save({ ...restored, name: "Edited template" }, restoredRevision);
    expect(await first.applyRestore(batch)).toEqual(batch.receipt);
    expect(await first.open(restored)).toEqual(updated);
  });

  it("rejects two writes to the same address in one restore", async () => {
    const { first, second } = openTabs();
    const added = document("repeated");
    const batch: RestoreBatch = {
      receipt: { id: "duplicate-address", entries: [] },
      checks: [],
      writes: [
        { document: added, expectedRevision: null },
        { document: { ...added, name: "Duplicate write" }, expectedRevision: null },
      ],
    };

    await expect(first.applyRestore(batch)).rejects.toMatchObject({ code: "invalid" });
    expect(await second.getRestoreReceipt(batch.receipt.id)).toBeUndefined();
    expect(await second.list()).toEqual([]);
  });

  it("stores a receipt for a restore containing only skipped entries", async () => {
    const { first, second } = openTabs();
    const batch: RestoreBatch = {
      receipt: { id: "skipped", entries: [{ path: "diagrams/skip.json", outcome: "skipped" }] },
      writes: [],
      checks: [],
    };

    expect(await first.applyRestore(batch)).toEqual(batch.receipt);
    expect(await second.getRestoreReceipt(batch.receipt.id)).toEqual(batch.receipt);
    expect(await second.list()).toEqual([]);
  });

  it("rolls back writes and the receipt after all requests succeed but the transaction aborts", async () => {
    const { first, second } = openTabs();
    const existing = document("existing");
    const original = await first.save(existing, null);
    const added = document("new");
    const batch: RestoreBatch = {
      receipt: {
        id: "interrupted-batch",
        entries: [{ path: "diagrams/new.json", address: address(added), outcome: "imported" }],
      },
      checks: [],
      writes: [
        { document: added, expectedRevision: null },
        { document: { ...existing, name: "Replacement" }, expectedRevision: original.revision },
      ],
    };

    const add = IDBObjectStore.prototype.add;
    const interrupted = vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(
      function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        const request = add.call(this, value, key);
        if (this.name === "restoreReceipts") {
          request.addEventListener("success", () => this.transaction.abort());
        }
        return request;
      },
    );

    await expect(first.applyRestore(batch)).rejects.toMatchObject({ code: "io" });
    expect(await second.getRestoreReceipt(batch.receipt.id)).toBeUndefined();
    expect(await second.readAll()).toEqual([original]);
    expect(await second.list()).toMatchObject([{ id: existing.id, revision: original.revision }]);

    interrupted.mockRestore();
    expect(await second.applyRestore(batch)).toEqual(batch.receipt);
    expect(await first.readAll()).toHaveLength(2);
  });

  it("propagates a quota failure and retains the committed document and its summary", async () => {
    const { first, second } = openTabs();
    const original = await first.save(document("quota"), null);
    const put = IDBObjectStore.prototype.put;
    const quota = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(
      function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        if (this.name === "summaries") throw new DOMException("No space left", "QuotaExceededError");
        return put.call(this, value, key);
      },
    );

    const changed = { ...original.document, name: "Quota failed" };
    await expect(first.save(changed, original.revision)).rejects.toMatchObject({ code: "quota" });
    expect(await second.open(original.document)).toEqual(original);
    expect(await second.list()).toMatchObject([{ name: original.document.name, revision: original.revision }]);

    quota.mockRestore();
    expect((await first.save(changed, original.revision)).document).toEqual(changed);
  });

  it("releases an old connection for another tab's upgrade and reports an incompatible version", async () => {
    const { indexedDB, first } = openTabs();
    await first.save(document("before-versionchange"), null);
    const newer = await openDatabase(indexedDB, name, 2);
    expect(newer.version).toBe(2);
    newer.close();

    await expect(first.list()).rejects.toMatchObject({ code: "blocked" });
    await expect(first.save(document("after-versionchange"), null)).rejects.toMatchObject({ code: "blocked" });
  });

  it("keeps the database separate from the protected legacy storage names", async () => {
    const indexedDB = new IDBFactory();
    const open = vi.spyOn(indexedDB, "open");
    for (const legacyName of ["drawDB", "nodiaDB", "nodia_fs_store"]) {
      const repository = createIndexedDbDiagramRepository({ name: legacyName, indexedDB });
      await expect(repository.save(document("new"), null)).rejects.toMatchObject({ code: "invalid" });
    }
    expect(open).not.toHaveBeenCalled();

    const repository = createIndexedDbDiagramRepository({ indexedDB });
    await repository.save(document("new"), null);
    expect(await indexedDB.databases()).toEqual([{ name: "nodia-db-library", version: 1 }]);
  });
});
