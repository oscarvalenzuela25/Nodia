import { DiagramStorageError, storageError } from "../../domain/storage";
import type { FolderDirectoryHandle } from "./types";

const databaseName = "nodia-db-folder-access";
const storeName = "folders";
const activeFolderKey = "active";

function openFolderDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new DiagramStorageError("unsupported"));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new DiagramStorageError("blocked"));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

async function runFolderTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  let database: IDBDatabase | undefined;
  try {
    database = await openFolderDatabase();
    const transaction = database.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    return await new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
    });
  } catch (error) {
    throw storageError(error);
  } finally {
    database?.close();
  }
}

export function readRememberedFolder(): Promise<unknown> {
  return runFolderTransaction("readonly", (store) => store.get(activeFolderKey));
}

export async function writeRememberedFolder(directory: FolderDirectoryHandle): Promise<void> {
  await runFolderTransaction("readwrite", (store) => store.put(directory, activeFolderKey));
}

export async function forgetRememberedDiagramFolder(): Promise<void> {
  await runFolderTransaction("readwrite", (store) => store.delete(activeFolderKey));
}
