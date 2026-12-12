import type { DiagramDocument } from "../../library/domain/document";

type Model = Pick<DiagramDocument, "database" | "content">;
export type HistoryEntry = { before: Model; after: Model; label: string; time: string };
export type EditorHistory = { entries: readonly HistoryEntry[]; position: number };

export const emptyHistory: EditorHistory = { entries: [], position: 0 };

export function recordHistory(
  history: EditorHistory,
  before: DiagramDocument,
  after: DiagramDocument,
  label: string,
  time: string,
): EditorHistory {
  if (before.content === after.content && before.database === after.database) return history;
  const entries = [
    ...history.entries.slice(0, history.position),
    {
      before: { database: before.database, content: before.content },
      after: { database: after.database, content: after.content },
      label,
      time,
    },
  ].slice(-80);
  return { entries, position: entries.length };
}

export function moveHistory(history: EditorHistory, document: DiagramDocument, direction: -1 | 1) {
  const position = history.position + direction;
  if (position < 0 || position > history.entries.length) return null;
  const entry = history.entries[direction < 0 ? position : history.position];
  return {
    history: { ...history, position },
    document: { ...document, ...(direction < 0 ? entry.before : entry.after) },
  };
}
