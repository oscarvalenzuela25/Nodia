import type { DiagramDocument } from "../../../library/domain/document";
import type { SavedDocument, StorageErrorCode } from "../../../library/domain/storage";

export interface WorkspaceDraft {
  session: string;
  saved: SavedDocument;
  accepted: DiagramDocument;
  diagram: DiagramDocument;
  name: string;
  nameError?: boolean;
  writeError?: { code: StorageErrorCode; dismissed?: boolean };
}

export function openWorkspaceDraft(saved: SavedDocument, session: string): WorkspaceDraft {
  return { session, saved, accepted: saved.document, diagram: saved.document, name: saved.document.name };
}

export function hasDiagramChanges({ diagram, accepted }: WorkspaceDraft): boolean {
  return diagram.content !== accepted.content || diagram.database !== accepted.database ||
    diagram.viewport !== accepted.viewport || diagram.metadata.extras !== accepted.metadata.extras;
}

export function isWorkspaceDirty(value: WorkspaceDraft): boolean {
  return value.name !== value.saved.document.name || hasDiagramChanges(value);
}

export function acceptWorkspaceWrite(current: WorkspaceDraft, attempt: WorkspaceDraft, saved: SavedDocument): WorkspaceDraft {
  return {
    ...current,
    saved,
    accepted: attempt.diagram,
    name: current.name === attempt.name ? saved.document.name : current.name,
    nameError: current.name === attempt.name ? undefined : current.nameError,
    writeError: undefined,
  };
}
