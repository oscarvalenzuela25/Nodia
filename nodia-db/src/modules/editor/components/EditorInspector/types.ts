import type { EditorOverlay } from "../../application/editorOverlay";
import type { EditorCommand } from "../../domain/commands";
import type { CanvasEntity } from "../DiagramCanvas";

export type StructureKind = CanvasEntity["kind"] | "type" | "enum";

export interface StructureState {
  kind: StructureKind;
  filter: string;
  expanded?: string;
  reveal?: boolean;
}

export interface StructureActions {
  readOnly: boolean;
  open(overlay: EditorOverlay, trigger?: HTMLElement | null): void;
  commit(command: EditorCommand): boolean;
  select(entity: CanvasEntity): void;
  locate(entity: CanvasEntity): void;
  duplicate(entity: CanvasEntity): void;
  remove(entity: CanvasEntity, trigger?: HTMLElement): void;
  confirmRemove(commands: readonly EditorCommand[], name: string, trigger?: HTMLElement | null): void;
}
