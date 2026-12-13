import AddOutlined from "@mui/icons-material/AddOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import ControlCameraOutlined from "@mui/icons-material/ControlCameraOutlined";
import FitScreenOutlined from "@mui/icons-material/FitScreenOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import FolderOpenOutlined from "@mui/icons-material/FolderOpenOutlined";
import ListAltOutlined from "@mui/icons-material/ListAltOutlined";
import PlaylistAddOutlined from "@mui/icons-material/PlaylistAddOutlined";
import RuleOutlined from "@mui/icons-material/RuleOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import PanToolOutlined from "@mui/icons-material/PanToolOutlined";
import RedoOutlined from "@mui/icons-material/RedoOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import { Alert, Button, Drawer, IconButton, Menu, MenuItem, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import DeferredFormatDialog from "../../../formats/components/DeferredFormatDialog";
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
import { applyEditorCommand, createRelationship, createTable, type EditorCommand } from "../../domain/commands";
import { placeDiagramEntity } from "../../domain/geometry";
import { EditorCommandError } from "../../domain/editorError";
import { diagnoseDiagram, getDialect } from "../../domain/dialects";
import CustomTypeDialog from "../CustomTypeDialog";
import DiagramCanvas, { type CanvasEntity, type CanvasField, type DiagramCanvasHandle } from "../DiagramCanvas";
import { CanvasButtonGroup } from "../DiagramCanvas/styles";
import EditorDialog from "../EditorDialog";
import EditorInspector, { type StructureKind, type StructureState } from "../EditorInspector";
import { AnnotationDialog, EnumDialog, TypeDialog } from "../EntityDialogs";
import RelationshipDialog from "../RelationshipDialog";
import { ConstraintDialog, FieldDialog, TableDialog } from "../TableDialogs";
import ViewDialog from "../ViewDialog";
import WorkspaceTour from "../WorkspaceTour/WorkspaceTour";
import DeferredDbml from "./DeferredDbml";
import {
  CanvasSlot, CodePane, EditorColumns, EditorMenuButton, EditorSurfaces, EditorToolGroups,
  Inspector, InspectorFooter, InspectorHeading, Workbench,
} from "./styles";
import { EnginePanel, IssuesPanel, OptionsPanel, SearchPanel, TimelinePanel } from "./WorkbenchPanels";

