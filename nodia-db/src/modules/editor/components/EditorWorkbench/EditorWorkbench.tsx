import AddOutlined from "@mui/icons-material/AddOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import ControlCameraOutlined from "@mui/icons-material/ControlCameraOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import FolderOpenOutlined from "@mui/icons-material/FolderOpenOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import PanToolOutlined from "@mui/icons-material/PanToolOutlined";
import RedoOutlined from "@mui/icons-material/RedoOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import { Alert, Box, Button, Drawer, IconButton, Menu, MenuItem, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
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
import { unusedName } from "../../application/entityKeys";
import { emptyHistory, moveHistory, recordHistory } from "../../application/history";
import { readViewOptions, storeViewOptions, type ViewOptions } from "../../application/viewOptions";
import { applyEditorCommand, createRelationship, type EditorCommand } from "../../domain/commands";
import { EditorCommandError } from "../../domain/editorError";
import { diagnoseDiagram, getDialect } from "../../domain/dialects";
import CustomTypeDialog from "../CustomTypeDialog";
import DiagramCanvas, { type CanvasEntity, type CanvasField, type DiagramCanvasHandle } from "../DiagramCanvas";
import EditorDialog from "../EditorDialog";
import EditorInspector from "../EditorInspector";
import { AnnotationDialog, EnumDialog, TypeDialog } from "../EntityDialogs";
import RelationshipDialog from "../RelationshipDialog";
import { ConstraintDialog, FieldDialog, TableDialog } from "../TableDialogs";
import ViewDialog from "../ViewDialog";
import DeferredDbml from "./DeferredDbml";
import { CanvasSlot, EditorColumns, EditorSurfaces, Inspector, ToolStrip, Workbench } from "./styles";
import { EnginePanel, IssuesPanel, OptionsPanel, SearchPanel, TimelinePanel, TourPanel } from "./WorkbenchPanels";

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
}

type Tool = "select" | "pan" | "link";
type MenuKind = "add" | "file" | "other";

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    Boolean(target.closest("input,textarea,select,[contenteditable='true'],[role='textbox'],[data-dbml-panel]"));
}

