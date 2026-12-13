import { DEMO_DESTINATIONS, isDemoPreviewEnabled } from "../routes/demoPolicy";
import useAuthStore from "../store/authStore";

const databaseName = "nodia-demo";
const databaseVersion = 4;
const workspaceSchemaVersion = 1;
const seedVersion = 1;
const workspaceStore = "workspace";
const workspaceKey = "current";
const seedShortcutKey = "nodia_teacher";
const teacherAndCvStores = ["teacherCalendars", "teacherFlashcards", "teacherFlashcardImages", "cvProfiles"] as const;
const financeAndRentalStores = ["personalFinance", "rentals"] as const;
const businessStore = "businesses";
export const demoCvVersionIndexKey = "cv-versions";
type ProductStore = typeof teacherAndCvStores[number] | typeof financeAndRentalStores[number] | typeof businessStore;
type AggregateStore = Exclude<ProductStore, "teacherFlashcardImages">;

export interface DemoWorkspace {
  shortcutKey: string;
  revision: string;
}

type DemoStorageCode = "unavailable" | "blocked" | "version" | "quota" | "invalid" | "conflict" | "failed";

export class DemoStorageError extends Error {
  readonly code: DemoStorageCode;

  constructor(code: DemoStorageCode, cause?: unknown) {
    super(code, { cause });
    this.name = "DemoStorageError";
    this.code = code;
  }
}

function isShortcutKey(value: unknown): value is string {
  return typeof value === "string" && DEMO_DESTINATIONS.some(destination => destination.key === value);
}

function isRevision(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
}

function parseWorkspace(value: unknown): DemoWorkspace {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DemoStorageError("invalid");
  const stored = value as Record<string, unknown>;
  // A saved shortcut to the retired News module falls back to the initial destination.
  const shortcutKey = stored.shortcutKey === "news" ? seedShortcutKey : stored.shortcutKey;
  if (stored.schemaVersion !== workspaceSchemaVersion || stored.seedVersion !== seedVersion ||
      !isShortcutKey(shortcutKey) || !isRevision(stored.revision)) {
    throw new DemoStorageError("invalid");
  }
  return { shortcutKey, revision: stored.revision };
}

function makeWorkspace(shortcutKey: string): DemoWorkspace {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { shortcutKey, revision: Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("") };
}

function putWorkspace(store: IDBObjectStore, workspace: DemoWorkspace): void {
  store.put({ schemaVersion: workspaceSchemaVersion, seedVersion, ...workspace }, workspaceKey);
}

function seedWorkspace(store: IDBObjectStore): DemoWorkspace {
  if (!isShortcutKey(seedShortcutKey)) throw new DemoStorageError("invalid");
  const workspace = makeWorkspace(seedShortcutKey);
  putWorkspace(store, workspace);
  return workspace;
}

function classify(cause: unknown, fallback: DemoStorageCode = "failed"): DemoStorageError {
  if (cause instanceof DemoStorageError) return cause;
  switch (cause instanceof DOMException ? cause.name : null) {
    case "SecurityError":
    case "NotAllowedError":
    case "NotSupportedError":
      return new DemoStorageError("unavailable", cause);
    case "VersionError":
      return new DemoStorageError("version", cause);
    case "QuotaExceededError":
      return new DemoStorageError("quota", cause);
    case "NotFoundError":
    case "DataError":
    case "DataCloneError":
    case "ConstraintError":
      return new DemoStorageError("invalid", cause);
    default:
      return new DemoStorageError(fallback, cause);
  }
}

function abortTransaction(transaction: IDBTransaction | null): void {
  try { transaction?.abort(); } catch { /* The transaction may have finished. */ }
}

function requestError(event: Event, transaction: IDBTransaction): DOMException | null {
  return event.target instanceof IDBRequest ? event.target.error : transaction.error;
}

