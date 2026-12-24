import { useTheme } from "@mui/material/styles";
import { memo, useEffect, useEffectEvent, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { dotPattern, WorkspaceGridDots } from "../../../../components/WorkspaceGrid/styles";
import type { DiagramViewport } from "../../../library/domain/document";
import { CanvasDiagnostics } from "./CanvasDiagnostics";
import { CanvasDock } from "./CanvasDock";
import { CanvasNodes } from "./CanvasNodes";
import { CanvasRelationship } from "./CanvasRelationship";
import {
  clampZoom, directions, fieldCenter, fieldHeight, fieldKey, fitViewport, gridSize, intersects, moveNodes, nodeKey,
  relationshipWires, resizeNode, safeCanvasColor, sceneFor, worldBounds, zoomAt,
} from "./geometry";
import type { Bounds, CanvasNode, Point, Size } from "./geometry";
import { Background, CanvasCorner, CanvasNotice, CanvasViewport, RectangleOverlay, VisuallyHidden, WireLayer, World } from "./styles";
import type { CanvasEntity, CanvasField, DiagramCanvasProps, SelectionModifiers } from "./types";
import { useCanvasGestures } from "./useCanvasGestures";
import { relationshipLabelBounds } from "./wireRouting";

const MemoCanvasNodes = memo(CanvasNodes);
const MemoCanvasRelationship = memo(CanvasRelationship);
const minimumDetailedFieldHeight = 10;

const keyboardWidgets = [
  "input", "textarea", "select", "[contenteditable]:not([contenteditable='false'])",
  "[role='textbox']", "[role='combobox']", "[role='listbox']", "[role='menu']",
  "[role='dialog']", "[role='tablist']", "[role='toolbar']", "[role='radiogroup']",
  "[role='tree']", "[role='grid']", "[role='slider']", "[role='spinbutton']", "[data-dbml-panel]", "[data-canvas-note]",
].join(",");

function sameViewport(first: DiagramViewport, second: DiagramViewport) {
  return first.zoom === second.zoom && first.pan.x === second.pan.x && first.pan.y === second.pan.y;
}

function measuredSize(element: HTMLElement): Size {
  return { width: element.clientWidth, height: element.clientHeight };
}

export default function DiagramCanvas({
  document, selection, onSelectionChange, onMove, onResize, onViewportChange, onConnect, onActivate,
  onToggleLock, onToggleCollapse, onDuplicateEntity, onRemoveEntity, onFocusSearch, onToggleConnector,
  gridHost, cornerControls, editorTools, presenting = false, shortcutsEnabled = true, options, ref,
}: DiagramCanvasProps) {
  const { t } = useTranslation("canvas");
  const theme = useTheme();
  const moveHintId = useId();
  const frame = useRef<HTMLElement>(null);
  const [size, setSize] = useState<Size & { bottomInset: number; gridX: number; gridY: number }>({
    width: 0, height: 0, bottomInset: 0, gridX: 0, gridY: 0,
  });
  const [dockNode, setDockNode] = useState<HTMLDivElement | null>(null);
  const tool = presenting ? "pan" : options?.tool ?? "select";
  const [linkTool, setLinkTool] = useState(tool);
  const [linkSource, setLinkSource] = useState<CanvasField | null>(null);
  const [spacePan, setSpacePan] = useState(false);
  const activeSpacePan = shortcutsEnabled && spacePan;
  const [announcement, setAnnouncement] = useState({ revision: 0, text: "" });
  const [focusRequest, setFocusRequest] = useState<{ entity: CanvasEntity; field?: CanvasField }>();
  const [focusedEntity, setFocusedEntity] = useState<string>();
  if (linkTool !== tool) {
    setLinkTool(tool);
    setLinkSource(null);
  }

  const scene = useMemo(() => sceneFor(document.content, options?.tableWidth), [document.content, options?.tableWidth]);
  const connector = options?.connector ?? "orthogonal";
  const relationships = document.content.relationships;
  const baseWires = useMemo(() => relationshipWires(relationships, scene, connector), [relationships, scene, connector]);
  const showLabels = options?.showRelationshipLabels !== false;
  const framingBounds = useMemo(() => {
    const bounds: Bounds[] = [...scene.nodes];
    for (const { segments } of baseWires) {
      for (const segment of segments) bounds.push(segment.bounds);
      if (showLabels && segments[0].label.text) bounds.push(relationshipLabelBounds(segments[0].label));
    }
    return bounds;
  }, [scene.nodes, baseWires, showLabels]);
  const selectedKeys = useMemo(() => new Set(selection.map(nodeKey)), [selection]);
  const selectedTables = useMemo(() => new Set(selection.filter(({ kind }) => kind === "table").map(({ id }) => id)), [selection]);
  const highlightWires = selectedTables.size > 0 || selection.some(({ kind }) => kind === "relationship");
  const fitRequest = document.viewport.fitOnOpen ? document.viewport : undefined;
  const [opening, setOpening] = useState<{ request: DiagramViewport; bounds: readonly Bounds[] }>();
  if (opening?.request !== fitRequest) {
    if (fitRequest && framingBounds.length) setOpening({ request: fitRequest, bounds: framingBounds });
    else if (opening) setOpening(undefined);
  }
  const fieldTargets = useMemo(() => {
    const fields = new Map<string, CanvasField>();
    for (const table of scene.tables.values()) {
      for (const field of table.visibleFields) {
        const reference = { tableId: table.id, fieldId: field.id };
        fields.set(fieldKey(reference), reference);
      }
    }
    return fields;
  }, [scene.tables]);
  const foreignKeys = useMemo(() => {
    const tables = new Map(document.content.tables.map((table) => [table.id, table]));
    const keys = new Map<string, string[]>();
    for (const relationship of document.content.relationships) {
      const table = tables.get(relationship.endTableId);
      for (const pair of relationship.fields) {
        const key = fieldKey({ tableId: relationship.startTableId, fieldId: pair.startFieldId });
        const references = keys.get(key) ?? [];
        const target = table?.fields.find(({ id }) => id === pair.endFieldId);
        if (table && target) references.push(`${table.name}.${target.name}`);
        keys.set(key, references);
      }
    }
    return keys;
  }, [document.content.relationships, document.content.tables]);

  const start = linkSource && fieldTargets.get(fieldKey(linkSource));
  const snap = options?.snap ?? false;
  const viewport = useMemo(() => {
    const saved = { pan: document.viewport.pan, zoom: clampZoom(document.viewport.zoom) };
    return opening ? fitViewport(opening.bounds, size, saved, size.bottomInset) ?? saved : saved;
  }, [document.viewport, opening, size]);

  function announce(text: string) {
    setAnnouncement((previous) => ({ revision: previous.revision + 1, text }));
  }

  function linkFields(source: CanvasField, target: CanvasField) {
    if (onConnect(source, target) === false) return;
    setLinkSource(null);
    announce(t("relationship_created"));
  }

  const gestures = useCanvasGestures({
    frame, content: document.content, viewport, size, scene, tool, snap,
    multiSelect: options?.multiSelect ?? false,
    selection, fields: fieldTargets, onSelect: onSelectionChange,
    onMove: (moves) => { onMove(moves); announce(t("position_changed")); },
    onResize: (change) => { onResize(change); announce(t("size_changed")); },
    onViewportChange: (next) => {
      if (fitRequest || !sameViewport(viewport, next)) onViewportChange(next);
    },
    onConnect: linkFields,
  });

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const root = node.ownerDocument.documentElement;
    const toastDockInset = "--nodia-canvas-dock-inset";
    let publishedInset = 0;
    const measure = () => {
      const measured = measuredSize(node);
      const dockBounds = dockNode?.getBoundingClientRect();
      const canvasBounds = node.getBoundingClientRect();
      const hostBounds = gridHost?.getBoundingClientRect();
      const gridX = hostBounds ? canvasBounds.left + node.clientLeft - hostBounds.left : 0;
      const gridY = hostBounds ? canvasBounds.top + node.clientTop - hostBounds.top : 0;
      const bottomInset = dockBounds?.height
        ? Math.max(0, Math.min(measured.height - 2, canvasBounds.bottom - dockBounds.top))
        : 0;
      if (dockBounds?.height) {
        // Use the document bottom so the toast clears the dock even after scrolling.
        const nextInset = Math.max(0, Math.ceil(root.scrollHeight - (dockBounds.top + window.scrollY)));
        if (nextInset !== publishedInset) {
          if (nextInset) root.style.setProperty(toastDockInset, `${nextInset}px`);
          else root.style.removeProperty(toastDockInset);
          publishedInset = nextInset;
        }
      }
      setSize((previous) => (
        previous.width === measured.width && previous.height === measured.height && previous.bottomInset === bottomInset
          && previous.gridX === gridX && previous.gridY === gridY
          ? previous
          : { ...measured, bottomInset, gridX, gridY }
      ));
    };
    const clearToastInset = () => { if (publishedInset) root.style.removeProperty(toastDockInset); };
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      const initial = requestAnimationFrame(measure);
      return () => {
        cancelAnimationFrame(initial);
        window.removeEventListener("resize", measure);
        clearToastInset();
      };
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (dockNode) observer.observe(dockNode);
    if (gridHost) observer.observe(gridHost);
    return () => {
      observer.disconnect();
      clearToastInset();
    };
  }, [dockNode, gridHost]);

  const live = gestures.viewport;
  const clip = worldBounds(size, live);
  // A translation keeps SVG stroke widths intact. Keep its viewBox stable during pan.
  const translatingWires = live !== viewport && live.zoom === viewport.zoom;
  const wireClip = translatingWires ? worldBounds(size, viewport) : clip;
  const wireTransform = translatingWires
    ? `translate(${(viewport.pan.x - live.pan.x) * live.zoom}px, ${(viewport.pan.y - live.pan.y) * live.zoom}px)`
    : undefined;
  const overscan = worldBounds(size, live, 120);
  const origin = { x: size.width / 2 - live.pan.x * live.zoom, y: size.height / 2 - live.pan.y * live.zoom };
  const positions = gestures.preview?.positions;
  const transform = `translate(${origin.x}px, ${origin.y}px) scale(${live.zoom})`;
  const scaledGrid = gridSize * live.zoom;
  // Keep the dots readable when fitting long diagrams, and keep every level on the same grid origin.
  const grid = scaledGrid * 2 ** Math.max(0, Math.ceil(Math.log2(12 / scaledGrid)));
  const gridStyle = options?.showGrid === false ? undefined : {
    backgroundSize: `${grid}px ${grid}px`,
    backgroundPosition: `${size.gridX + origin.x - grid / 2}px ${size.gridY + origin.y - grid / 2}px`,
  };
  const requestedKey = focusRequest && nodeKey(focusRequest.entity);
  const measured = size.width > 0 && size.height > 0;
  const visibleNodes = measured ? scene.nodes.filter((node) => {
    const key = nodeKey(node);
    return key === focusedEntity || key === requestedKey || selectedKeys.has(key) || intersects(positions?.get(key) ?? node, overscan);
  }) : [];
  const wires = useMemo(() => positions ? relationshipWires(relationships, scene, connector, positions) : baseWires,
    [relationships, scene, connector, positions, baseWires]);
  const movable = useMemo(() => selectedKeys.size
    ? scene.nodes.filter((node) => !node.locked && selectedKeys.has(nodeKey(node)))
    : [], [scene.nodes, selectedKeys]);

  function selectEntity(entity: CanvasEntity, event: SelectionModifiers) {
    const key = nodeKey(entity);
    if (options?.multiSelect || event.shiftKey || event.ctrlKey || event.metaKey) {
      onSelectionChange(selectedKeys.has(key)
        ? selection.filter((previous) => nodeKey(previous) !== key)
        : [...selection, { kind: entity.kind, id: entity.id }]);
      return;
    }
    onSelectionChange([{ kind: entity.kind, id: entity.id }]);
  }

  function openEntity({ kind, id }: CanvasEntity) {
    onSelectionChange([{ kind, id }]);
    onActivate?.({ kind, id });
  }

  function linkClick(event: MouseEvent<HTMLButtonElement>, field: CanvasField) {
    if (gestures.linkClickWasDragged(event.detail > 0)) return;
    if (start && fieldKey(start) !== fieldKey(field)) linkFields(start, field);
    else setLinkSource(start ? null : field);
  }

  function stepSize(accelerated: boolean) {
    return (snap ? gridSize : 12) * (accelerated ? 4 : 1);
  }

  function nudge(node: CanvasNode, direction: Point, accelerated = false) {
    if (node.locked || !shortcutsEnabled) return;
    const nodes = selectedKeys.has(nodeKey(node)) ? movable : [node];
    const step = stepSize(accelerated);
    const moves = moveNodes(nodes, node, { x: direction.x * step, y: direction.y * step }, snap);
    if (!moves.length) return;
    onMove(moves);
    if (!selectedKeys.has(nodeKey(node))) onSelectionChange([{ kind: node.kind, id: node.id }]);
    announce(t("position_changed"));
  }

  function nudgeResize(node: CanvasNode, direction: Point, accelerated: boolean) {
    if (node.locked || !shortcutsEnabled) return;
    const step = stepSize(accelerated);
    const next = resizeNode(node, { x: direction.x * step, y: direction.y * step }, snap);
    if (next.width === node.width && next.height === node.height) return;
    onResize({ entity: { kind: node.kind, id: node.id }, ...next });
    announce(t("size_changed"));
  }

  function selectNode(entity: CanvasEntity, event: MouseEvent<Element>) {
    if (!gestures.moveClickWasDragged(event.detail > 0)) selectEntity(entity, event);
  }

  // Camera updates keep the mounted nodes and wires. Their handlers still read the
  // latest committed selection, gesture state, and callbacks from the workbench.
  const latestActions = { selectNode, selectEntity, openEntity, moveDown: gestures.moveDown, resizeDown: gestures.resizeDown,
    connectDown: gestures.connectDown, linkClick, nudge, nudgeResize, onToggleLock, onToggleCollapse,
    onDuplicateEntity, onRemoveEntity };
  const actions = useRef(latestActions);
  useLayoutEffect(() => { actions.current = latestActions; });
  const [sceneActions] = useState(() => ({
    selectNode: (...args: Parameters<typeof selectNode>) => actions.current.selectNode(...args),
    selectEntity: (...args: Parameters<typeof selectEntity>) => actions.current.selectEntity(...args),
    openEntity: (...args: Parameters<typeof openEntity>) => actions.current.openEntity(...args),
    moveDown: (...args: Parameters<typeof gestures.moveDown>) => actions.current.moveDown(...args),
    resizeDown: (...args: Parameters<typeof gestures.resizeDown>) => actions.current.resizeDown(...args),
    connectDown: (...args: Parameters<typeof gestures.connectDown>) => actions.current.connectDown(...args),
    linkClick: (...args: Parameters<typeof linkClick>) => actions.current.linkClick(...args),
    nudge: (...args: Parameters<typeof nudge>) => actions.current.nudge(...args),
    nudgeResize: (...args: Parameters<typeof nudgeResize>) => actions.current.nudgeResize(...args),
    toggleLock: (entity: CanvasEntity) => actions.current.onToggleLock?.(entity),
    toggleCollapse: (entity: CanvasEntity) => actions.current.onToggleCollapse?.(entity),
    duplicate: (entity: CanvasEntity) => actions.current.onDuplicateEntity?.(entity),
    remove: (entity: CanvasEntity) => actions.current.onRemoveEntity?.(entity),
  }));

  function pan(direction: Point, accelerated = false) {
    const current = gestures.currentViewport();
    const amount = (accelerated ? 128 : 48) / current.zoom;
    gestures.commitViewport({ ...current, pan: { ...current.pan, x: current.pan.x + direction.x * amount, y: current.pan.y + direction.y * amount } });
  }

  function zoom(step: number) {
    if (!Number.isFinite(step) || step === 0) return;
    const current = gestures.currentViewport();
    gestures.commitViewport(zoomAt(current, size, current.zoom * (1.2 ** step), { x: size.width / 2, y: size.height / 2 }));
  }

  function fit() {
    const fitted = fitViewport(framingBounds, size, gestures.currentViewport(), size.bottomInset);
    if (fitted) gestures.commitViewport(fitted);
  }

  function reset() {
    const current = gestures.currentViewport();
    gestures.commitViewport({ pan: current.pan, zoom: 1 });
  }

  function center(bounds: Bounds) {
    const current = gestures.currentViewport();
    gestures.commitViewport({
      ...current,
      pan: {
        ...current.pan,
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2 + size.bottomInset / (2 * current.zoom),
      },
    });
  }

  useImperativeHandle(ref, () => ({
    getViewport: gestures.currentViewport,
    fit,
    reset,
    zoom,
    focus(target) {
      const field = "tableId" in target ? target : undefined;
      const entity: CanvasEntity = "tableId" in target ? { kind: "table", id: target.tableId } : target;
      const node = scene.byKey.get(nodeKey(entity));
      if (node) {
        const y = node.kind === "table" && field ? fieldCenter(node, field.fieldId) : null;
        if (y !== null) {
          center({ x: node.x, y: y - fieldHeight / 2, width: node.width, height: fieldHeight });
        } else center(node);
      } else if (entity.kind === "relationship") {
        const wire = wires.find(({ relationship }) => relationship.id === entity.id)?.segments[0];
        if (wire) center(wire.bounds);
      }
      onSelectionChange([entity]);
      setFocusRequest({ entity, field });
    },
  }));

  useLayoutEffect(() => {
    if (!focusRequest || !frame.current) return;
    const key = nodeKey(focusRequest.entity);
    const requestedField = focusRequest.field ? fieldKey(focusRequest.field) : null;
    const target = requestedField
      ? [...frame.current.querySelectorAll<HTMLElement>("[data-diagram-field]")].find(
        (element) => element.dataset.diagramField === requestedField,
      )
      : undefined;
    const entity = [...frame.current.querySelectorAll<HTMLElement | SVGElement>("[data-diagram-entity]")].find(
      (element) => element.dataset.diagramEntity === key,
    );
    (target ?? entity ?? frame.current).focus({ preventScroll: true });
  }, [focusRequest]);

  function revealKeyboardFocus(event: FocusEvent<HTMLElement>) {
    const node = frame.current;
    const target = event.target;
    if (!node?.contains(target)) return;
    const article = target.closest("article[data-kind]");
    const entity = article?.querySelector("[data-diagram-entity]") ?? target.closest("[data-diagram-entity]");
    if (focusRequest) setFocusRequest(undefined);
    setFocusedEntity(entity?.getAttribute("data-diagram-entity") ?? undefined);
    if (!article || !target.matches(":focus-visible")) return;
    const frameRect = node.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const margin = 8;
    const bottom = frameRect.bottom - size.bottomInset;
    const projectedX = targetRect.left < frameRect.left + margin ? targetRect.left - frameRect.left - margin
      : Math.max(0, targetRect.right - frameRect.right + margin);
    const projectedY = targetRect.top < frameRect.top + margin ? targetRect.top - frameRect.top - margin
      : Math.max(0, targetRect.bottom - bottom + margin);
    const dx = targetRect.width <= frameRect.width - 2 * margin ? projectedX : 0;
    const dy = targetRect.height <= frameRect.height - size.bottomInset - 2 * margin ? projectedY : 0;
    if (!dx && !dy) return;
    const current = gestures.currentViewport();
    gestures.commitViewport({
      ...current,
      pan: { ...current.pan, x: current.pan.x + dx / current.zoom, y: current.pan.y + dy / current.zoom },
    });
  }

  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (!shortcutsEnabled || !(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    if (event.key === "Escape") {
      const stopped = gestures.escapeGesture();
      if (start) setLinkSource(null);
      if (spacePan) setSpacePan(false);
      if (stopped || start || spacePan) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing) return;
    if (event.key === "+" || event.key === "=" || event.key === "-") {
      event.preventDefault();
      zoom(event.key === "-" ? -1 : 1);
    } else if (event.key === "0" || (event.shiftKey && (event.code === "Digit1" || event.key === "!"))) {
      event.preventDefault();
      fit();
    } else if (event.key === "Enter") {
      event.preventDefault();
      reset();
    }
  }

  const navigateOnKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (!shortcutsEnabled || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = directions.find(({ shortcut }) => shortcut === event.key);
    if (!direction && event.key !== " ") return;
    const node = frame.current;
    const target = event.target;
    if (!node || !(target instanceof Element) || target.closest(keyboardWidgets) || node.closest("[aria-hidden='true'],[inert]")) return;
    const { body, documentElement } = node.ownerDocument;
    const editor = node.closest("[data-diagram-workbench]") ?? node;
    if (target !== body && target !== documentElement && !editor.contains(target)) return;
    if (direction) {
      event.preventDefault();
      pan(direction, event.shiftKey);
    } else if (!target.closest("button,a,[role='button'],summary")) {
      event.preventDefault();
      setSpacePan(true);
    }
  });

  useEffect(() => {
    const keyDown = (event: globalThis.KeyboardEvent) => navigateOnKey(event);
    const releaseSpace = () => setSpacePan(false);
    const keyUp = (event: globalThis.KeyboardEvent) => { if (event.key === " ") releaseSpace(); };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp, true);
    window.addEventListener("blur", releaseSpace);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp, true);
      window.removeEventListener("blur", releaseSpace);
    };
  }, []);

  const showNavigation = presenting || (options?.showControls ?? true);
  const linkDraft = gestures.preview?.link;
  const linkStart = linkDraft?.start ?? start;
  const linkAnchor = linkDraft ? scene.tables.get(linkDraft.start.tableId) : undefined;
  const linkY = linkDraft && linkAnchor ? fieldCenter(linkAnchor, linkDraft.start.fieldId) : null;
  const linkFromLeft = linkDraft && linkAnchor && (linkDraft.side === -1 ||
    (linkDraft.side === undefined && linkDraft.end.x < linkAnchor.x + linkAnchor.width / 2));
  // At diagram scale, keep node and wire geometry while the fields are too small to read.
  const overview = fieldHeight * live.zoom < minimumDetailedFieldHeight && tool !== "link" && !linkStart;

  function nodeView(node: CanvasNode) {
    const key = nodeKey(node);
    const selected = selectedKeys.has(key);
    return (
      <MemoCanvasNodes
        key={key} node={node} bounds={positions?.get(key) ?? node} selected={selected} tool={tool} presenting={presenting}
        overview={node.kind === "table" && overview && key !== focusedEntity && key !== requestedKey
          && !(selected && selectedKeys.size === 1)}
        linkedField={node.kind === "table" && linkStart?.tableId === node.id ? linkStart : null}
        showLinkTargets={linkDraft ? linkDraft.targetTable === key : Boolean(start)}
        linkDragging={Boolean(linkDraft)} foreignKeys={foreignKeys} options={options}
        moveHintId={moveHintId}
        onSelect={sceneActions.selectNode}
        onOpen={!presenting && onActivate ? sceneActions.openEntity : undefined}
        onToggleLock={onToggleLock && sceneActions.toggleLock} onToggleCollapse={onToggleCollapse && sceneActions.toggleCollapse}
        onDuplicate={onDuplicateEntity && sceneActions.duplicate} onRemove={onRemoveEntity && sceneActions.remove}
        onBeginMove={sceneActions.moveDown} onBeginResize={sceneActions.resizeDown} onBeginLink={sceneActions.connectDown}
        onLinkClick={sceneActions.linkClick} onMove={sceneActions.nudge} onResize={sceneActions.nudgeResize}
      />
    );
  }

  return (
    <CanvasViewport
      ref={frame} aria-label={t("canvas_label")} tabIndex={0} data-grid-extended={Boolean(gridHost)}
      aria-keyshortcuts={shortcutsEnabled ? "ArrowLeft ArrowUp ArrowDown ArrowRight Space" : undefined}
      onFocusCapture={revealKeyboardFocus}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setSpacePan(false);
        setFocusedEntity(undefined);
      }}
      onPointerDownCapture={(event) => {
        const target = event.target;
        if (!(target instanceof Element) || !event.currentTarget.contains(target)
          || target.closest("[data-canvas-dock],[data-canvas-corner]")) return;
        gestures.clearMoveClick();
        if (event.button !== 1 && (!activeSpacePan || event.button !== 0)) return;
        event.preventDefault();
        event.stopPropagation();
        gestures.startPan(event);
      }}
      onKeyDown={keyDown} onPointerMove={gestures.pointerMove} onPointerUp={gestures.pointerUp}
      onPointerCancel={gestures.cancelPointer} onLostPointerCapture={gestures.cancelPointer}
    >
      {gridHost && gridStyle && createPortal(<WorkspaceGridDots style={gridStyle} />, gridHost)}
      {cornerControls && <CanvasCorner data-canvas-corner="">{cornerControls}</CanvasCorner>}
      <Background
        data-pan={tool === "pan" || activeSpacePan} data-link={tool === "link" && !activeSpacePan}
        onPointerDown={gestures.backgroundDown}
        style={!gridHost && gridStyle ? { ...gridStyle, backgroundImage: dotPattern } : undefined}
      />
      <WireLayer viewBox={`${wireClip.x} ${wireClip.y} ${wireClip.width || 1} ${wireClip.height || 1}`}
        style={wireTransform ? { transform: wireTransform } : undefined} role="group" aria-label={t("relationships")}>
        {visibleNodes.filter(({ kind }) => kind === "area").map((node) => {
          const bounds = positions?.get(nodeKey(node)) ?? node;
          return <rect key={nodeKey(node)} x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} rx="6"
            fill={safeCanvasColor(node.color) ?? theme.palette.primary.main} fillOpacity={0.08} aria-hidden />;
        })}
        {measured && wires.map(({ relationship, segments }) => {
          const key = nodeKey({ kind: "relationship", id: relationship.id });
          const selected = selectedKeys.has(key);
          const label = segments[0].label;
          const labelVisible = showLabels && label.text && intersects(relationshipLabelBounds(label), overscan);
          const visibleSegments = selected || key === focusedEntity || key === requestedKey ? segments : segments.filter((segment, index) =>
            intersects(segment.bounds, overscan) || (index === 0 && labelVisible),
          );
          if (!visibleSegments.length) return null;
          const activeSegments = visibleSegments.length === segments.length ? segments : visibleSegments;
          const related = selectedTables.has(relationship.startTableId) || selectedTables.has(relationship.endTableId);
          const state = selected ? "selected" : related ? "related" : highlightWires ? "muted" : "normal";
          return (
            <MemoCanvasRelationship key={key} relationship={relationship} segments={activeSegments} label={label}
              state={state} options={options} onSelect={sceneActions.selectEntity} onOpen={sceneActions.openEntity} />
          );
        })}
        {linkDraft && linkAnchor && linkY !== null && (
          <path
            d={`M ${linkAnchor.x + (linkFromLeft ? 0 : linkAnchor.width)} ${linkY} L ${linkDraft.end.x} ${linkDraft.end.y}`}
            fill="none" stroke={theme.palette.primary.main} strokeDasharray="5 4" strokeWidth="2" vectorEffect="non-scaling-stroke" aria-hidden
          />
        )}
      </WireLayer>
      <World style={{ transform, transformOrigin: "0 0" }}>
        {visibleNodes.map(nodeView)}
      </World>
      {gestures.preview?.rectangle && (
        <RectangleOverlay aria-hidden style={{
          left: gestures.preview.rectangle.x,
          top: gestures.preview.rectangle.y,
          width: gestures.preview.rectangle.width,
          height: gestures.preview.rectangle.height,
        }} />
      )}
      {(tool === "link" || linkStart) && scene.tables.size > 0 && (
        <CanvasNotice role="status" data-with-corner={Boolean(cornerControls)}>
          {t(fieldTargets.size ? (linkStart ? "link_destination" : "link_source") : "link_no_columns")}
        </CanvasNotice>
      )}
      {!scene.nodes.length && (
        <CanvasNotice data-empty="true">
          {t(Object.entries(document.content).some(([kind, entries]) =>
            (kind === "tables" || kind === "notes" || kind === "areas" || kind === "views") && entries.length,
          ) ? "empty_hidden" : "empty")}
        </CanvasNotice>
      )}
      {options?.showDebugCoordinates && <CanvasDiagnostics frame={frame} viewport={live} clip={clip} linking={tool === "link"} />}
      {(showNavigation || editorTools) && (
        <CanvasDock ref={setDockNode} editorTools={editorTools} showNavigation={showNavigation}
          compact={measured && size.width < 480} shortcutsEnabled={shortcutsEnabled} zoom={live.zoom} connector={connector}
          onPan={pan}
          onMoveSelection={tool === "select" && movable.length ? (direction) => nudge(movable[0], direction) : undefined}
          onZoom={zoom} onFit={presenting || !editorTools ? fit : undefined} onReset={reset}
          onSearch={presenting ? undefined : onFocusSearch}
          onToggleConnector={presenting ? undefined : onToggleConnector}
        />
      )}
      <span id={moveHintId} hidden>{t("move_keys")}</span>
      <VisuallyHidden role="status" aria-live="polite">
        <span key={announcement.revision}>{announcement.text}</span>
      </VisuallyHidden>
    </CanvasViewport>
  );
}
