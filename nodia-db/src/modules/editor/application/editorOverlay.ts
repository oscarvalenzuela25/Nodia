import type { DiagramEntityId } from "../../library/domain/document";
import type { EditorCommand } from "../domain/commands";

export type EditorOverlay =
  | { kind: "table" | "relationship" | "note" | "area" | "view"; id?: DiagramEntityId }
  | { kind: "field"; tableId: DiagramEntityId; id?: DiagramEntityId }
  | { kind: "table-comment"; tableId: DiagramEntityId }
  | { kind: "constraints"; tableId: DiagramEntityId; add?: "index" | "unique_constraint" }
  | { kind: "enum" | "type"; name?: string }
  | { kind: "search" | "timeline" | "engine" | "options" | "issues" | "tour" | "catalog" | "import" | "export" | "seeds" }
  | { kind: "confirm"; title: string; message: string; label: string; commands: readonly EditorCommand[]; destructive?: boolean; cut?: boolean };
