export type InvoiceDraftStorageScope = Readonly<{ actorId: string; sessionId: string; businessId: string }>;

type DraftContents = Readonly<{ data: string; file: File }>;
type TabMarker = { tabId: string; actorId: string; sessionId: string; secret: string };
type TabAccess = { raw: string; marker: TabMarker };
type FileReference = { id: string; attachmentId: string };
type SealedRecord = FileReference & { tabId: string; iv: Uint8Array<ArrayBuffer>; ciphertext: ArrayBuffer };
type StoredMetadata = { data: string; filename: string; mimeType: string; lastModified: number };

const databaseName = "nodia-invoice-ocr-drafts";
const databaseVersion = 1;
const metadataStore = "metadata";
const attachmentStore = "attachments";
const tabIndex = "tabId";
const tabMarkerKey = "nodia.invoice-ocr-drafts.v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const fileReferences = new WeakMap<File, FileReference>();
let cachedKey: { access: string; key: Promise<CryptoKey> } | undefined;
let generation = 0;
let storageQueue: Promise<void> = Promise.resolve();

function serialize<T>(work: () => Promise<T>): Promise<T> {
  const result = storageQueue.then(work);
  storageQueue = result.then(() => undefined, () => undefined);
  return result;
}

function browserCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) throw new Error("invoice_draft_storage_unavailable");
  return globalThis.crypto;
}

function browserStorage(): Storage {
  if (typeof window === "undefined") throw new Error("invoice_draft_storage_unavailable");
  return window.sessionStorage;
}

function parseMarker(raw: string): TabMarker {
  const candidate: Partial<TabMarker> | null = JSON.parse(raw);
  if (!candidate || typeof candidate.actorId !== "string" || typeof candidate.sessionId !== "string" ||
      typeof candidate.tabId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(candidate.tabId) ||
      typeof candidate.secret !== "string" || !/^[0-9a-f]{64}$/.test(candidate.secret)) {
    throw new Error("invoice_draft_storage_invalid");
  }
  return {
    tabId: candidate.tabId, actorId: candidate.actorId, sessionId: candidate.sessionId, secret: candidate.secret,
  };
}

function readTabAccess(): TabAccess | undefined {
  const raw = browserStorage().getItem(tabMarkerKey);
  return raw === null ? undefined : { raw, marker: parseMarker(raw) };
}

function sameAccount(marker: TabMarker, scope: InvoiceDraftStorageScope): boolean {
  return marker.actorId === scope.actorId && marker.sessionId === scope.sessionId;
}

function newTabAccess(scope: InvoiceDraftStorageScope): TabAccess {
  const crypto = browserCrypto();
  const marker = {
    actorId: scope.actorId, sessionId: scope.sessionId, tabId: crypto.randomUUID(),
    secret: Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join(""),
  };
  const raw = JSON.stringify(marker);
  browserStorage().setItem(tabMarkerKey, raw);
  return { raw, marker };
}

function assertCurrent(opGeneration: number, access?: TabAccess): void {
  if (opGeneration !== generation || (access && browserStorage().getItem(tabMarkerKey) !== access.raw)) {
    throw new Error("invoice_draft_storage_stale");
  }
}

function importKey(access: TabAccess): Promise<CryptoKey> {
  if (cachedKey?.access === access.raw) return cachedKey.key;
  const crypto = browserCrypto();
  const keyBytes = Uint8Array.from({ length: 32 }, (_, index) =>
    Number.parseInt(access.marker.secret.slice(index * 2, index * 2 + 2), 16));
  const key = crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt", "decrypt"])
    .finally(() => keyBytes.fill(0));
  cachedKey = { access: access.raw, key };
  return key;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("invoice_draft_storage_unavailable"));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    let blocked = false;
    request.onupgradeneeded = () => {
      for (const name of [metadataStore, attachmentStore]) {
        request.result.createObjectStore(name, { keyPath: "id" }).createIndex(tabIndex, "tabId");
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) database.close();
      else {
        database.onversionchange = () => database.close();
        resolve(database);
      }
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("invoice_draft_storage_unavailable"));
    };
    request.onerror = () => reject(request.error ?? new Error("invoice_draft_storage_unavailable"));
  });
}