export default function EditorWorkbench({
  document, draftKey, exportName, showToolbar, showSidebar, presenting, presentation, navigationModal, initialTourStep, onChange, onSave,
}: EditorWorkbenchProps) {
  const { t } = useTranslation("editor");
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const canvas = useRef<DiagramCanvasHandle>(null);
  const dbmlButton = useRef<HTMLButtonElement>(null);
  const clipboardRequest = useRef(0);
  const inspectorId = useId();
  const [selected, setSelected] = useState<CanvasEntity[]>([]);
  const [inspect, setInspect] = useState(true);
  const [mobileInspect, setMobileInspect] = useState(false);
  const [history, setHistory] = useState(emptyHistory);
  const [options, setOptions] = useState(readViewOptions);
  const [tool, setTool] = useState<Tool>("select");
  const [catalog, setCatalog] = useState(readCustomTypes);
  const [dbml, setDbml] = useState(false);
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
  const blockShortcuts = navigationModal || Boolean(overlay) || Boolean(menu) || (mobileInspect && !desktop) || presenting;

  function open(value: EditorOverlay) {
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

  function activate(entity: CanvasEntity) {
    setSelected([entity]);
    if (showSidebar) {
      if (desktop) setInspect(true);
      else setMobileInspect(true);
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
    const next = buildPasteCommands(document, data);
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

  function duplicate() {
    paste(copyDiagramSelection(content, copyable), "duplicate");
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

  function setViewport(viewport: DiagramViewport) {
    if (viewport.zoom === document.viewport.zoom && viewport.pan.x === document.viewport.pan.x && viewport.pan.y === document.viewport.pan.y) return;
    execute([{ type: "viewport.set", viewport }]);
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

  function toggleDbml() {
    setDbml((value) => !value);
  }

  const shortcuts = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || blockShortcuts) return;
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const typing = isTypingTarget(target);
    if (target?.closest("[data-dbml-panel]")) return;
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
    switch (overlay.kind) {
      case "table": return <TableDialog document={document} table={table} {...actions} />;
      case "field":
      case "constraints": {
        const owner = content.tables.find((item) => item.id === overlay.tableId);
        if (!owner) return null;
        if (overlay.kind === "constraints") return <ConstraintDialog table={owner} {...actions} />;
        return <FieldDialog document={document} table={owner} field={owner.fields.find((item) => item.id === id)} customTypes={types} {...actions} />;
      }
      case "relationship": return <RelationshipDialog document={document}
        relationship={content.relationships.find((item) => item.id === id)} {...actions} />;
      case "view": return <ViewDialog document={document} existing={content.views.find((item) => item.id === id)} {...actions} />;
      case "note": return <AnnotationDialog kind="note" document={document} item={content.notes.find((item) => item.id === id)} {...actions} />;
      case "area": return <AnnotationDialog kind="area" document={document} item={content.areas.find((item) => item.id === id)} {...actions} />;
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
        close();
        requestAnimationFrame(() => canvas.current?.fit());
        sileo.success(diagramNotice(t("schema_imported")));
        return true;
      }} />;
      case "export":
      case "seeds": return <DeferredFormatDialog kind={overlay.kind} onClose={close} view={options}
        document={exportName?.trim() ? { ...document, name: exportName.trim() } : document} />;
      case "tour": return <TourPanel initialStep={initialTourStep ?? 1} close={close} />;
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

  const inspector = <EditorInspector document={document} selection={selection} readOnly={navigationModal}
    select={focus} open={open} commit={(command) => execute([command])} duplicate={duplicate} confirmRemove={confirmRemove} />;
  const mobileDrawer = !desktop && mobileInspect && showSidebar && !overlay && !navigationModal;

  return (
    <Workbench aria-label={t("editor_label")}>
      <ToolStrip role="group" aria-label={t("tools")}>
        {showToolbar && (
          <>
            <Button variant="contained" startIcon={<AddOutlined />} sx={{ width: { xs: "100%", sm: "auto" } }}
              onClick={() => open({ kind: "table" })}>{t("table_add")}</Button>
            <Button startIcon={<FolderOpenOutlined aria-hidden />} aria-haspopup="menu" aria-expanded={menu?.kind === "file"}
              onClick={(event) => setMenu({ kind: "file", anchor: event.currentTarget })}>{t("file_menu")}</Button>
            <Button aria-haspopup="menu" aria-expanded={menu?.kind === "add"} onClick={(event) => setMenu({ kind: "add", anchor: event.currentTarget })}>{t("add")}</Button>
            <ToggleButtonGroup size="small" exclusive value={tool} aria-label={t("canvas_tool")}
              onChange={(_, value: Tool | null) => { if (value) setTool(value); }}>
              <ToggleButton value="select" aria-label={t("tool_select")} sx={{ minWidth: 44, minHeight: 44 }}><ControlCameraOutlined fontSize="small" /></ToggleButton>
              <ToggleButton value="pan" aria-label={t("tool_pan")} sx={{ minWidth: 44, minHeight: 44 }}><PanToolOutlined fontSize="small" /></ToggleButton>
              <ToggleButton value="link" aria-label={t("tool_link")} sx={{ minWidth: 44, minHeight: 44 }}><LinkOutlined fontSize="small" /></ToggleButton>
            </ToggleButtonGroup>
            <IconButton aria-label={t("undo")} disabled={!history.position} onClick={() => undo(-1)}><UndoOutlined /></IconButton>
            <IconButton aria-label={t("redo")} disabled={history.position === history.entries.length} onClick={() => undo(1)}><RedoOutlined /></IconButton>
            <IconButton aria-label={t("search")} onClick={() => open({ kind: "search" })}><SearchOutlined /></IconButton>
            <Button ref={dbmlButton} startIcon={<CodeOutlined />} aria-expanded={dbml} onClick={toggleDbml}>DBML</Button>
            {showSidebar && <IconButton aria-label={t("inspector")} aria-expanded={desktop ? inspect : mobileInspect}
              aria-controls={desktop && inspect ? inspectorId : undefined} onClick={() => desktop ? setInspect(!inspect) : setMobileInspect(!mobileInspect)}>
              <ViewSidebarOutlined />
            </IconButton>}
            <IconButton aria-label={t("more")} aria-haspopup="menu" aria-expanded={menu?.kind === "other"}
              onClick={(event) => setMenu({ kind: "other", anchor: event.currentTarget })}><MoreHoriz /></IconButton>
          </>
        )}
        {presentation}
      </ToolStrip>
      {error && !overlay && <Alert severity="error" onClose={() => setError(undefined)}>{error}</Alert>}
      <EditorColumns>
        <CanvasSlot>
          <EditorSurfaces data-dbml-open={dbml && !presenting}>
            <DiagramCanvas document={document} selection={selection} ref={canvas} onSelectionChange={setSelected}
              onActivate={activate} onConnect={connect} onViewportChange={setViewport}
              onMove={(changes) => execute([{ type: "entities.move", positions: changes.map(({ entity, x, y }) => ({ ...entity, x, y })) }])}
              onResize={({ entity, width, height }) => resize(entity, width, height)}
              options={{ ...options, tool, showControls: showToolbar }} />
            {dbml && !presenting && (
              <Box data-dbml-panel sx={{ minWidth: 0 }}>
                <DeferredDbml document={document} draftKey={draftKey}
                  onApply={(expected, next) => change(expected, next, "dbml")} onSave={onSave}
                  onClose={() => { setDbml(false); requestAnimationFrame(() => dbmlButton.current?.focus()); }} />
              </Box>
            )}
          </EditorSurfaces>
        </CanvasSlot>
        {desktop && showSidebar && inspect && (
          <Inspector id={inspectorId} aria-label={t("inspector")}>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>{t("inspector")}</Typography>
            {inspector}
          </Inspector>
        )}
      </EditorColumns>
      {mobileDrawer && <Drawer open anchor="bottom" onClose={() => setMobileInspect(false)}
        transitionDuration={reduceMotion ? 0 : undefined}
        slotProps={{ paper: { "aria-label": t("inspector"), sx: { maxHeight: "min(80dvh, 44rem)", p: 2 } } }}>
        <Stack spacing={1}>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
            <Typography component="h2" variant="h6">{t("inspector")}</Typography>
            <Button sx={{ minHeight: 44 }} onClick={() => setMobileInspect(false)}>{t("close")}</Button>
          </Box>
          {inspector}
        </Stack>
      </Drawer>}
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}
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
