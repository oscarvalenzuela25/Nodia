export type FolderPermissionMode = "read" | "readwrite";

export interface FolderWritable {
  write(data: Uint8Array<ArrayBuffer>): Promise<void>;
  abort(): Promise<void>;
  close(): Promise<void>;
}

export interface FolderFileHandle {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<Pick<File, "arrayBuffer" | "lastModified" | "size">>;
  createWritable(options: { keepExistingData: boolean; mode: "exclusive" }): Promise<FolderWritable>;
}

export interface FolderDirectoryHandle {
  readonly kind: "directory";
  readonly name: string;
  getFileHandle(filename: string, options?: { create?: boolean }): Promise<FolderFileHandle>;
  values(): AsyncIterable<FolderFileHandle | Pick<FolderDirectoryHandle, "kind" | "name">>;
  removeEntry(filename: string, options?: { recursive?: boolean }): Promise<void>;
  queryPermission(options: { mode: FolderPermissionMode }): Promise<PermissionState>;
  requestPermission(options: { mode: FolderPermissionMode }): Promise<PermissionState>;
}

export function isFolderDirectoryHandle(value: unknown): value is FolderDirectoryHandle {
  return typeof value === "object" && value !== null
    && "kind" in value && value.kind === "directory"
    && "name" in value && typeof value.name === "string"
    && "getFileHandle" in value && typeof value.getFileHandle === "function"
    && "values" in value && typeof value.values === "function"
    && "removeEntry" in value && typeof value.removeEntry === "function"
    && "queryPermission" in value && typeof value.queryPermission === "function"
    && "requestPermission" in value && typeof value.requestPermission === "function";
}
