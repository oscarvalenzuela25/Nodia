import type { DiagramDocument } from "../domain/document";
import {
  DiagramStorageError,
  storageError,
  type BrowserDiagramRepository,
  type DocumentAddress,
  type DocumentSummary,
  type RestoreReceipt,
  type SavedDocument,
} from "../domain/storage";

const databaseName = "nodia-db-library";
const databaseVersion = 1;
const documentVersion: DiagramDocument["schemaVersion"] = 1;
const legacyDatabases = new Set(["drawDB", "nodiaDB", "nodia_fs_store"]);

const documents = "documents";
const summaries = "summaries";
const receipts = "restoreReceipts";
const documentStores = [documents, summaries] as const;
const restoreStores = [...documentStores, receipts] as const;
type StoreName = (typeof restoreStores)[number];
type AddressKey = [DocumentAddress["kind"], string];

interface IndexedDbOptions {
  name?: string;
  indexedDB?: IDBFactory;
}

type ReadRequest = <Value>(
  request: IDBRequest<Value>,
  receive: (value: Value) => void,
) => void;

interface TransactionScope<Result> {
  transaction: IDBTransaction;
  read: ReadRequest;
  done: (result: Result) => void;
}

function addressKey(address: DocumentAddress): AddressKey {
  if ((address.kind !== "diagram" && address.kind !== "template") ||
      typeof address.id !== "string" || address.id === "") {
    throw new DiagramStorageError("invalid");
  }
  return [address.kind, address.id];
}

function uniqueAddresses(addresses: readonly DocumentAddress[]): AddressKey[] {
  const keys = addresses.map(addressKey);
  return [...new Map(keys.map((key) => [JSON.stringify(key), key])).values()];
}

// Capture the reviewed value before opening the database or waiting for another tab.
function snapshot<Value>(value: Value): Value {
  try {
    return structuredClone(value);
  } catch (error) {
    if (error instanceof Error && error.name === "DataCloneError") {
      throw new DiagramStorageError("invalid", { cause: error });
    }
    throw storageError(error);
  }
}

function assertDocumentVersion(document: DiagramDocument): void {
  if (document?.schemaVersion !== documentVersion) {
    throw new DiagramStorageError("invalid");
  }
}

function readDocument(value: unknown): SavedDocument {
  if (value === null || typeof value !== "object") {
    throw new DiagramStorageError("invalid");
  }
  const saved = value as Partial<SavedDocument>;
  if (typeof saved.revision !== "string" || !saved.revision ||
      saved.document?.schemaVersion !== documentVersion) {
    throw new DiagramStorageError("invalid");
  }
  return { document: saved.document, revision: saved.revision };
}

function modificationTime(summary: DocumentSummary): number {
  const timestamp = summary.lastModified === null ? NaN : Date.parse(summary.lastModified);
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function compareSummaries(left: DocumentSummary, right: DocumentSummary): number {
  return modificationTime(right) - modificationTime(left) ||
    left.kind.localeCompare(right.kind) || left.id.localeCompare(right.id);
}

function assertRevision(current: DocumentSummary | undefined, expected: string | null): void {
  if ((current?.revision ?? null) !== expected) {
    throw new DiagramStorageError("conflict");
  }
}

function writeDocument(transaction: IDBTransaction, document: DiagramDocument): SavedDocument {
  const revision = globalThis.crypto.randomUUID();
  const saved: SavedDocument = { document, revision };
  const summary: DocumentSummary = {
    id: document.id,
    kind: document.kind,
    name: document.name,
    database: document.database,
    lastModified: document.metadata.lastModified,
    tableCount: document.content.tables.length,
    revision,
  };
  transaction.objectStore(documents).put(saved, addressKey(document));
  transaction.objectStore(summaries).put(summary);
  return saved;
}

// Queue reads while the native transaction is active. Its request handlers can
// then queue writes in the same transaction, including on browsers that close it early.
function readKeys<Value>(
  store: IDBObjectStore,
  keys: readonly AddressKey[],
  read: ReadRequest,
  receive: (values: Array<Value | undefined>) => void,
): void {
  if (keys.length === 0) {
    receive([]);
    return;
  }

  const values = new Array<Value | undefined>(keys.length);
  let remaining = keys.length;
  keys.forEach((key, index) => {
    read<Value | undefined>(store.get(key), (value) => {
      values[index] = value;
      remaining -= 1;
      if (remaining === 0) receive(values);
    });
  });
}

function transact<Result>(
  database: IDBDatabase,
  stores: StoreName | readonly StoreName[],
  mode: "readonly" | "readwrite",
  work: (scope: TransactionScope<Result>) => void,
): Promise<Result> {
  return new Promise<Result>((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(typeof stores === "string" ? stores : [...stores], mode);
    } catch (error) {
      reject(storageError(error));
      return;
    }

    let result: { value: Result } | undefined;
    let failure: DiagramStorageError | undefined;
    const run = (action: () => void) => {
      try {
        action();
      } catch (error) {
        failure = storageError(error);
        transaction.abort();
      }
    };

    transaction.oncomplete = () => {
      if (result) resolve(result.value);
      else reject(new DiagramStorageError("io"));
    };
    transaction.onabort = () => reject(failure ?? storageError(transaction.error));
    run(() => work({
      transaction,
      read: (request, receive) => {
        request.onsuccess = () => run(() => receive(request.result));
      },
      done: (value) => {
        result = { value };
      },
    }));
  });
}