async function transact<T>(mode: IDBTransactionMode, schedule: (transaction: IDBTransaction) => () => T): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction([metadataStore, attachmentStore], mode);
      transaction.onabort = () => reject(transaction.error ?? new Error("invoice_draft_storage_aborted"));
      try {
        const result = schedule(transaction);
        transaction.oncomplete = () => {
          try { resolve(result()); } catch (error) { reject(error); }
        };
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

function draftKey(scope: InvoiceDraftStorageScope, marker: TabMarker): string {
  return JSON.stringify([marker.tabId, scope.businessId]);
}

function authenticatedData(
  scope: InvoiceDraftStorageScope, marker: TabMarker, attachmentId: string, part: "metadata" | "attachment",
): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify([databaseVersion, marker.tabId, scope.actorId, scope.sessionId, scope.businessId, attachmentId, part]));
}

async function seal(
  ref: FileReference, marker: TabMarker, key: CryptoKey, data: BufferSource, additionalData: Uint8Array<ArrayBuffer>,
): Promise<SealedRecord> {
  const crypto = browserCrypto();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, data);
  return { ...ref, tabId: marker.tabId, iv, ciphertext };
}

function unseal(record: SealedRecord, key: CryptoKey, additionalData: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  return browserCrypto().subtle.decrypt({ name: "AES-GCM", iv: record.iv, additionalData }, key, record.ciphertext);
}

function decodeMetadata(bytes: ArrayBuffer): StoredMetadata {
  const contents: Partial<StoredMetadata> | null = JSON.parse(decoder.decode(bytes));
  if (!contents || typeof contents.data !== "string" || typeof contents.filename !== "string" ||
      typeof contents.mimeType !== "string" || typeof contents.lastModified !== "number" ||
      !Number.isSafeInteger(contents.lastModified)) throw new Error("invoice_draft_storage_invalid");
  return { data: contents.data, filename: contents.filename, mimeType: contents.mimeType, lastModified: contents.lastModified };
}

function removeTabRecords(tabId: string): Promise<void> {
  return transact("readwrite", transaction => {
    for (const name of [metadataStore, attachmentStore]) {
      const store = transaction.objectStore(name);
      const lookup: IDBRequest<IDBValidKey[]> = store.index(tabIndex).getAllKeys(tabId);
      lookup.onsuccess = () => {
        for (const key of lookup.result) store.delete(key);
      };
    }
    return () => undefined;
  });
}

export function readStoredInvoiceOcrDraft(scope: InvoiceDraftStorageScope): Promise<DraftContents | undefined> {
  const opGeneration = generation;
  return serialize(async () => {
    assertCurrent(opGeneration);
    const access = readTabAccess();
    if (!access || !sameAccount(access.marker, scope)) return undefined;
    const { marker } = access;
    const id = draftKey(scope, marker);
    const { metadata, attachment } = await transact("readonly", transaction => {
      assertCurrent(opGeneration, access);
      const metadata: IDBRequest<SealedRecord | undefined> = transaction.objectStore(metadataStore).get(id);
      const attachment: IDBRequest<SealedRecord | undefined> = transaction.objectStore(attachmentStore).get(id);
      return () => ({ metadata: metadata.result, attachment: attachment.result });
    });
    assertCurrent(opGeneration, access);
    if (!metadata && !attachment) return undefined;
    if (!metadata || !attachment || metadata.attachmentId !== attachment.attachmentId) throw new Error("invoice_draft_storage_invalid");
    const key = await importKey(access);
    const attachmentId = metadata.attachmentId;
    const [details, content] = await Promise.all([
      unseal(metadata, key, authenticatedData(scope, marker, attachmentId, "metadata")),
      unseal(attachment, key, authenticatedData(scope, marker, attachmentId, "attachment")),
    ]);
    assertCurrent(opGeneration, access);
    const { data, filename, mimeType, lastModified } = decodeMetadata(details);
    const file = new File([content], filename, { type: mimeType, lastModified });
    fileReferences.set(file, { id, attachmentId });
    return { data, file };
  });
}

