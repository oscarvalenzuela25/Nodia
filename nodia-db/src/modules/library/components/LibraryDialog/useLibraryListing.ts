import { useEffect, useState } from "react";
import { browserRepository } from "../../application/documents";
import { storageError, type StorageErrorCode } from "../../domain/storage";
import type { FolderDiagramRepository, FolderFileIssue } from "../../infrastructure/folderDiagramRepository";
import type { LibraryRow } from "./LibraryRows";

type Source = FolderDiagramRepository | typeof browserRepository;

interface Listing {
  source: Source;
  version: number;
  rows: LibraryRow[];
  issues: FolderFileIssue[];
  error?: StorageErrorCode;
}

async function readRows(source: Source): Promise<Pick<Listing, "rows" | "issues">> {
  if ("folderName" in source) {
    const { documents, issues } = await source.list();
    return {
      issues,
      rows: documents.map((summary) => ({
        location: { source: "folder", filename: summary.filename }, summary,
      })),
    };
  }

  const summaries = await source.list();
  return {
    issues: [],
    rows: summaries.map((summary) => ({
      location: { source: "browser", address: { kind: summary.kind, id: summary.id } }, summary,
    })),
  };
}

export default function useLibraryListing(source: Source | null, enabled: boolean) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Listing>();

  useEffect(() => {
    if (!source || !enabled) return;
    let current = true;
    void readRows(source).then(
      (data) => {
        if (current) setResult({ ...data, source, version });
      },
      (failure: unknown) => {
        if (current) setResult((previous) => ({
          source,
          version,
          rows: previous?.source === source ? previous.rows : [],
          issues: previous?.source === source ? previous.issues : [],
          error: storageError(failure).code,
        }));
      },
    );
    return () => { current = false; };
  }, [enabled, source, version]);

  const list = result?.source === source ? result : undefined;
  return {
    list,
    loading: Boolean(source && !list),
    updating: Boolean(list && list.version !== version),
    refresh: () => setVersion((value) => value + 1),
  };
}