export function createIndexedDbDiagramRepository({
  name = databaseName,
  indexedDB,
}: IndexedDbOptions = {}): BrowserDiagramRepository {
  let connection: IDBDatabase | undefined;
  let opening: Promise<IDBDatabase> | undefined;

  function connect(): Promise<IDBDatabase> {
    if (connection) return Promise.resolve(connection);
    if (opening) return opening;

    const attempt = new Promise<IDBDatabase>((resolve, reject) => {
      if (legacyDatabases.has(name)) {
        reject(new DiagramStorageError("invalid"));
        return;
      }
      const factory = indexedDB ?? globalThis.indexedDB;
      if (!factory) {
        reject(new DiagramStorageError("unsupported"));
        return;
      }

      const request = factory.open(name, databaseVersion);
      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        reject(new DiagramStorageError("blocked"));
      };
      request.onupgradeneeded = (event) => {
        // A blocked request can resume after the caller has received the error.
        if (blocked) {
          request.transaction?.abort();
          return;
        }
        if (event.oldVersion === 0) {
          const database = request.result;
          database.createObjectStore(documents);
          database.createObjectStore(summaries, { keyPath: ["kind", "id"] });
          database.createObjectStore(receipts, { keyPath: "id" });
        }
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        if (blocked || !restoreStores.every((store) => database.objectStoreNames.contains(store))) {
          database.close();
          if (!blocked) reject(new DiagramStorageError("invalid"));
          return;
        }

        connection = database;
        const clearConnection = () => {
          if (connection === database) connection = undefined;
        };
        database.onclose = clearConnection;
        database.onversionchange = () => {
          clearConnection();
          database.close();
        };
        resolve(database);
      };
    }).catch((error: unknown) => {
      if (error instanceof Error && error.name === "VersionError") {
        throw new DiagramStorageError("blocked", { cause: error });
      }
      throw storageError(error);
    });

    opening = attempt;
    const clearOpening = () => {
      if (opening === attempt) opening = undefined;
    };
    void attempt.then(clearOpening, clearOpening);
    return attempt;
  }

  async function run<Result>(
    stores: StoreName | readonly StoreName[],
    mode: "readonly" | "readwrite",
    work: (scope: TransactionScope<Result>) => void,
  ): Promise<Result> {
    return transact(await connect(), stores, mode, work);
  }

  return {
    hasDocuments() {
      return run<boolean>(summaries, "readonly", ({ transaction, read, done }) => {
        read(transaction.objectStore(summaries).count(), (count) => done(count > 0));
      });
    },

    list() {
      return run<DocumentSummary[]>(summaries, "readonly", ({ transaction, read, done }) => {
        read<DocumentSummary[]>(transaction.objectStore(summaries).getAll(), (values) => {
          done(values.sort(compareSummaries));
        });
      });
    },

    async open(address) {
      const key = addressKey(address);
      return run<SavedDocument>(documents, "readonly", ({ transaction, read, done }) => {
        read<unknown>(transaction.objectStore(documents).get(key), (value) => {
          if (value === undefined) throw new DiagramStorageError("not-found");
          done(readDocument(value));
        });
      });
    },

    async save(document, expectedRevision) {
      const value = snapshot(document);
      assertDocumentVersion(value);
      const key = addressKey(value);
      return run<SavedDocument>(documentStores, "readwrite", ({ transaction, read, done }) => {
        read<DocumentSummary | undefined>(transaction.objectStore(summaries).get(key), (current) => {
          assertRevision(current, expectedRevision);
          done(writeDocument(transaction, value));
        });
      });
    },

    async remove(address, expectedRevision) {
      const key = addressKey(address);
      return run<void>(documentStores, "readwrite", ({ transaction, read, done }) => {
        const summaryStore = transaction.objectStore(summaries);
        read<DocumentSummary | undefined>(summaryStore.get(key), (current) => {
          assertRevision(current, expectedRevision);
          transaction.objectStore(documents).delete(key);
          summaryStore.delete(key);
          done(undefined);
        });
      });
    },

    async readAll(addresses) {
      const keys = addresses ? uniqueAddresses(addresses) : undefined;
      return run<SavedDocument[]>(documents, "readonly", ({ transaction, read, done }) => {
        const documentStore = transaction.objectStore(documents);
        if (keys) {
          readKeys<unknown>(documentStore, keys, read, (values) => {
            done(values.filter((value) => value !== undefined).map(readDocument));
          });
          return;
        }
        read<unknown[]>(documentStore.getAll(), (values) => done(values.map(readDocument)));
      });
    },

    getRestoreReceipt(id) {
      return run<RestoreReceipt | undefined>(receipts, "readonly", ({ transaction, read, done }) => {
        read(transaction.objectStore(receipts).get(id), done);
      });
    },

    async applyRestore(batch) {
      const { receipt, writes, checks } = snapshot(batch);
      return run<RestoreReceipt>(restoreStores, "readwrite", ({ transaction, read, done }) => {
        const receiptStore = transaction.objectStore(receipts);
        read<RestoreReceipt | undefined>(receiptStore.get(receipt.id), (previous) => {
          if (previous !== undefined) {
            done(previous);
            return;
          }

          if (uniqueAddresses(writes.map(({ document }) => document)).length !== writes.length) {
            throw new DiagramStorageError("invalid");
          }
          for (const { document } of writes) assertDocumentVersion(document);

          const conditions = [
            ...checks.map(({ address, revision }) => ({ key: addressKey(address), revision })),
            ...writes.map(({ document, expectedRevision }) =>
              ({ key: addressKey(document), revision: expectedRevision })),
          ];
          readKeys<DocumentSummary>(
            transaction.objectStore(summaries),
            conditions.map(({ key }) => key),
            read,
            (current) => {
              for (const [index, { revision }] of conditions.entries()) {
                assertRevision(current[index], revision);
              }
              for (const { document } of writes) writeDocument(transaction, document);
              receiptStore.add(receipt);
              done(receipt);
            },
          );
        });
      });
    },
  };
}
