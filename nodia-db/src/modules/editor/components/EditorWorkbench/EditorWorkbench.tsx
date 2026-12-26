import ActionTooltip from "../../../../components/ActionTooltip";
import ActionIconButton from "../../../../components/ActionIconButton";
import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import AutoFixHighOutlined from "@mui/icons-material/AutoFixHighOutlined";
import BorderOuterOutlined from "@mui/icons-material/BorderOuterOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import ContentCutOutlined from "@mui/icons-material/ContentCutOutlined";
import ContentPasteOutlined from "@mui/icons-material/ContentPasteOutlined";
import ControlCameraOutlined from "@mui/icons-material/ControlCameraOutlined";
import DashboardCustomizeOutlined from "@mui/icons-material/DashboardCustomizeOutlined";
import DataObjectOutlined from "@mui/icons-material/DataObjectOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import FileUploadOutlined from "@mui/icons-material/FileUploadOutlined";
import FitScreenOutlined from "@mui/icons-material/FitScreenOutlined";
import FolderOpenOutlined from "@mui/icons-material/FolderOpenOutlined";
import FormatListNumberedOutlined from "@mui/icons-material/FormatListNumberedOutlined";
import FullscreenOutlined from "@mui/icons-material/FullscreenOutlined";
import HelpOutlineOutlined from "@mui/icons-material/HelpOutlineOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import KeyboardDoubleArrowLeft from "@mui/icons-material/KeyboardDoubleArrowLeft";
import KeyboardDoubleArrowRight from "@mui/icons-material/KeyboardDoubleArrowRight";
import LibraryAddOutlined from "@mui/icons-material/LibraryAddOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import ListAltOutlined from "@mui/icons-material/ListAltOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import NoteAddOutlined from "@mui/icons-material/NoteAddOutlined";
import OutputOutlined from "@mui/icons-material/OutputOutlined";
import PanToolOutlined from "@mui/icons-material/PanToolOutlined";
import PlaylistAddOutlined from "@mui/icons-material/PlaylistAddOutlined";
import RedoOutlined from "@mui/icons-material/RedoOutlined";
import RuleOutlined from "@mui/icons-material/RuleOutlined";
import SaveAsOutlined from "@mui/icons-material/SaveAsOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import ScienceOutlined from "@mui/icons-material/ScienceOutlined";
import StorageOutlined from "@mui/icons-material/StorageOutlined";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import { Button, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { ConfirmDialog, restoreDialogFocus } from "../../../../components/WorkspaceDialog";
import EditorialAlert from "../../../../components/EditorialAlert";
import PanelTitle from "../../../../components/PanelTitle";
import { followDrawerViewport } from "../../../../components/observeOverlayViewport";
import DeferredFormatDialog from "../../../formats/components/DeferredFormatDialog";
import ExportDialog from "../../../formats/components/ExportDialog";
import { diagramNotice } from "../../../library/application/feedback";
import type { DiagramDocument, DiagramViewport } from "../../../library/domain/document";
import {
  buildPasteCommands, copyDiagramSelection, parseDiagramClipboard, serializeDiagramClipboard, useDiagramClipboard,
  type DiagramClipboard,
} from "../../application/diagramClipboard";
import { readCustomTypes, typesFor, writeCustomTypes } from "../../application/customTypes";
import type { EditorOverlay } from "../../application/editorOverlay";
import { entityKey, unusedName } from "../../application/entityKeys";
import { emptyHistory, moveHistory, recordHistory } from "../../application/history";
import { readViewOptions, storeViewOptions, type ViewOptions } from "../../application/viewOptions";
import { applyEditorCommand, createRelationship, createTableWithPrimaryKey, type EditorCommand } from "../../domain/commands";
import { placeDiagramEntity } from "../../domain/geometry";
import { EditorCommandError } from "../../domain/editorError";
import { diagnoseDiagram, getDialect } from "../../domain/dialects";
import CustomTypeDialog from "../CustomTypeDialog";
import DiagramCanvas, { type CanvasEntity, type CanvasField, type DiagramCanvasHandle } from "../DiagramCanvas";
import { CanvasButtonGroup } from "../DiagramCanvas/styles";
import EditorInspector, { type StructureKind, type StructureState } from "../EditorInspector";
import { AnnotationDialog, EnumDialog, TypeDialog } from "../EntityDialogs";
import RelationshipDialog from "../RelationshipDialog";
import { ConstraintDialog, FieldDialog, TableCommentDialog, TableDialog } from "../TableDialogs";
import ViewDialog from "../ViewDialog";
import WorkspaceTour from "../WorkspaceTour/WorkspaceTour";
import DeferredDbml from "./DeferredDbml";
import {
  CanvasSlot, CodePane, EditorColumns, EditorMenuButton, EditorSurfaces, EditorToolGroups,
  Inspector, InspectorFooter, InspectorHeading, StructureDrawer, Workbench,
} from "./styles";
import { EnginePanel, IssuesPanel, OptionsPanel, SearchPanel, TimelinePanel } from "./WorkbenchPanels";
import { CommandTooltip, WorkbenchMenu, type WorkbenchCommand, type WorkbenchCommandId } from "./WorkbenchMenu";
import { useInspectorMount } from "./useInspectorMount";

interface EditorWorkbenchProps {
  document: DiagramDocument;
  draftKey: string;
  exportName?: string;
  showToolbar: boolean;
  showSidebar: boolean;
  presenting: boolean;
  presentation?: ReactNode;
  gridHost?: HTMLElement | null;
  navigationModal: boolean;
  initialTourStep?: number;
  onChange(expected: DiagramDocument, next: DiagramDocument): boolean;
  onSave(): void;
  documentActions?: {
    canSave: boolean;
    busy: boolean;
    onCreate(): void;
    onSaveAs(): void;
    onDownload(): void;
    onDetails(): void;
  };
}

type Tool = "select" | "pan" | "link";
type MenuKind = "add" | "file" | "other";

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    Boolean(target.closest("input,textarea,select,[contenteditable='true'],[role='textbox'],[role='combobox'],[data-dbml-panel]"));
}

