import { create } from "zustand";
import { z } from "zod";
import type { DiagramDocument } from "../domain/document";
import { DiagramStorageError, storageError, type DocumentAddress } from "../domain/storage";
import { isControlCharacter } from "../domain/text";
import {
  restoreRememberedDiagramFolder, type FolderDiagramRepository,
} from "../infrastructure/folderDiagramRepository";
import { createIndexedDbDiagramRepository } from "../infrastructure/indexedDbDiagramRepository";

export const browserRepository = createIndexedDbDiagramRepository();

export type Destination = "browser" | "folder";
export type DocumentLocation =
  | { source: "browser"; address: DocumentAddress }
  | { source: "folder"; filename: string };

export const dialects = [
  { value: "generic", label: "generic" }, { value: "postgresql", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL" }, { value: "sqlite", label: "SQLite" },
  { value: "mariadb", label: "MariaDB" }, { value: "transactsql", label: "SQL Server" },
] as const;

export const documentName = z.string().trim().min(1).max(120);

export function pathForDocument(location: DocumentLocation) {
  if (location.source === "folder") return `/diagrams/file/${encodeURIComponent(location.filename)}`;
  const prefix = location.address.kind === "template" ? "templates" : "diagrams";
  return `/${prefix}/${encodeURIComponent(location.address.id)}`;
}

export function workspaceDocumentLocation(
  pathname: string,
  kind: "home" | "diagram" | "template" | "file",
): DocumentLocation | null {
  if (kind === "home") return null;
  try {
    const segment = decodeURIComponent(pathname.replace(/\/$/, "").split("/").at(-1) ?? "");
    if (!segment || segment.length > 512 || [...segment].some(isControlCharacter)) return null;
    if (kind === "file") return { source: "folder", filename: segment };
    return { source: "browser", address: { id: segment, kind } };
  } catch {
    return null;
  }
}

interface FolderState {
  folder: FolderDiagramRepository | null;
  ready: boolean;
  error: DiagramStorageError | null;
  setFolder: (folder: FolderDiagramRepository) => void;
}

export const useFolder = create<FolderState>((set) => ({
  folder: null,
  ready: false,
  error: null,
  setFolder: (folder) => set({ folder, ready: true, error: null }),
}));

let restoring: Promise<void> | undefined;
export function restoreFolderConnection() {
  if (useFolder.getState().ready) return Promise.resolve();
  restoring ??= restoreRememberedDiagramFolder().then(
    (folder) => {
      if (!useFolder.getState().ready) useFolder.setState({ folder, ready: true });
    },
    (error: unknown) => {
      if (!useFolder.getState().ready) useFolder.setState({ ready: true, error: storageError(error) });
    },
  );
  return restoring;
}

export function requireFolder(folder: FolderDiagramRepository | null) {
  if (!folder) throw new DiagramStorageError("permission");
  return folder;
}

export function openDocument(location: DocumentLocation, folder: FolderDiagramRepository | null) {
  return location.source === "folder"
    ? requireFolder(folder).open(location.filename)
    : browserRepository.open(location.address);
}

export function saveDocument(
  location: DocumentLocation,
  folder: FolderDiagramRepository | null,
  document: DiagramDocument,
  revision: string,
) {
  return location.source === "folder"
    ? requireFolder(folder).save(location.filename, document, revision)
    : browserRepository.save(document, revision);
}

export function editedTitle(document: DiagramDocument, name: string): DiagramDocument {
  return { ...document, name, metadata: { ...document.metadata, lastModified: new Date().toISOString() } };
}

const autosaveKey = "nodia-db-autosave";

export function readAutosave() {
  try {
    const current = localStorage.getItem(autosaveKey);
    if (current === "true" || current === "false") return current === "true";
    const legacy: unknown = JSON.parse(localStorage.getItem("settings") ?? "null");
    if (legacy && typeof legacy === "object" && "autosave" in legacy) return legacy.autosave !== false;
  } catch {
    // Preferences are optional when browser storage is restricted.
  }
  return true;
}

export function saveAutosave(enabled: boolean) {
  localStorage.setItem(autosaveKey, String(enabled));
}