function openDatabase(signal?: AbortSignal): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    let open: IDBOpenDBRequest;
    try {
      const factory = globalThis.indexedDB;
      if (!factory) throw new DemoStorageError("unavailable");
      open = factory.open(databaseName, databaseVersion);
    } catch (cause) {
      reject(classify(cause, "unavailable"));
      return;
    }

    let abandoned = false;
    let upgradeError: unknown;

    function abandon(error: unknown) {
      if (abandoned) return;
      abandoned = true;
      signal?.removeEventListener("abort", cancel);
      reject(error);
    }

    function cancel() {
      abortTransaction(open.transaction);
      abandon(signal?.reason);
    }

    signal?.addEventListener("abort", cancel, { once: true });
    open.onblocked = () => abandon(new DemoStorageError("blocked"));
    open.onupgradeneeded = ({ oldVersion }) => {
      const transaction = open.transaction;
      if (abandoned) {
        // IndexedDB cannot cancel a queued open. Do not install after reporting it blocked.
        abortTransaction(transaction);
        return;
      }
      if (!transaction) return;
      transaction.addEventListener("error", event => { upgradeError ??= requestError(event, transaction); });
      transaction.addEventListener("abort", () => { upgradeError ??= transaction.error; });
      try {
        if (oldVersion === 0) seedWorkspace(open.result.createObjectStore(workspaceStore));
        if (oldVersion < 2) {
          for (const store of teacherAndCvStores) open.result.createObjectStore(store);
        }
        if (oldVersion < 3) {
          for (const store of financeAndRentalStores) open.result.createObjectStore(store);
        }
        if (oldVersion < 4) open.result.createObjectStore(businessStore);
      } catch (cause) {
        upgradeError = cause;
        abortTransaction(transaction);
      }
    };
    open.onerror = () => abandon(classify(upgradeError ?? open.error));
    open.onsuccess = () => {
      signal?.removeEventListener("abort", cancel);
      if (abandoned) {
        open.result.close();
        return;
      }
      resolve(open.result);
    };
  });
}

type Finish<T> = (value: T) => void;
type Fail = (cause: unknown) => void;

async function transact<T>(
  scope: readonly string[] | "all",
  mode: "readonly" | "readwrite",
  execute: (transaction: IDBTransaction, finish: Finish<T>, fail: Fail) => void,
  signal?: AbortSignal,
): Promise<T> {
  const database = await openDatabase(signal);
  try {
    signal?.throwIfAborted();
    return await new Promise<T>((resolve, reject) => {
      const stores = scope === "all" ? Array.from(database.objectStoreNames) : [...scope];
      const transaction = database.transaction(stores, mode);
      let result: { value: T } | undefined;
      let failure: unknown;

      function cancel() { abortTransaction(transaction); }

      function fail(error: unknown) {
        failure ??= error;
        cancel();
      }

      function versionChanged() {
        fail(new DemoStorageError("version"));
        database.close();
      }

      function cleanUp() {
        signal?.removeEventListener("abort", cancel);
        database.removeEventListener("versionchange", versionChanged);
      }

      signal?.addEventListener("abort", cancel, { once: true });
      database.addEventListener("versionchange", versionChanged);
      transaction.onerror = event => { failure ??= requestError(event, transaction); };
      transaction.onabort = () => {
        cleanUp();
        reject(signal?.aborted ? signal.reason : classify(failure ?? transaction.error));
      };
      transaction.oncomplete = () => {
        cleanUp();
        if (result) resolve(result.value);
        else reject(new DemoStorageError("failed"));
      };

      try {
        execute(transaction, value => { result = { value }; }, fail);
      } catch (cause) {
        fail(cause);
      }
    });
  } catch (cause) {
    if (signal?.aborted && cause === signal.reason) throw cause;
    throw classify(cause);
  } finally {
    database.close();
  }
}

function withRecord(store: IDBObjectStore, key: IDBValidKey, inspect: (value: unknown) => void, fail: Fail): void {
  const request = store.get(key);
  request.onsuccess = () => {
    try { inspect(request.result); } catch (cause) { fail(cause); }
  };
}