export default function EditorWorkbench({
  document, draftKey, exportName, showToolbar, showSidebar, presenting, presentation, navigationModal, initialTourStep, onChange, onSave,
  documentActions, gridHost,
}: EditorWorkbenchProps) {
  const { t } = useTranslation(["editor", "canvas", "library", "workspace"]);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("sm"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const canvas = useRef<DiagramCanvasHandle>(null);
  const dbmlButton = useRef<HTMLButtonElement>(null);
  const structureCodeButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const sidebarButton = useRef<HTMLButtonElement>(null);
  const returnFromDrawer = useRef(false);
  const structureFilter = useRef<HTMLInputElement>(null);
  const overlayTrigger = useRef<HTMLElement | null>(null);
  const clipboardRequest = useRef(0);
  const inspectorId = useId();
  const inspectorTitleId = useId();
  const commandMenuId = useId();
  const [selected, setSelected] = useState<CanvasEntity[]>([]);
  const [inspect, setInspect] = useState(desktop);
  const { host: inspectorHost, attach: attachInspector } = useInspectorMount();
  const [structure, setStructure] = useState<StructureState>({ kind: "table", filter: "" });
  const [history, setHistory] = useState(emptyHistory);
  const [options, setOptions] = useState(readViewOptions);
  const [tool, setTool] = useState<Tool>("select");
  const canvasOptions = useMemo(() => ({ ...options, tool, showControls: showToolbar }), [options, tool, showToolbar]);
  const [catalog, setCatalog] = useState(readCustomTypes);
  const [dbml, setDbml] = useState(false);
  const [placementViewport, setPlacementViewport] = useState<DiagramViewport>();
  const [overlay, setOverlay] = useState<EditorOverlay | null>(initialTourStep ? { kind: "tour" } : null);
  const [error, setError] = useState<string>();
  const [menu, setMenu] = useState<{ kind: MenuKind; anchor: HTMLElement } | null>(null);
  const clipboard = useDiagramClipboard((state) => state.data);
  const setClipboard = useDiagramClipboard((state) => state.set);
  const types = useMemo(() => typesFor(catalog, document.database).map(({ type }) => type), [catalog, document.database]);
  const reviewingIssues = overlay?.kind === "issues" && !options.strictMode;
  const diagnostics = useMemo(() => reviewingIssues ? diagnoseDiagram(document, { customTypes: types }) : [], [document, types, reviewingIssues]);
  const dialect = getDialect(document.database);
  const content = document.content;
  const resourceIds = useMemo(() => ({
    table: new Set(content.tables.map(({ id }) => id)), relationship: new Set(content.relationships.map(({ id }) => id)),
    note: new Set(content.notes.map(({ id }) => id)), area: new Set(content.areas.map(({ id }) => id)),
    view: new Set(content.views.map(({ id }) => id)),
  }), [content]);
  const selection = useMemo(() => selected.filter(({ kind, id }) => resourceIds[kind].has(id)), [selected, resourceIds]);
  const copyable = selection.filter(({ kind }) => kind !== "relationship");
  const desktopSidebar = desktop && showSidebar && inspect;
  const mobileSidebar = !desktop && showSidebar && inspect;
  const blockingOverlay = navigationModal || Boolean(overlay || menu) || mobileSidebar;
  const blockShortcuts = blockingOverlay || presenting;
  const codeInSidebar = dbml && (desktopSidebar || mobileSidebar);

  useEffect(() => {
    if (desktop && returnFromDrawer.current) {
      returnFromDrawer.current = false;
      restoreDialogFocus(() => [sidebarButton.current]);
    }
  }, [desktop]);

  function open(value: EditorOverlay, trigger?: HTMLElement | null) {
    const active = window.document.activeElement;
    overlayTrigger.current = trigger ?? (active instanceof HTMLElement && active !== window.document.body ? active : null);
    const placing = (value.kind === "table" || value.kind === "view" || value.kind === "note" || value.kind === "area")
      && value.id === undefined;
    setPlacementViewport(placing && document.viewport.fitOnOpen ? canvas.current?.getViewport() : undefined);
    setMenu(null);
    setError(undefined);
    setOverlay(value);
  }

  function close() {
    const trigger = overlayTrigger.current;
    overlayTrigger.current = null;
    setError(undefined);
    setOverlay(null);
    if (trigger) restoreDialogFocus(() => [trigger, moreButton.current, structureFilter.current, sidebarButton.current]);
  }

  function change(expected: DiagramDocument, next: DiagramDocument, label: string) {
    if (expected === next) return true;
    if (!onChange(expected, next)) return false;
    const date = new Date().toISOString();
    setHistory((value) => recordHistory(value, expected, next, label, date));
    return true;
  }

  function compute(commands: readonly EditorCommand[]) {
    return commands.reduce((current, command) => applyEditorCommand(current, command, {
      customTypes: types,
      targetCustomTypes: command.type === "database.change" ? typesFor(catalog, command.database).map(({ type }) => type) : undefined,
    }), document);
  }

  function execute(commands: readonly EditorCommand[], label: string = commands[0]?.type ?? "change") {
    try {
      const next = compute(commands);
      if (!change(document, next, label)) {
        commandFailed(t("errors.stale"));
        return false;
      }
      setError(undefined);
      if (next !== document && label !== "viewport.set") sileo.success(diagramNotice(t("change_applied")));
      return true;
    } catch (failure) {
      const message = failure instanceof EditorCommandError ? t(`errors.${failure.code}`) : t("errors.general");
      commandFailed(message);
      return false;
    }
  }

  function commandFailed(message: string) {
    setError(message);
    if (!overlay && mobileSidebar) sileo.error(diagramNotice(message));
  }

  function undo(direction: -1 | 1) {
    const result = moveHistory(history, document, direction);
    if (result && onChange(document, result.document)) {
      setHistory(result.history);
      sileo.success(diagramNotice(t("change_applied")));
    }
  }

  function focus(target: CanvasEntity | CanvasField) {
    const entity: CanvasEntity = "kind" in target ? target : { kind: "table", id: target.tableId };
    setSelected([entity]);
    if (showSidebar && desktop) setInspect(true);
    requestAnimationFrame(() => canvas.current?.focus(target));
  }

  function activate(entity: CanvasEntity, reveal = true) {
    setSelected([entity]);
    if (showSidebar) {
      setDbml(false);
      setStructure({ kind: entity.kind, expanded: entityKey(entity.id), filter: "", reveal });
      setInspect(true);
    } else if (!presenting) {
      open({ ...entity });
    }
  }

  function selectCanvas(next: CanvasEntity[]) {
    setSelected(next);
    setStructure((state) => state.expanded !== undefined && state.kind !== "type" && state.kind !== "enum"
      && !next.some(({ kind, id }) => kind === state.kind && entityKey(id) === state.expanded)
      ? { ...state, expanded: undefined, reveal: false }
      : state);
  }

  function locate(entity: CanvasEntity) {
    if (mobileSidebar) setInspect(false);
    focus(entity);
  }

  function addStructure(kind: StructureKind, trigger?: HTMLElement) {
    if (kind !== "table") {
      open({ kind }, trigger);
      return;
    }
    const name = unusedName("table", [...content.tables, ...content.views]);
    const table = createTableWithPrimaryKey(crypto.randomUUID(), name, placeDiagramEntity(effectivePlacement()), crypto.randomUUID());
    if (execute([{ type: "table.add", table }])) activate({ kind: "table", id: table.id });
  }

  function toggleTableFlag(entity: CanvasEntity, flag: "locked" | "collapsed" | "hidden") {
    if (entity.kind !== "table") return;
    const table = content.tables.find(({ id }) => id === entity.id);
    if (table) execute([{ type: "table.patch", id: table.id, changes: { [flag]: table[flag] !== true } }]);
  }

  function toggleVisibility(entity: CanvasEntity) {
    if (entity.kind === "table") toggleTableFlag(entity, "hidden");
    if (entity.kind === "view") {
      const view = content.views.find(({ id }) => id === entity.id);
      if (view) execute([{ type: "view.save", view: { ...view, hidden: view.hidden !== true } }]);
    }
  }

  function removeCommands(targets: readonly CanvasEntity[] = selection) {
    const commands: EditorCommand[] = [];
    const selectedTables = targets.filter(({ kind }) => kind === "table").map(({ id }) => id);
    if (selectedTables.length) commands.push({ type: "table.remove", ids: selectedTables });
    for (const entity of targets) {
      switch (entity.kind) {
        case "table": break;
        case "relationship": {
          const relation = content.relationships.find(({ id }) => id === entity.id);
          if (relation && !selectedTables.includes(relation.startTableId) && !selectedTables.includes(relation.endTableId)) {
            commands.push({ type: "relationship.remove", id: entity.id });
          }
          break;
        }
        case "view": commands.push({ type: "view.remove", id: entity.id }); break;
        case "note": commands.push({ type: "note.remove", id: entity.id }); break;
        case "area": commands.push({ type: "area.remove", id: entity.id }); break;
      }
    }
    return commands;
  }

  function entityName(entity: CanvasEntity) {
    const { kind, id } = entity;
    if (kind === "note") return content.notes.find((note) => note.id === id)?.title;
    return content[`${kind}s`].find((record) => record.id === id)?.name;
  }

  function confirmRemove(commands: readonly EditorCommand[], name?: string, cut = false, trigger?: HTMLElement | null) {
    if (!commands.length) return;
    const active = window.document.activeElement;
    const origin = trigger ?? (active instanceof HTMLElement && active !== window.document.body
      ? active : moreButton.current);
    open({
      kind: "confirm", commands, destructive: true, cut,
      title: t(cut ? "cut" : "remove"), label: t(cut ? "cut" : "remove"),
      message: cut
        ? (name ? t("cut_confirmation", { name }) : t("cut_selection_confirmation"))
        : (name ? t("remove_confirmation", { name }) : t("remove_selection_confirmation")),
    }, origin);
  }

  function copy(data = copyDiagramSelection(content, copyable)) {
    setClipboard(data);
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(serializeDiagramClipboard(data)).catch(() => undefined);
      }
    } catch {
      // An oversized selection remains available in the in-app clipboard.
    }
    sileo.success(diagramNotice(t("copied")));
  }

  function paste(data: DiagramClipboard, label = "paste") {
    const next = buildPasteCommands(effectivePlacement(), data);
    if (next.commands.length && execute(next.commands, label)) setSelected(next.selection);
  }

  async function pasteFromSystem() {
    const request = ++clipboardRequest.current;
    let data = clipboard;
    if (navigator.clipboard?.readText) {
      try {
        data = parseDiagramClipboard(await navigator.clipboard.readText()) ?? clipboard;
      } catch {
        // The in-app clipboard remains available when browser access is denied.
      }
    }
    if (request !== clipboardRequest.current) return;
    if (data) paste(data);
    else sileo.info(diagramNotice(t("clipboard_empty")));
  }

  function duplicate(targets: readonly CanvasEntity[] = copyable) {
    paste(copyDiagramSelection(content, targets), "duplicate");
  }

  function duplicateEntity(entity: CanvasEntity) {
    if (entity.kind !== "table") {
      duplicate([entity]);
      return;
    }
    const newId = crypto.randomUUID();
    if (execute([{ type: "table.duplicate", id: entity.id, newId }])) {
      const next = { kind: "table", id: newId } as const;
      setSelected([next]);
      if (structure.expanded === entityKey(entity.id) && structure.kind === "table") {
        setStructure({ kind: "table", expanded: entityKey(newId), filter: "", reveal: true });
      }
    }
  }

  function discover(trigger: HTMLElement | undefined) {
    const commands = [{ type: "relationship.detect" }] as const;
    try {
      const count = compute(commands).content.relationships.length - content.relationships.length;
      if (!count) {
        sileo.info(diagramNotice(t("no_relations_detected")));
        return;
      }
      open({ kind: "confirm", commands, title: t("detect"), label: t("detect_apply"),
        message: t("detect_confirmation", { count }) }, trigger);
    } catch {
      sileo.error(diagramNotice(t("errors.general")));
    }
  }

  function connect(start: CanvasField, end: CanvasField) {
    const table = content.tables.find(({ id }) => id === start.tableId);
    const item = createRelationship(crypto.randomUUID(), start.tableId, end.tableId,
      [{ startFieldId: start.fieldId, endFieldId: end.fieldId }]);
    const relationship = { ...item, name: unusedName(`fk_${table?.name ?? "table"}`, content.relationships) };
    const applied = execute([{ type: "relationship.save", relationship }]);
    if (applied) setSelected([{ kind: "relationship", id: relationship.id }]);
    return applied;
  }

  function resize(entity: CanvasEntity, width: number, height: number) {
    if (entity.kind === "table") {
      execute([{ type: "table.patch", id: entity.id, changes: { width: Math.round(width) } }]);
    } else if (entity.kind === "note") {
      const note = content.notes.find(({ id }) => id === entity.id);
      if (note) execute([{ type: "note.save", note: { ...note, width, height } }]);
    } else if (entity.kind === "area") {
      const area = content.areas.find(({ id }) => id === entity.id);
      if (area) execute([{ type: "area.save", area: { ...area, width, height } }]);
    }
  }

  function setViewport({ pan, zoom }: DiagramViewport) {
    if (zoom === document.viewport.zoom && pan.x === document.viewport.pan.x && pan.y === document.viewport.pan.y
      && document.viewport.fitOnOpen !== true) return;
    execute([{ type: "viewport.set", viewport: { pan, zoom } }]);
  }

  function effectivePlacement() {
    const viewport = document.viewport.fitOnOpen && canvas.current?.getViewport();
    return viewport ? { ...document, viewport } : document;
  }

  function changeOptions(next: ViewOptions) {
    const tableWidth = Number.isFinite(next.tableWidth) ? Math.max(160, Math.min(640, next.tableWidth)) : options.tableWidth;
    const settings = { ...next, tableWidth };
    try {
      storeViewOptions(settings);
      setOptions(settings);
      setError(undefined);
      sileo.success(diagramNotice(t("change_applied")));
      return true;
    } catch {
      if (overlay?.kind === "options") setError(t("errors.general"));
      else sileo.error(diagramNotice(t("errors.general")));
      return false;
    }
  }

  function closeInspector() {
    returnFromDrawer.current = mobileSidebar;
    setInspect(false);
    setDbml(false);
    if (!mobileSidebar) restoreDialogFocus(() => [sidebarButton.current]);
  }

  function toggleSidebar() {
    if (inspect) closeInspector();
    else setInspect(true);
  }

  function changeSurface(next: boolean) {
    setDbml(next);
    if (next && showSidebar) setInspect(true);
  }

  function toggleDbml() {
    changeSurface(!dbml);
  }

  function closeDbml() {
    setDbml(false);
    requestAnimationFrame(() => (codeInSidebar ? structureCodeButton : dbmlButton).current?.focus());
  }

  const shortcuts = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || blockShortcuts) return;
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const typing = isTypingTarget(target);
    if (target?.closest("[data-dbml-panel],[role='menu'],[role='listbox']")) return;
    if (event.altKey && !modifier && key === "e" && !typing) {
      event.preventDefault();
      toggleDbml();
      return;
    }
    if (modifier && key === "s") {
      event.preventDefault();
      onSave();
      return;
    }
    if (modifier && key === "k" && !typing) {
      event.preventDefault();
      open({ kind: "search" }, event.target instanceof HTMLElement ? event.target : null);
      return;
    }
    if (typing) return;
    if (modifier && event.shiftKey && (key === "g" || key === "f" || key === "m")) {
      event.preventDefault();
      const setting = key === "g" ? "showGrid" : key === "f" ? "showFieldSummary" : "strictMode";
      changeOptions({ ...options, [setting]: !options[setting] });
    } else if ((modifier && key === "z") || (modifier && key === "y")) {
      event.preventDefault();
      undo(key === "y" || event.shiftKey ? 1 : -1);
    } else if (modifier && (key === "c" || key === "x") && copyable.length && window.getSelection()?.isCollapsed !== false) {
      event.preventDefault();
      if (key === "c") copy();
      else confirmRemove(removeCommands(copyable), copyable.length === 1 ? entityName(copyable[0]) : undefined, true);
    } else if (modifier && key === "v" && clipboard && !navigator.clipboard?.writeText) {
      event.preventDefault();
      paste(clipboard);
    } else if (key === "delete" && selection.length) {
      event.preventDefault();
      confirmRemove(removeCommands(), selection.length === 1 ? entityName(selection[0]) : undefined);
    }
  });

  const pasteShortcut = useEffectEvent((event: ClipboardEvent) => {
    if (event.defaultPrevented || blockShortcuts || isTypingTarget(event.target)) return;
    const text = event.clipboardData?.getData("text/plain");
    const data = text ? parseDiagramClipboard(text) : clipboard;
    if (!data) return;
    event.preventDefault();
    paste(data);
  });

  useEffect(() => {
    const listen = (event: KeyboardEvent) => shortcuts(event);
    const receiveClipboard = (event: ClipboardEvent) => pasteShortcut(event);
    window.addEventListener("keydown", listen);
    window.addEventListener("paste", receiveClipboard);
    return () => {
      clipboardRequest.current += 1;
      window.removeEventListener("keydown", listen);
      window.removeEventListener("paste", receiveClipboard);
    };
  }, []);

  function renderOverlay() {
    if (!overlay) return null;
    const actions = { onClose: close, error, commit: (command: EditorCommand) => execute([command]) };
    const id = "id" in overlay ? overlay.id : undefined;
    const table = content.tables.find((item) => item.id === id);
    const placement = placementViewport && document.viewport.fitOnOpen ? { ...document, viewport: placementViewport } : document;
    switch (overlay.kind) {
      case "table": return <TableDialog document={placement} table={table} {...actions} />;
      case "field":
      case "table-comment":
      case "constraints": {
        const owner = content.tables.find((item) => item.id === overlay.tableId);
        if (!owner) return null;
        if (overlay.kind === "constraints") return <ConstraintDialog table={owner} add={overlay.add} {...actions} />;
        if (overlay.kind === "table-comment") return <TableCommentDialog table={owner} {...actions} />;
        return <FieldDialog document={document} table={owner} field={owner.fields.find((item) => item.id === id)} customTypes={types} {...actions} />;
      }
      case "relationship": return <RelationshipDialog document={document}
        relationship={content.relationships.find((item) => item.id === id)} {...actions} />;
      case "view": return <ViewDialog document={placement} existing={content.views.find((item) => item.id === id)} {...actions} />;
      case "note": return <AnnotationDialog kind="note" document={placement} item={content.notes.find((item) => item.id === id)} {...actions} />;
      case "area": return <AnnotationDialog kind="area" document={placement} item={content.areas.find((item) => item.id === id)} {...actions} />;
      case "enum": return <EnumDialog document={document} existing={content.enums.find(({ name }) => name === overlay.name)} {...actions} />;
      case "type": return <TypeDialog document={document} existing={content.types.find(({ name }) => name === overlay.name)} {...actions} />;
      case "search": return <SearchPanel document={document} focus={focus} close={close} />;
      case "engine": return <EnginePanel document={document} catalog={catalog} error={error} close={close}
        onChange={(database) => execute([{ type: "database.change", database }])} />;
      case "options": return <OptionsPanel value={options} onChange={changeOptions} error={error} close={close} />;
      case "issues": return <IssuesPanel issues={diagnostics} strictMode={options.strictMode} close={close} />;
      case "timeline": return <TimelinePanel history={history} close={close} />;
      case "import": return <DeferredFormatDialog kind="import" document={document} onClose={close} onApply={(next) => {
        if (!change(document, next, "import")) return false;
        setSelected([]);
        setStructure({ kind: "table", filter: "" });
        close();
        sileo.success(diagramNotice(t("schema_imported")));
        return true;
      }} />;
      case "export":
      case "seeds": {
        const name = exportName?.trim();
        const outputDocument = name ? { ...document, name } : document;
        return overlay.kind === "export"
          ? <ExportDialog document={outputDocument} view={options} onClose={close} />
          : <DeferredFormatDialog kind="seeds" document={outputDocument} onClose={close} />;
      }
      case "tour": return showToolbar && !navigationModal && (
        <WorkspaceTour surface="editor" initialStep={initialTourStep} onClose={close} returnFocus={moreButton} />
      );
      case "catalog": return <CustomTypeDialog types={typesFor(catalog, document.database)} onClose={close} error={error}
        onSave={(entries) => {
          const next = { ...catalog, [document.database]: entries };
          try {
            writeCustomTypes(next);
            setCatalog(next);
            sileo.success(diagramNotice(t("change_applied")));
            return true;
          } catch {
            setError(t("errors.general"));
            return false;
          }
        }} />;
      case "confirm":
        return <ConfirmDialog title={overlay.title} description={overlay.message}
          icon={overlay.cut ? <ContentCutOutlined /> : overlay.destructive ? <DeleteOutlined />
            : overlay.commands[0]?.type === "layout.arrange" ? <AutoFixHighOutlined /> : <AccountTreeOutlined />}
          onCancel={close} error={error} destructive={overlay.destructive === true}
          cancelLabel={t("cancel")} confirmLabel={overlay.label} onConfirm={() => {
            if (execute(overlay.commands)) {
              if (overlay.cut) copy(copyDiagramSelection(content, copyable));
              close();
            }
          }} />;
    }
  }

  const modifierShortcut = (key: string) => ({
    label: t("command_modifier_shortcut", { key }), keys: `Control+${key} Meta+${key}`,
  });
  const commands: WorkbenchCommand[] = [];
  switch (menu?.kind) {
    case "add":
      commands.push(
        {
          id: "relationship", label: t("relationship_add"), icon: <LinkOutlined fontSize="small" />,
          disabled: !content.tables.some(({ fields }) => fields.length > 0),
        },
        {
          id: "view", label: t("view_add"), icon: <DashboardCustomizeOutlined fontSize="small" />,
          disabled: !content.tables.length,
        },
        { id: "note", label: t("note_add"), icon: <NoteAddOutlined fontSize="small" /> },
        { id: "area", label: t("area_add"), icon: <BorderOuterOutlined fontSize="small" /> },
      );
      if (dialect.hasEnums) commands.push({ id: "enum", label: t("enum_add"), icon: <FormatListNumberedOutlined fontSize="small" /> });
      if (dialect.hasTypes) commands.push({ id: "type", label: t("type_add"), icon: <DataObjectOutlined fontSize="small" /> });
      break;
    case "file":
      if (documentActions) commands.push(
        {
          id: "save", label: t("library:save"), icon: <SaveOutlined fontSize="small" />,
          shortcut: modifierShortcut("S"), disabled: !documentActions.canSave || documentActions.busy,
        },
        {
          id: "save-as", label: t("library:save_copy_title"), icon: <SaveAsOutlined fontSize="small" />,
          disabled: documentActions.busy,
        },
        {
          id: "download", label: t("library:download"), icon: <FileDownloadOutlined fontSize="small" />,
          description: t("command_download_hint"), disabled: documentActions.busy,
        },
        {
          id: "details", label: t("workspace:document_details"), icon: <InfoOutlined fontSize="small" />,
          description: t("command_details_hint"), disabled: documentActions.busy, divider: true,
        },
      );
      commands.push(
        {
          id: "import", label: t("import_command"), icon: <FileUploadOutlined fontSize="small" />,
          description: t("command_import_hint"),
        },
        {
          id: "export", label: t("export_command"), icon: <OutputOutlined fontSize="small" />,
          description: t("command_export_hint"),
        },
        { id: "seeds", label: t("seed_command"), icon: <ScienceOutlined fontSize="small" /> },
      );
      break;
    case "other":
      commands.push(
        { id: "engine", label: t("engine_change"), icon: <StorageOutlined fontSize="small" /> },
        { id: "detect", label: t("detect"), icon: <AccountTreeOutlined fontSize="small" /> },
        {
          id: "arrange", label: t("arrange"), icon: <AutoFixHighOutlined fontSize="small" />,
          disabled: !content.tables.some(({ hidden, locked }) => hidden !== true && locked !== true),
        },
        { id: "options", label: t("options"), icon: <TuneOutlined fontSize="small" /> },
        { id: "catalog", label: t("catalog"), icon: <DataObjectOutlined fontSize="small" /> },
        { id: "issues", label: t("issues"), icon: <RuleOutlined fontSize="small" /> },
        { id: "timeline", label: t("timeline"), icon: <HistoryOutlined fontSize="small" /> },
        { id: "tour", label: t("tour"), icon: <HelpOutlineOutlined fontSize="small" />, divider: true },
        { id: "duplicate", label: t("duplicate"), icon: <LibraryAddOutlined fontSize="small" />, disabled: !copyable.length },
        {
          id: "copy", label: t("copy"), icon: <ContentCopyOutlined fontSize="small" />,
          shortcut: modifierShortcut("C"), disabled: !copyable.length,
        },
        {
          id: "cut", label: t("cut"), icon: <ContentCutOutlined fontSize="small" />,
          shortcut: modifierShortcut("X"), disabled: !copyable.length,
        },
        {
          id: "paste", label: t("paste"), icon: <ContentPasteOutlined fontSize="small" />,
          shortcut: modifierShortcut("V"), disabled: !clipboard && !navigator.clipboard?.readText,
        },
        {
          id: "remove", label: t("remove"), icon: <DeleteOutlined fontSize="small" />,
          shortcut: { label: t("command_delete_key"), keys: "Delete" }, disabled: !selection.length, divider: true,
        },
        {
          id: "fullscreen", label: t("fullscreen"), icon: <FullscreenOutlined fontSize="small" />,
          disabled: !window.document.fullscreenEnabled,
        },
      );
      break;
  }

  function runCommand(command: WorkbenchCommandId) {
    const trigger = menu?.anchor;
    switch (command) {
      case "relationship":
      case "view":
      case "note":
      case "area":
      case "enum":
      case "type":
      case "import":
      case "export":
      case "seeds":
      case "engine":
      case "options":
      case "catalog":
      case "issues":
      case "timeline":
      case "tour": return open({ kind: command }, trigger);
      case "save": return onSave();
      case "save-as": return documentActions?.onSaveAs();
      case "download": return documentActions?.onDownload();
      case "details": return documentActions?.onDetails();
      case "detect": return discover(trigger);
      case "arrange": return open({
        kind: "confirm", commands: [{ type: "layout.arrange" }],
        title: t("arrange"), label: t("arrange_apply"), message: t("arrange_confirmation"),
      }, trigger);
      case "duplicate": return duplicate();
      case "copy": return copy();
      case "cut": return confirmRemove(removeCommands(copyable), copyable.length === 1 ? entityName(copyable[0]) : undefined, true, menu?.anchor);
      case "paste": return void pasteFromSystem();
      case "remove": return confirmRemove(removeCommands(), selection.length === 1 ? entityName(selection[0]) : undefined, false, menu?.anchor);
      case "fullscreen":
        if (window.document.fullscreenElement) void window.document.exitFullscreen();
        else void window.document.documentElement.requestFullscreen().catch(() => sileo.error(diagramNotice(t("errors.general"))));
    }
  }

  // Keep the inspector's callbacks stable while opening menus and dialogs.
  const inspectorHandlers = {
    add: addStructure, toggleVisibility, locate, open, duplicate: duplicateEntity,
    commit: (command: EditorCommand) => execute([command]),
    remove: (entity: CanvasEntity, trigger?: HTMLElement | null) => confirmRemove(removeCommands([entity]), entityName(entity), false, trigger),
    confirmRemove: (commands: readonly EditorCommand[], name?: string, trigger?: HTMLElement | null) =>
      confirmRemove(commands, name, false, trigger),
  };
  const latestInspectorHandlers = useRef(inspectorHandlers);
  useLayoutEffect(() => { latestInspectorHandlers.current = inspectorHandlers; });
  const [inspectorActions] = useState(() => ({
    add: (...args: Parameters<typeof addStructure>) => latestInspectorHandlers.current.add(...args),
    toggleVisibility: (entity: CanvasEntity) => latestInspectorHandlers.current.toggleVisibility(entity),
    locate: (entity: CanvasEntity) => latestInspectorHandlers.current.locate(entity),
    open: (...args: Parameters<typeof open>) => latestInspectorHandlers.current.open(...args),
    select: (entity: CanvasEntity) => setSelected([entity]),
    commit: (command: EditorCommand) => latestInspectorHandlers.current.commit(command),
    duplicate: (entity: CanvasEntity) => latestInspectorHandlers.current.duplicate(entity),
    remove: (...args: Parameters<typeof inspectorHandlers.remove>) => latestInspectorHandlers.current.remove(...args),
    confirmRemove: (...args: Parameters<typeof inspectorHandlers.confirmRemove>) => latestInspectorHandlers.current.confirmRemove(...args),
  }));

  const codePanel = (
    <CodePane data-dbml-panel data-overlay-scroll>
      <DeferredDbml document={document} draftKey={draftKey} readOnly={navigationModal}
        onApply={(expected, next) => change(expected, next, "dbml")} onSave={onSave} onClose={closeDbml} />
    </CodePane>
  );
  const inspector = (
    <>
      <InspectorHeading>
        <PanelTitle id={inspectorTitleId}>{t("structure.title")}</PanelTitle>
        {(!desktop || !showToolbar) && <Button onClick={closeInspector}>{t("close")}</Button>}
      </InspectorHeading>
      {codeInSidebar && !presenting ? codePanel : (
        <EditorInspector document={document} customTypes={types} selection={selection} readOnly={navigationModal} filterRef={structureFilter}
          state={structure} onStateChange={setStructure} {...inspectorActions} />
      )}
      <InspectorFooter>
        <ToggleButtonGroup size="small" exclusive value={codeInSidebar ? "code" : "structure"}
          onChange={(_, value: "code" | "structure" | null) => { if (value) changeSurface(value === "code"); }}
          aria-label={t("structure.surface")}>
          <ToggleButton value="structure" data-dbml-action><ListAltOutlined fontSize="small" />{t("structure.title")}</ToggleButton>
          <ToggleButton value="code" ref={structureCodeButton} data-tour-target={desktopSidebar ? "dbml" : undefined}>
            <CodeOutlined fontSize="small" />DBML
          </ToggleButton>
        </ToggleButtonGroup>
        <ActionTooltip title={t("issues")}>
          <ActionIconButton aria-label={t("issues")} data-dbml-action onClick={() => open({ kind: "issues" })}>
            <RuleOutlined fontSize="small" />
          </ActionIconButton>
        </ActionTooltip>
      </InspectorFooter>
    </>
  );
  const mobileDrawer = mobileSidebar && !overlay && !navigationModal;
  const sidebarExpanded = desktopSidebar || mobileDrawer;
  const sidebarToggleLabel = t(sidebarExpanded ? "sidebar_collapse" : "sidebar_show");
  const sidebarToggle = showToolbar && showSidebar && (
    <ActionTooltip placement="bottom" title={sidebarToggleLabel}>
      <ActionIconButton ref={sidebarButton} type="button" aria-label={sidebarToggleLabel} aria-expanded={sidebarExpanded}
        aria-controls={sidebarExpanded ? inspectorId : undefined} color={sidebarExpanded ? "primary" : "default"}
        onClick={toggleSidebar}>
        {sidebarExpanded ? <KeyboardDoubleArrowLeft fontSize="small" aria-hidden /> : <KeyboardDoubleArrowRight fontSize="small" aria-hidden />}
      </ActionIconButton>
    </ActionTooltip>
  );
  const editorTools = (showToolbar || presentation) ? (
    <EditorToolGroups>
      {showToolbar && (
        <CanvasButtonGroup role="group" aria-label={t("tools")}>
          <ToggleButtonGroup size="small" exclusive value={tool} aria-label={t("canvas_tool")}
            onChange={(_, value: Tool | null) => { if (value) setTool(value); }}>
            <ActionTooltip title={t("tool_select")} placement="top">
              <ToggleButton value="select" aria-label={t("tool_select")}><ControlCameraOutlined fontSize="small" /></ToggleButton>
            </ActionTooltip>
            <ActionTooltip title={t("tool_pan_shortcut")} placement="top" describeChild>
              <ToggleButton value="pan" aria-label={t("tool_pan")} aria-keyshortcuts="Space"><PanToolOutlined fontSize="small" /></ToggleButton>
            </ActionTooltip>
            <ActionTooltip title={t("tool_link")} placement="top">
              <ToggleButton value="link" data-tour-target="link" aria-label={t("tool_link")}><LinkOutlined fontSize="small" /></ToggleButton>
            </ActionTooltip>
          </ToggleButtonGroup>
          <ActionTooltip title={t("canvas:fit_view")} placement="top">
            <ActionIconButton aria-label={t("canvas:fit_view")} onClick={() => canvas.current?.fit()}>
              <FitScreenOutlined fontSize="small" />
            </ActionIconButton>
          </ActionTooltip>
          <ActionTooltip title={t("undo")} placement="top">
            <span>
              <ActionIconButton aria-label={t("undo")} disabled={!history.position} onClick={() => undo(-1)}><UndoOutlined fontSize="small" /></ActionIconButton>
            </span>
          </ActionTooltip>
          <ActionTooltip title={t("redo")} placement="top">
            <span>
              <ActionIconButton aria-label={t("redo")} disabled={history.position === history.entries.length} onClick={() => undo(1)}><RedoOutlined fontSize="small" /></ActionIconButton>
            </span>
          </ActionTooltip>
          {!desktopSidebar && <ActionTooltip title="DBML" placement="top">
            <ActionIconButton ref={dbmlButton} data-tour-target="dbml" aria-label="DBML" aria-expanded={dbml} onClick={toggleDbml}>
              <CodeOutlined fontSize="small" />
            </ActionIconButton>
          </ActionTooltip>}
        </CanvasButtonGroup>
      )}
      <CanvasButtonGroup role="group" aria-label={t("document_commands")}>
        {showToolbar && (
          <>
            <CommandTooltip description={t("command_table_hint")}>
              <EditorMenuButton data-primary-command="" data-tour-target="table" aria-label={t("table_add")}
                onClick={() => open({ kind: "table" })}>
                <TableChartOutlined fontSize="small" aria-hidden />
                <span data-editor-command-label>{t("table_add")}</span>
              </EditorMenuButton>
            </CommandTooltip>
            {documentActions && (
              <ActionTooltip title={t("workspace:command_new_diagram_hint")} describeChild placement="top"
                popperModifiers={[{ name: "computeStyles", options: { adaptive: false } }]}>
                <EditorMenuButton type="button" aria-label={t("library:new_diagram_title")} aria-haspopup="dialog"
                  aria-disabled={documentActions.busy}
                  onClick={() => { if (!documentActions.busy) documentActions.onCreate(); }}
                  sx={{ "&[aria-disabled='true']": { color: "text.disabled", cursor: "default" } }}>
                  <NoteAddOutlined fontSize="small" aria-hidden />
                  <span data-editor-command-label>{t("workspace:command_new_diagram")}</span>
                </EditorMenuButton>
              </ActionTooltip>
            )}
            <CommandTooltip description={t("command_file_hint")}>
              <EditorMenuButton id={`${commandMenuId}-file`} aria-label={t("file_menu")} aria-haspopup="menu"
                aria-expanded={menu?.kind === "file"} aria-controls={menu?.kind === "file" ? commandMenuId : undefined}
                onClick={(event) => setMenu({ kind: "file", anchor: event.currentTarget })}>
                <FolderOpenOutlined fontSize="small" aria-hidden />
                <span data-editor-command-label>{t("file_menu")}</span>
              </EditorMenuButton>
            </CommandTooltip>
            <CommandTooltip description={t("command_add_hint")}>
              <EditorMenuButton id={`${commandMenuId}-add`} aria-label={t("add")} aria-haspopup="menu"
                aria-expanded={menu?.kind === "add"} aria-controls={menu?.kind === "add" ? commandMenuId : undefined}
                onClick={(event) => setMenu({ kind: "add", anchor: event.currentTarget })}>
                <PlaylistAddOutlined fontSize="small" aria-hidden />
                <span data-editor-command-label>{t("add")}</span>
              </EditorMenuButton>
            </CommandTooltip>
            <CommandTooltip description={t("command_more_hint")}>
              <ActionIconButton id={`${commandMenuId}-more`} ref={moreButton} aria-label={t("more")} aria-haspopup="menu"
                aria-expanded={menu?.kind === "other"} aria-controls={menu?.kind === "other" ? commandMenuId : undefined}
                onClick={(event) => setMenu({ kind: "other", anchor: event.currentTarget })}>
                <MoreHoriz fontSize="small" aria-hidden />
              </ActionIconButton>
            </CommandTooltip>
          </>
        )}
        {presentation}
      </CanvasButtonGroup>
    </EditorToolGroups>
  ) : undefined;

  return (
    <Workbench aria-label={t("editor_label")} data-diagram-workbench>
      {error && !overlay && <EditorialAlert severity="error" closeText={t("close")} onClose={() => setError(undefined)}>{error}</EditorialAlert>}
      <EditorColumns data-structure={desktopSidebar}>
        {desktopSidebar && (
          <Inspector ref={attachInspector} id={inspectorId} aria-labelledby={inspectorTitleId}
            className="nodia-structure-panel" data-code={codeInSidebar} />
        )}
        <CanvasSlot>
          <EditorSurfaces data-dbml-open={dbml && !codeInSidebar && !presenting}>
            <DiagramCanvas document={document} selection={selection} ref={canvas} onSelectionChange={selectCanvas}
              onActivate={activate} onConnect={connect} onViewportChange={setViewport}
              onToggleLock={(entity) => toggleTableFlag(entity, "locked")}
              onToggleCollapse={(entity) => toggleTableFlag(entity, "collapsed")}
              onDuplicateEntity={duplicateEntity}
              onRemoveEntity={(entity) => confirmRemove(removeCommands([entity]), entityName(entity))}
              onFocusSearch={(trigger) => open({ kind: "search" }, trigger)}
              onToggleConnector={() => changeOptions({ ...options, connector: options.connector === "orthogonal" ? "curved" : "orthogonal" })}
              onMove={(changes) => execute([{ type: "entities.move", positions: changes.map(({ entity, x, y }) => ({ ...entity, x, y })) }])}
              onResize={({ entity, width, height }) => resize(entity, width, height)}
              gridHost={gridHost} cornerControls={sidebarToggle} editorTools={editorTools} presenting={presenting}
              shortcutsEnabled={!blockingOverlay}
              options={canvasOptions} />
            {dbml && !codeInSidebar && !presenting && codePanel}
          </EditorSurfaces>
        </CanvasSlot>
      </EditorColumns>
      {!desktop && showSidebar && <StructureDrawer open={mobileDrawer} anchor="bottom" onClose={closeInspector}
        transitionDuration={reduceMotion ? 0 : undefined}
        ModalProps={{ keepMounted: true, disableRestoreFocus: true }}
        slotProps={{
          paper: {
            id: inspectorId, role: "dialog", "aria-modal": true, "aria-labelledby": inspectorTitleId,
            elevation: 0, ref: mobileDrawer ? followDrawerViewport : undefined,
            className: "nodia-structure-panel",
            onKeyDown: (event: ReactKeyboardEvent) => { if (event.key === "Escape") event.preventDefault(); },
          },
          transition: { onExited: () => {
            if (returnFromDrawer.current) {
              returnFromDrawer.current = false;
              restoreDialogFocus(() => [sidebarButton.current]);
            }
          } },
        }}>
        <div ref={attachInspector} style={{ display: "contents" }} />
      </StructureDrawer>}
      {showSidebar && createPortal(inspector, inspectorHost)}
      <WorkbenchMenu id={commandMenuId} anchor={menu?.anchor} commands={commands}
        reducedMotion={reduceMotion} close={() => setMenu(null)} onCommand={runCommand} />
      {renderOverlay()}
    </Workbench>
  );
}
