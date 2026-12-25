import type { ReactNode, Ref } from "react";
import type { DiagramDocument, DiagramEntityId, DiagramViewport } from "../../../library/domain/document";

export type CanvasNodeKind = "table" | "note" | "area" | "view";

export type CanvasEntity = { kind: CanvasNodeKind | "relationship"; id: DiagramEntityId };
export type CanvasNodeEntity = { kind: CanvasNodeKind; id: DiagramEntityId };
export type CanvasSelection = CanvasEntity[];
export type CanvasField = { tableId: DiagramEntityId; fieldId: DiagramEntityId };
export type SelectionModifiers = Pick<MouseEvent, "shiftKey" | "ctrlKey" | "metaKey">;
export type CanvasMove = { entity: CanvasNodeEntity; x: number; y: number };
export type CanvasResize = { entity: CanvasNodeEntity; width: number; height: number };

export type CanvasOptions = {
  tool?: "select" | "pan" | "link";
  connector?: "curved" | "orthogonal";
  showGrid?: boolean;
  snap?: boolean;
  tableWidth?: number;
  multiSelect?: boolean;
  showControls?: boolean;
  showComments?: boolean;
  showDataTypes?: boolean;
  showCardinality?: boolean;
  showRelationshipLabels?: boolean;
  showDebugCoordinates?: boolean;
  showFieldSummary?: boolean;
};

export interface DiagramCanvasHandle {
  getViewport(): DiagramViewport;
  fit(): void;
  reset(): void;
  zoom(step: number): void;
  focus(target: CanvasEntity | CanvasField): void;
}

export interface DiagramCanvasProps {
  document: DiagramDocument;
  selection: readonly CanvasEntity[];
  onSelectionChange(selection: CanvasSelection): void;
  onMove(changes: CanvasMove[]): void;
  onResize(change: CanvasResize): void;
  onViewportChange(viewport: DiagramViewport): void;
  onConnect(start: CanvasField, end: CanvasField): void | boolean;
  onActivate?(entity: CanvasEntity): void;
  onToggleLock?(entity: CanvasEntity): void;
  onToggleCollapse?(entity: CanvasEntity): void;
  onDuplicateEntity?(entity: CanvasEntity): void;
  onRemoveEntity?(entity: CanvasEntity): void;
  onFocusSearch?(trigger: HTMLButtonElement): void;
  onToggleConnector?(): void;
  gridHost?: HTMLElement | null;
  cornerControls?: ReactNode;
  editorTools?: ReactNode;
  presenting?: boolean;
  shortcutsEnabled?: boolean;
  options?: CanvasOptions;
  ref?: Ref<DiagramCanvasHandle>;
}