export function writeStoredInvoiceOcrDraft(scope: InvoiceDraftStorageScope, contents: DraftContents): Promise<void> {
  const opGeneration = generation;
  return serialize(async () => {
    assertCurrent(opGeneration);
    const previous = readTabAccess();
    const access = previous && sameAccount(previous.marker, scope) ? previous : newTabAccess(scope);
    if (previous && access !== previous) void removeTabRecords(previous.marker.tabId).catch(() => undefined);
    const { marker } = access;
    const id = draftKey(scope, marker);
    const { file, data } = contents;
    const key = await importKey(access);
    assertCurrent(opGeneration, access);
    const encoded = encoder.encode(JSON.stringify({ data, filename: file.name, mimeType: file.type, lastModified: file.lastModified }));
    const sealMetadata = (ref: FileReference) =>
      seal(ref, marker, key, encoded, authenticatedData(scope, marker, ref.attachmentId, "metadata"));

    const previousFile = fileReferences.get(file);
    if (previousFile?.id === id) {
      const metadata = await sealMetadata(previousFile);
      // The attachment was committed with this metadata's predecessor. Recheck its
      // identity inside the transaction before editing the review without copying the PDF.
      const updated = await transact("readwrite", transaction => {
        assertCurrent(opGeneration, access);
        let matched = false;
        const store = transaction.objectStore(metadataStore);
        const lookup: IDBRequest<SealedRecord | undefined> = store.get(id);
        lookup.onsuccess = () => {
          if (lookup.result?.attachmentId !== previousFile.attachmentId) return;
          matched = true;
          store.put(metadata);
        };
        return () => matched;
      });
      assertCurrent(opGeneration, access);
      if (updated) return;
    }

    const ref = { id, attachmentId: browserCrypto().randomUUID() };
    const [metadata, attachment] = await Promise.all([
      sealMetadata(ref),
      file.arrayBuffer().then(bytes => seal(ref, marker, key, bytes, authenticatedData(scope, marker, ref.attachmentId, "attachment"))),
    ]);
    await transact("readwrite", transaction => {
      assertCurrent(opGeneration, access);
      transaction.objectStore(metadataStore).put(metadata);
      transaction.objectStore(attachmentStore).put(attachment);
      return () => undefined;
    });
    assertCurrent(opGeneration, access);
    fileReferences.set(file, ref);
  });
}

export function removeStoredInvoiceOcrDraft(scope: InvoiceDraftStorageScope): Promise<void> {
  const opGeneration = generation;
  return serialize(async () => {
    assertCurrent(opGeneration);
    const access = readTabAccess();
    if (!access || !sameAccount(access.marker, scope)) return;
    const id = draftKey(scope, access.marker);
    await transact("readwrite", transaction => {
      assertCurrent(opGeneration, access);
      transaction.objectStore(metadataStore).delete(id);
      transaction.objectStore(attachmentStore).delete(id);
      return () => undefined;
    });
  });
}

export async function clearInvoiceOcrDraftStorage(): Promise<void> {
  generation++;
  cachedKey = undefined;
  const storage = browserStorage();
  const raw = storage.getItem(tabMarkerKey);
  // Drop the decryption secret immediately. A pending write cannot outlive its generation.
  storage.removeItem(tabMarkerKey);
  if (raw !== null) await serialize(() => removeTabRecords(parseMarker(raw).tabId));
}