interface EditorWorkbenchProps {
  document: DiagramDocument;
  draftKey: string;
  exportName?: string;
  showToolbar: boolean;
  showSidebar: boolean;
  presenting: boolean;
  presentation?: ReactNode;
  navigationModal: boolean;
  initialTourStep?: number;
  onChange(expected: DiagramDocument, next: DiagramDocument): boolean;
  onSave(): void;
  documentActions?: {
    canSave: boolean;
    busy: boolean;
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
  documentActions,
}: EditorWorkbenchProps) {
  const { t } = useTranslation(["editor", "canvas", "library", "workspace"]);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("sm"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const canvas = useRef<DiagramCanvasHandle>(null);
  const dbmlButton = useRef<HTMLButtonElement>(null);
  const structureCodeButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const clipboardRequest = useRef(0);
  const inspectorId = useId();
  const inspectorTitleId = useId();
  const [selected, setSelected] = useState<CanvasEntity[]>([]);
  const [inspect, setInspect] = useState(true);
  const [mobileInspect, setMobileInspect] = useState(false);
  const [structure, setStructure] = useState<StructureState>({ kind: "table", filter: "" });
  const [history, setHistory] = useState(emptyHistory);
  const [options, setOptions] = useState(readViewOptions);
  const [tool, setTool] = useState<Tool>("select");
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
  const selection = selected.filter(({ kind, id }) => resourceIds[kind].has(id));
  const copyable = selection.filter(({ kind }) => kind !== "relationship");
  const blockingOverlay = navigationModal || Boolean(overlay || menu) || (mobileInspect && !desktop);
  const blockShortcuts = blockingOverlay || presenting;
  const desktopSidebar = desktop && showSidebar && inspect;
  const mobileSidebar = !desktop && showSidebar && mobileInspect;
  const codeInSidebar = dbml && (desktopSidebar || mobileSidebar);

  function open(value: EditorOverlay) {
    const placing = (value.kind === "table" || value.kind === "view" || value.kind === "note" || value.kind === "area")
      && value.id === undefined;
    setPlacementViewport(placing && document.viewport.fitOnOpen ? canvas.current?.getViewport() : undefined);
    setMenu(null);
    setError(undefined);
    setOverlay(value);
  }

  function close() {
    setError(undefined);
    setOverlay(null);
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
        setError(t("errors.stale"));
        sileo.error(diagramNotice(t("errors.stale")));
        return false;
      }
      if (next !== document && label !== "viewport.set") sileo.success(diagramNotice(t("change_applied")));
      return true;
    } catch (failure) {
      const message = failure instanceof EditorCommandError ? t(`errors.${failure.code}`) : t("errors.general");
      setError(message);
      sileo.error(diagramNotice(message));
      return false;
    }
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
      if (desktop) setInspect(true);
      else setMobileInspect(true);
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
    if (mobileSidebar) setMobileInspect(false);
    focus(entity);
  }

  function addStructure(kind: StructureKind) {
    if (kind !== "table") {
      open({ kind });
      return;
    }
    const name = unusedName("table", [...content.tables, ...content.views]);
    const table = createTable(crypto.randomUUID(), name, placeDiagramEntity(effectivePlacement()));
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

  function confirmRemove(commands: readonly EditorCommand[], name?: string, cut = false) {
    if (!commands.length) return;
    open({
      kind: "confirm", commands, destructive: true, cut,
      title: t(cut ? "cut" : "remove"), label: t(cut ? "cut" : "remove"),
      message: name ? t("remove_confirmation", { name }) : t("remove_selection_confirmation"),
    });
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

  function discover() {
    const commands = [{ type: "relationship.detect" }] as const;
    try {
      const count = compute(commands).content.relationships.length - content.relationships.length;
      if (!count) {
        sileo.info(diagramNotice(t("no_relations_detected")));
        return;
      }
      open({ kind: "confirm", commands, title: t("detect"), label: t("apply"),
        message: t("detect_confirmation", { count }) });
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
      sileo.success(diagramNotice(t("change_applied")));
    } catch {
      sileo.error(diagramNotice(t("errors.general")));
    }
  }

  function toggleSidebar() {
    if (desktop) setInspect(!inspect);
    else setMobileInspect(!mobileInspect);
    if (desktopSidebar || mobileSidebar) setDbml(false);
  }

  function closeDrawer() {
    setMobileInspect(false);
    setDbml(false);
  }

  function changeSurface(next: boolean) {
    setDbml(next);
    if (next && showSidebar) {
      if (desktop) setInspect(true);
      else setMobileInspect(true);
    }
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
    if (event.altKey && !modifier && key === "e") {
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
      open({ kind: "search" });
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
      else confirmRemove(removeCommands(copyable), undefined, true);
    } else if (modifier && key === "v" && clipboard && !navigator.clipboard?.writeText) {
      event.preventDefault();
      paste(clipboard);
    } else if (key === "delete" && selection.length) {
      event.preventDefault();
      confirmRemove(removeCommands());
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
      case "constraints": {
        const owner = content.tables.find((item) => item.id === overlay.tableId);
        if (!owner) return null;
        if (overlay.kind === "constraints") return <ConstraintDialog table={owner} {...actions} />;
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
      case "options": return <OptionsPanel value={options} onChange={changeOptions} close={close} />;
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
      case "seeds": return <DeferredFormatDialog kind={overlay.kind} onClose={close} view={options}
        document={exportName?.trim() ? { ...document, name: exportName.trim() } : document} />;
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
            sileo.error(diagramNotice(t("errors.general")));
            return false;
          }
        }} />;
      case "confirm": {
        const pendingCut = overlay.cut ? copyDiagramSelection(content, copyable) : null;
        return <EditorDialog title={overlay.title} onClose={close} error={error} destructive={overlay.destructive}
          submitLabel={overlay.label} onSubmit={(event) => {
            event.preventDefault();
            if (execute(overlay.commands)) {
              if (pendingCut) copy(pendingCut);
              close();
            }
          }}>
          <Typography>{overlay.message}</Typography>
        </EditorDialog>;
      }
    }
  }

  const codePanel = (
    <CodePane data-dbml-panel>
      <DeferredDbml document={document} draftKey={draftKey}
        onApply={(expected, next) => change(expected, next, "dbml")} onSave={onSave} onClose={closeDbml} />
    </CodePane>
  );
  const inspector = (
    <>
      {codeInSidebar && !presenting ? codePanel : (
        <EditorInspector document={document} customTypes={types} selection={selection} readOnly={navigationModal}
          state={structure} onStateChange={setStructure} add={addStructure} toggleVisibility={toggleVisibility}
          select={(entity) => setSelected([entity])} locate={locate} open={open} commit={(command) => execute([command])}
          duplicate={duplicateEntity} remove={(entity) => confirmRemove(removeCommands([entity]))}
          confirmRemove={confirmRemove} />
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
        <Tooltip title={t("issues")}>
          <IconButton aria-label={t("issues")} data-dbml-action onClick={() => open({ kind: "issues" })}>
            <RuleOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </InspectorFooter>
    </>
  );
  const mobileDrawer = mobileSidebar && !overlay && !navigationModal;
  const editorTools = (showToolbar || presentation) ? (
    <EditorToolGroups>
      {showToolbar && (
        <CanvasButtonGroup role="group" aria-label={t("tools")}>
          <ToggleButtonGroup size="small" exclusive value={tool} aria-label={t("canvas_tool")}
            onChange={(_, value: Tool | null) => { if (value) setTool(value); }}>
            <Tooltip title={t("tool_select")} placement="top">
              <ToggleButton value="select" aria-label={t("tool_select")}><ControlCameraOutlined fontSize="small" /></ToggleButton>
            </Tooltip>
            <Tooltip title={t("tool_pan_shortcut")} placement="top" describeChild>
              <ToggleButton value="pan" aria-label={t("tool_pan")} aria-keyshortcuts="Space"><PanToolOutlined fontSize="small" /></ToggleButton>
            </Tooltip>
            <Tooltip title={t("tool_link")} placement="top">
              <ToggleButton value="link" data-tour-target="link" aria-label={t("tool_link")}><LinkOutlined fontSize="small" /></ToggleButton>
            </Tooltip>
          </ToggleButtonGroup>
          <Tooltip title={t("canvas:fit_view")} placement="top">
            <IconButton aria-label={t("canvas:fit_view")} onClick={() => canvas.current?.fit()}>
              <FitScreenOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={t("undo")} placement="top">
            <span>
              <IconButton aria-label={t("undo")} disabled={!history.position} onClick={() => undo(-1)}><UndoOutlined fontSize="small" /></IconButton>
            </span>
          </Tooltip>
          <Tooltip title={t("redo")} placement="top">
            <span>
              <IconButton aria-label={t("redo")} disabled={history.position === history.entries.length} onClick={() => undo(1)}><RedoOutlined fontSize="small" /></IconButton>
            </span>
          </Tooltip>
          {!desktopSidebar && <Tooltip title="DBML" placement="top">
            <IconButton ref={dbmlButton} data-tour-target="dbml" aria-label="DBML" aria-expanded={dbml} onClick={toggleDbml}>
              <CodeOutlined fontSize="small" />
            </IconButton>
          </Tooltip>}
          {showSidebar && <Tooltip title={t("structure.title")} placement="top">
            <IconButton aria-label={t("structure.title")} aria-expanded={desktopSidebar || mobileDrawer}
              aria-controls={desktopSidebar || mobileDrawer ? inspectorId : undefined} onClick={toggleSidebar}>
              <ViewSidebarOutlined fontSize="small" sx={{ transform: "scaleX(-1)" }} />
            </IconButton>
          </Tooltip>}
        </CanvasButtonGroup>
      )}
      <CanvasButtonGroup role="group" aria-label={t("document_commands")}>
        {showToolbar && (
          <>
            <Tooltip title={t("table_add")} placement="top">
              <IconButton color="primary" data-tour-target="table" aria-label={t("table_add")} onClick={() => open({ kind: "table" })}>
                <AddOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={t("file_menu")} placement="top">
              <EditorMenuButton aria-label={t("file_menu")} aria-haspopup="menu" aria-expanded={menu?.kind === "file"}
                onClick={(event) => setMenu({ kind: "file", anchor: event.currentTarget })}>
                <FolderOpenOutlined fontSize="small" aria-hidden />
                <span data-editor-command-label>{t("file_menu")}</span>
              </EditorMenuButton>
            </Tooltip>
            <Tooltip title={t("add")} placement="top">
              <EditorMenuButton aria-label={t("add")} aria-haspopup="menu" aria-expanded={menu?.kind === "add"}
                onClick={(event) => setMenu({ kind: "add", anchor: event.currentTarget })}>
                <PlaylistAddOutlined fontSize="small" aria-hidden />
                <span data-editor-command-label>{t("add")}</span>
              </EditorMenuButton>
            </Tooltip>
            <Tooltip title={t("more")} placement="top">
              <IconButton ref={moreButton} aria-label={t("more")} aria-haspopup="menu" aria-expanded={menu?.kind === "other"}
                onClick={(event) => setMenu({ kind: "other", anchor: event.currentTarget })}><MoreHoriz fontSize="small" /></IconButton>
            </Tooltip>
          </>
        )}
        {presentation}
      </CanvasButtonGroup>
    </EditorToolGroups>
  ) : undefined;

  return (
    <Workbench aria-label={t("editor_label")} data-diagram-workbench>
      {error && !overlay && <Alert severity="error" onClose={() => setError(undefined)}>{error}</Alert>}
      <EditorColumns data-structure={desktopSidebar}>
        {desktopSidebar && (
          <Inspector id={inspectorId} aria-label={t("structure.title")} data-code={codeInSidebar}>
            {inspector}
          </Inspector>
        )}
        <CanvasSlot>
          <EditorSurfaces data-dbml-open={dbml && !codeInSidebar && !presenting}>
            <DiagramCanvas document={document} selection={selection} ref={canvas} onSelectionChange={selectCanvas}
              onActivate={activate} onConnect={connect} onViewportChange={setViewport}
              onToggleLock={(entity) => toggleTableFlag(entity, "locked")}
              onToggleCollapse={(entity) => toggleTableFlag(entity, "collapsed")}
              onDuplicateEntity={duplicateEntity}
              onRemoveEntity={(entity) => confirmRemove(removeCommands([entity]))}
              onFocusSearch={() => open({ kind: "search" })}
              onToggleConnector={() => changeOptions({ ...options, connector: options.connector === "orthogonal" ? "curved" : "orthogonal" })}
              onMove={(changes) => execute([{ type: "entities.move", positions: changes.map(({ entity, x, y }) => ({ ...entity, x, y })) }])}
              onResize={({ entity, width, height }) => resize(entity, width, height)}
              editorTools={editorTools} shortcutsEnabled={!blockingOverlay}
              options={{ ...options, tool, showControls: showToolbar }} />
            {dbml && !codeInSidebar && !presenting && codePanel}
          </EditorSurfaces>
        </CanvasSlot>
      </EditorColumns>
      {!desktop && showSidebar && <Drawer open={mobileDrawer} anchor="bottom" onClose={closeDrawer}
        transitionDuration={reduceMotion ? 0 : undefined}
        ModalProps={{ keepMounted: true }}
        slotProps={{ paper: {
          id: inspectorId, role: "dialog", "aria-modal": true, "aria-labelledby": inspectorTitleId,
          elevation: 0,
          sx: { blockSize: "min(75dvh, 42rem)", overflow: "visible", pb: "env(safe-area-inset-bottom, 0px)" },
        } }}>
        <InspectorHeading>
          <Typography component="h2" variant="subtitle1" id={inspectorTitleId} sx={{ fontWeight: 700 }}>{t("structure.title")}</Typography>
          <Button sx={{ minHeight: 44 }} onClick={closeDrawer}>{t("close")}</Button>
        </InspectorHeading>
        {inspector}
      </Drawer>}
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        transitionDuration={reduceMotion ? 0 : undefined}
        slotProps={{ list: { "aria-label": t(menu?.kind === "add" ? "add" : menu?.kind === "file" ? "file_menu" : "more") } }}>
        {menu?.kind === "add" ? [
          <MenuItem key="relationship" disabled={!content.tables.some(({ fields }) => fields.length > 0)} onClick={() => open({ kind: "relationship" })}>{t("relationship_add")}</MenuItem>,
          <MenuItem key="view" disabled={!content.tables.length} onClick={() => open({ kind: "view" })}>{t("view_add")}</MenuItem>,
          <MenuItem key="note" onClick={() => open({ kind: "note" })}>{t("note_add")}</MenuItem>,
          <MenuItem key="area" onClick={() => open({ kind: "area" })}>{t("area_add")}</MenuItem>,
          ...(dialect.hasEnums ? [<MenuItem key="enum" onClick={() => open({ kind: "enum" })}>{t("enum_add")}</MenuItem>] : []),
          ...(dialect.hasTypes ? [<MenuItem key="type" onClick={() => open({ kind: "type" })}>{t("type_add")}</MenuItem>] : []),
        ] : menu?.kind === "file" ? [
          ...(documentActions ? [
            <MenuItem key="save" disabled={!documentActions.canSave || documentActions.busy}
              onClick={() => { setMenu(null); onSave(); }}>{t("library:save")}</MenuItem>,
            <MenuItem key="save-as" disabled={documentActions.busy} onClick={() => {
              setMenu(null);
              documentActions.onSaveAs();
            }}>{t("library:save_copy_title")}</MenuItem>,
            <MenuItem key="download" disabled={documentActions.busy} onClick={() => {
              setMenu(null);
              documentActions.onDownload();
            }}>{t("library:download")}</MenuItem>,
            <MenuItem key="details" onClick={() => {
              setMenu(null);
              documentActions.onDetails();
            }}>{t("workspace:document_details")}</MenuItem>,
          ] : []),
          <MenuItem key="import" onClick={() => open({ kind: "import" })}>{t("import_command")}</MenuItem>,
          <MenuItem key="export" onClick={() => open({ kind: "export" })}>{t("export_command")}</MenuItem>,
          <MenuItem key="seeds" onClick={() => open({ kind: "seeds" })}>{t("seed_command")}</MenuItem>,
        ] : [
          <MenuItem key="engine" onClick={() => open({ kind: "engine" })}>{t("engine_change")}</MenuItem>,
          <MenuItem key="detect" onClick={() => { setMenu(null); discover(); }}>{t("detect")}</MenuItem>,
          <MenuItem key="arrange" onClick={() => { setMenu(null); execute([{ type: "layout.arrange" }]); }}>{t("arrange")}</MenuItem>,
          <MenuItem key="options" onClick={() => open({ kind: "options" })}>{t("options")}</MenuItem>,
          <MenuItem key="catalog" onClick={() => open({ kind: "catalog" })}>{t("catalog")}</MenuItem>,
          <MenuItem key="issues" onClick={() => open({ kind: "issues" })}>{t("issues")}</MenuItem>,
          <MenuItem key="timeline" onClick={() => open({ kind: "timeline" })}>{t("timeline")}</MenuItem>,
          <MenuItem key="tour" onClick={() => open({ kind: "tour" })}>{t("tour")}</MenuItem>,
          <MenuItem key="duplicate" disabled={!copyable.length} onClick={() => { setMenu(null); duplicate(); }}>{t("duplicate")}</MenuItem>,
          <MenuItem key="copy" disabled={!copyable.length} onClick={() => { setMenu(null); copy(); }}>{t("copy")}</MenuItem>,
          <MenuItem key="cut" disabled={!copyable.length} onClick={() => confirmRemove(removeCommands(copyable), undefined, true)}>{t("cut")}</MenuItem>,
          <MenuItem key="paste" disabled={!clipboard && !navigator.clipboard?.readText} onClick={() => {
            setMenu(null);
            void pasteFromSystem();
          }}>{t("paste")}</MenuItem>,
          <MenuItem key="remove" disabled={!selection.length} onClick={() => confirmRemove(removeCommands())}>{t("remove")}</MenuItem>,
          <MenuItem key="fullscreen" disabled={!window.document.fullscreenEnabled}
            onClick={() => {
              setMenu(null);
              if (window.document.fullscreenElement) void window.document.exitFullscreen();
              else void window.document.documentElement.requestFullscreen().catch(() => sileo.error(diagramNotice(t("errors.general"))));
            }}>{t("fullscreen")}</MenuItem>,
        ]}
      </Menu>
      {renderOverlay()}
    </Workbench>
  );
}