export function readDemoWorkspace(signal?: AbortSignal): Promise<DemoWorkspace> {
  return transact([workspaceStore], "readonly", (transaction, finish, fail) => {
    withRecord(transaction.objectStore(workspaceStore), workspaceKey, value => finish(parseWorkspace(value)), fail);
  }, signal);
}

export async function saveDemoShortcut(shortcutKey: string, expectedRevision: string, signal?: AbortSignal): Promise<DemoWorkspace> {
  signal?.throwIfAborted();
  if (!isShortcutKey(shortcutKey) || !isRevision(expectedRevision)) throw new DemoStorageError("invalid");
  return transact([workspaceStore], "readwrite", (transaction, finish, fail) => {
    const store = transaction.objectStore(workspaceStore);
    withRecord(store, workspaceKey, value => {
      if (parseWorkspace(value).revision !== expectedRevision) throw new DemoStorageError("conflict");
      const workspace = makeWorkspace(shortcutKey);
      putWorkspace(store, workspace);
      finish(workspace);
    }, fail);
  }, signal);
}

export function resetDemoWorkspace(signal?: AbortSignal): Promise<DemoWorkspace> {
  return transact("all", "readwrite", (transaction, finish) => {
    for (const store of transaction.objectStoreNames) transaction.objectStore(store).clear();
    finish(seedWorkspace(transaction.objectStore(workspaceStore)));
  }, signal);
}

export async function withVisitorAccess<T>(signal: AbortSignal | undefined, run: (scope: AbortSignal) => Promise<T>): Promise<T> {
  signal?.throwIfAborted();
  const eligible = () => isDemoPreviewEnabled(useAuthStore.getState().sessionStatus === "anonymous");
  if (!eligible()) throw new DOMException("Visitor context ended", "AbortError");

  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  const unsubscribe = useAuthStore.subscribe(() => { if (!eligible()) controller.abort(); });
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    return await run(controller.signal);
  } finally {
    unsubscribe();
    signal?.removeEventListener("abort", cancel);
  }
}

// Separate keys in the existing CV store keep profiles readable on older builds.
export function writeDemoCvVersionIndex<T>(
  update: (index: unknown, source: unknown, store: IDBObjectStore) => { data: unknown; result: T },
  signal?: AbortSignal,
  sourceKey: IDBValidKey = "current",
): Promise<T> {
  return withVisitorAccess(signal, scope => transact<T>(["cvProfiles"], "readwrite", (transaction, finish, fail) => {
    const store = transaction.objectStore("cvProfiles");
    withRecord(store, demoCvVersionIndexKey, index => {
      withRecord(store, sourceKey, record => {
        const next = update(index, record, store);
        store.put(next.data, demoCvVersionIndexKey);
        finish(next.result);
      }, fail);
    }, fail);
  }, scope));
}

export function readDemoRecord(store: ProductStore, key: IDBValidKey, signal?: AbortSignal): Promise<unknown> {
  return withVisitorAccess(signal, scope => transact([store], "readonly", (transaction, finish, fail) => {
    withRecord(transaction.objectStore(store), key, finish, fail);
  }, scope));
}

/** The updater runs inside the request callback and queues all writes synchronously. */
export function writeDemoAggregate<T>(
  store: AggregateStore,
  update: (current: unknown, transaction: IDBTransaction) => { data: unknown; result: T },
  signal?: AbortSignal,
): Promise<T> {
  const stores = store === "teacherFlashcards" ? [store, "teacherFlashcardImages"] : [store];
  return withVisitorAccess(signal, scope => transact<T>(stores, "readwrite", (transaction, finish, fail) => {
    const aggregate = transaction.objectStore(store);
    withRecord(aggregate, "current", current => {
      const next = update(current, transaction);
      aggregate.put(next.data, "current");
      finish(next.result);
    }, fail);
  }, scope));
}
