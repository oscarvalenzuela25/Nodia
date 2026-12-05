import { File as NodeFile } from "node:buffer";
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InvoiceDraftStorageScope } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraftStorage";

const loadStorage = () => import("../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraftStorage");
const scope: InvoiceDraftStorageScope = { actorId: "42", sessionId: "signed-in-session", businessId: "business-A" };
type StoredRecord = { id: string; tabId: string; ciphertext: ArrayBuffer };
type DatabaseRequest<T> = { onsuccess?: () => void; result?: T };

// Keep the IndexedDB boundary in memory while running the real cryptography,
// queue, key lifetime and record handling. The browser QA covers actual reload.
function mockIndexedDb() {
  const stores = new Map<string, Map<string, StoredRecord>>();
  const database = {
    close() {},
    createObjectStore(name: string) {
      stores.set(name, new Map());
      return { createIndex() {} };
    },
    transaction() {
      let requests = 0;
      let finished = false;
      function finish() {
        if (!finished && requests === 0) {
          finished = true;
          transaction.oncomplete?.();
        }
      }
      function makeRequest<T>(action: () => T): DatabaseRequest<T> {
        const response: DatabaseRequest<T> = {};
        requests++;
        queueMicrotask(() => {
          if (finished) return;
          response.result = action();
          response.onsuccess?.();
          requests--;
          finish();
        });
        return response;
      }
      const transaction = {
        oncomplete: undefined as (() => void) | undefined,
        abort() { finished = true; },
        objectStore(name: string) {
          const records = stores.get(name)!;
          return {
            get: (id: string) => makeRequest(() => records.get(id)),
            put: (record: StoredRecord) => makeRequest(() => records.set(record.id, record)),
            delete: (id: string) => makeRequest(() => records.delete(id)),
            index: () => ({
              getAllKeys: (tabId: string) => makeRequest(() =>
                [...records.values()].filter(record => record.tabId === tabId).map(record => record.id)),
            }),
          };
        },
      };
      queueMicrotask(finish);
      return transaction;
    },
  };
  vi.stubGlobal("indexedDB", {
    open() {
      const request = {
        result: database,
        onupgradeneeded: undefined as (() => void) | undefined,
        onsuccess: undefined as (() => void) | undefined,
      };
      queueMicrotask(() => {
        if (stores.size === 0) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  });
  return stores;
}

const exampleFile = () => new File([new Uint8Array([37, 80, 68, 70, 0, 255])],
  "Recibo árido.pdf", { type: "application/pdf", lastModified: 123_456 });

beforeEach(() => {
  window.sessionStorage.clear();
  vi.resetModules();
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("File", NodeFile);
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("reloadable OCR draft storage", () => {
  it("restores the encrypted review and exact file across module reload, with one PDF encryption for review edits", async () => {
    const stores = mockIndexedDb();
    const storage = await loadStorage();
    const file = exampleFile();
    const readBytes = vi.spyOn(file, "arrayBuffer");

    await storage.writeStoredInvoiceOcrDraft(scope, { data: "Primera revisión", file });
    await storage.writeStoredInvoiceOcrDraft(scope, { data: "Revisión corregida", file });
    expect(readBytes).toHaveBeenCalledTimes(1);
    expect([...stores.values()].map(records => records.size)).toEqual([1, 1]);
    expect([...stores.values()].flatMap(records => [...records.values()]).every(record =>
      Object.prototype.toString.call(record.ciphertext) === "[object ArrayBuffer]" &&
      !new TextDecoder().decode(record.ciphertext).includes(file.name),
    )).toBe(true);
    expect(Object.values(window.sessionStorage).join(" ")).not.toMatch(/Revisión|Recibo/);

    vi.resetModules();
    const restored = await (await loadStorage()).readStoredInvoiceOcrDraft(scope);
    expect(restored?.data).toBe("Revisión corregida");
    expect(restored?.file).toMatchObject({ name: file.name, type: file.type, lastModified: file.lastModified });
    expect(new Uint8Array(await restored!.file.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70, 0, 255]));
  });

  it("isolates actor, business, session and unmarked tabs, and clears both records on discard", async () => {
    const stores = mockIndexedDb();
    const storage = await loadStorage();
    const contents = { data: "review", file: exampleFile() };
    await storage.writeStoredInvoiceOcrDraft(scope, contents);
    for (const other of [
      { ...scope, actorId: "71" }, { ...scope, sessionId: "new-session" }, { ...scope, businessId: "business-B" },
    ]) {
      await expect(storage.readStoredInvoiceOcrDraft(other)).resolves.toBeUndefined();
      await storage.removeStoredInvoiceOcrDraft(other);
    }
    expect((await storage.readStoredInvoiceOcrDraft(scope))?.data).toBe(contents.data);

    await storage.removeStoredInvoiceOcrDraft(scope);
    expect([...stores.values()].map(records => records.size)).toEqual([0, 0]);
    await storage.writeStoredInvoiceOcrDraft(scope, contents);
    window.sessionStorage.clear();
    vi.resetModules();
    await expect((await loadStorage()).readStoredInvoiceOcrDraft(scope)).resolves.toBeUndefined();
  });

  it("invalidates the tab key synchronously and keeps a queued write from recreating a draft after logout", async () => {
    const stores = mockIndexedDb();
    const storage = await loadStorage();
    const contents = { data: "review", file: exampleFile() };
    await storage.writeStoredInvoiceOcrDraft(scope, contents);
    const queuedWrite = storage.writeStoredInvoiceOcrDraft(scope, { ...contents, data: "late save" });
    const rejected = expect(queuedWrite).rejects.toThrow("invoice_draft_storage_stale");
    const cleanup = storage.clearInvoiceOcrDraftStorage();
    expect(window.sessionStorage.length).toBe(0);
    await rejected;
    await cleanup;
    expect([...stores.values()].map(records => records.size)).toEqual([0, 0]);
    await expect(storage.readStoredInvoiceOcrDraft(scope)).resolves.toBeUndefined();
  });

  it("surfaces corrupted ciphertext and allows the authenticated scope to discard it", async () => {
    const stores = mockIndexedDb();
    const storage = await loadStorage();
    await storage.writeStoredInvoiceOcrDraft(scope, { data: "review", file: exampleFile() });
    const [record] = [...stores.values()][0].values();
    const ciphertext = new Uint8Array(record.ciphertext);
    ciphertext[0] ^= 1;
    await expect(storage.readStoredInvoiceOcrDraft(scope)).rejects.toHaveProperty("name", "OperationError");
    await storage.removeStoredInvoiceOcrDraft(scope);
    await expect(storage.readStoredInvoiceOcrDraft(scope)).resolves.toBeUndefined();
  });
});
