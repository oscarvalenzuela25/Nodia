import Add from "@mui/icons-material/Add";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import FitScreenOutlined from "@mui/icons-material/FitScreenOutlined";
import Remove from "@mui/icons-material/Remove";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramViewport } from "../../../library/domain/document";
import { CanvasDiagnostics } from "./CanvasDiagnostics";
import { CanvasNodes } from "./CanvasNodes";
import {
  clampZoom, directions, fieldCenter, fieldHeight, fieldKey, fitViewport, gridSize, intersects, moveNodes, nodeKey,
  relationshipSegments, resizeNode, safeCanvasColor, sceneFor, worldBounds, zoomAt,
} from "./geometry";
import type { Bounds, CanvasNode, Point, RelationshipSegment, Size } from "./geometry";
import {
  Background, CanvasActions, CanvasButtonGroup, CanvasNotice, CanvasViewport, RectangleOverlay, VisuallyHidden,
  WireLabel, WireLayer, World,
} from "./styles";
import type { CanvasEntity, CanvasField, DiagramCanvasProps } from "./types";
import { useCanvasGestures } from "./useCanvasGestures";

const directionIcons = [ArrowBack, ArrowUpward, ArrowDownward, ArrowForward] as const;

function cardinalityTick(point: RelationshipSegment["from"], many: boolean) {
  const { x, y, side } = point;
  return many
    ? `M ${x} ${y - 5} L ${x + side * 10} ${y} L ${x} ${y + 5}`
    : `M ${x + side * 5} ${y - 4} V ${y + 4}`;
}

function sameViewport(first: DiagramViewport, second: DiagramViewport) {
  return first.zoom === second.zoom && first.pan.x === second.pan.x && first.pan.y === second.pan.y;
}

function measuredSize(element: HTMLElement): Size {
  return { width: element.clientWidth, height: element.clientHeight };
}

export default function DiagramCanvas({
  document, selection, onSelectionChange, onMove, onResize, onViewportChange, onConnect, onActivate, options, ref,
}: DiagramCanvasProps) {
  const { t } = useTranslation("canvas");
  const theme = useTheme();
  const frame = useRef<HTMLElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const tool = options?.tool ?? "select";
  const [linkTool, setLinkTool] = useState(tool);
  const [linkSource, setLinkSource] = useState<CanvasField | null>(null);
  const [announcement, setAnnouncement] = useState({ revision: 0, text: "" });
  const [focusRequest, setFocusRequest] = useState<{ entity: CanvasEntity; field?: CanvasField }>();
  if (linkTool !== tool) {
    setLinkTool(tool);
    setLinkSource(null);
  }

  const scene = useMemo(() => sceneFor(document.content, options?.tableWidth), [document.content, options?.tableWidth]);
  const selectedKeys = useMemo(() => new Set(selection.map(nodeKey)), [selection]);
  const fieldTargets = useMemo(() => {
    const fields = new Map<string, CanvasField>();
    for (const table of scene.tables.values()) {
      if (table.record.collapsed === true) continue;
      for (const field of table.record.fields) {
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
  const viewport = useMemo(() => ({ ...document.viewport, zoom: clampZoom(document.viewport.zoom) }), [document.viewport]);
  const connector = options?.connector ?? "curved";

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
      if (!sameViewport(viewport, next)) onViewportChange(next);
    },
    onConnect: linkFields,
  });

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => {
      const measured = measuredSize(node);
      setSize((previous) => previous.width === measured.width && previous.height === measured.height ? previous : measured);
    };
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      const initial = requestAnimationFrame(measure);
      return () => {
        cancelAnimationFrame(initial);
        window.removeEventListener("resize", measure);
      };
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const live = gestures.viewport;
  const clip = worldBounds(size, live);
  const overscan = worldBounds(size, live, 120);
  const origin = { x: size.width / 2 - live.pan.x * live.zoom, y: size.height / 2 - live.pan.y * live.zoom };
  const positions = gestures.preview?.positions;
  const transform = `translate(${origin.x}px, ${origin.y}px) scale(${live.zoom})`;
  const grid = gridSize * live.zoom * (live.zoom < 0.4 ? 4 : 1);
  const focusedKey = focusRequest && nodeKey(focusRequest.entity);
  const measured = size.width > 0 && size.height > 0;
  const visibleNodes = measured ? scene.nodes.filter((node) => {
    const key = nodeKey(node);
    return key === focusedKey || selectedKeys.has(key) || intersects(positions?.get(key) ?? node, overscan);
  }) : [];
  const wires = useMemo(() => document.content.relationships.flatMap((relationship) => {
    if (relationship.hidden === true) return [];
    return [{ relationship, segments: relationshipSegments(relationship, scene.tables, connector, positions) }];
  }), [document.content.relationships, scene.tables, connector, positions]);
  const movable = scene.nodes.filter((node) => !node.locked && selectedKeys.has(nodeKey(node)));

  function selectEntity(entity: CanvasEntity, event: MouseEvent<Element>) {
    const key = nodeKey(entity);
    if (options?.multiSelect || event.shiftKey || event.ctrlKey || event.metaKey) {
      onSelectionChange(selectedKeys.has(key)
        ? selection.filter((previous) => nodeKey(previous) !== key)
        : [...selection, { kind: entity.kind, id: entity.id }]);
      return;
    }
    onSelectionChange([{ kind: entity.kind, id: entity.id }]);
    onActivate?.({ kind: entity.kind, id: entity.id });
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
    if (node.locked) return;
    const nodes = selectedKeys.has(nodeKey(node)) ? movable : [node];
    const step = stepSize(accelerated);
    const moves = moveNodes(nodes, node, { x: direction.x * step, y: direction.y * step }, snap);
    if (!moves.length) return;
    onMove(moves);
    if (!selectedKeys.has(nodeKey(node))) onSelectionChange([{ kind: node.kind, id: node.id }]);
    announce(t("position_changed"));
  }

  function nudgeResize(node: CanvasNode, direction: Point, accelerated: boolean) {
    if (node.locked) return;
    const step = stepSize(accelerated);
    const next = resizeNode(node, { x: direction.x * step, y: direction.y * step }, snap);
    if (next.width === node.width && next.height === node.height) return;
    onResize({ entity: { kind: node.kind, id: node.id }, ...next });
    announce(t("size_changed"));
  }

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
    const fitted = fitViewport(scene.nodes, size, gestures.currentViewport());
    if (fitted) gestures.commitViewport(fitted);
  }

  function reset() {
    const current = gestures.currentViewport();
    gestures.commitViewport({ pan: { ...current.pan, x: 0, y: 0 }, zoom: 1 });
  }

  function center(bounds: Bounds) {
    const current = gestures.currentViewport();
    gestures.commitViewport({ ...current, pan: { ...current.pan, x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 } });
  }

  useImperativeHandle(ref, () => ({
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
    if (!node || !target.closest("article[data-kind]") || !target.matches(":focus-visible")) return;
    const frameRect = node.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const margin = 8;
    const projectedX = targetRect.left < frameRect.left + margin ? targetRect.left - frameRect.left - margin
      : Math.max(0, targetRect.right - frameRect.right + margin);
    const projectedY = targetRect.top < frameRect.top + margin ? targetRect.top - frameRect.top - margin
      : Math.max(0, targetRect.bottom - frameRect.bottom + margin);
    const dx = targetRect.width <= frameRect.width - 2 * margin ? projectedX : 0;
    const dy = targetRect.height <= frameRect.height - 2 * margin ? projectedY : 0;
    if (!dx && !dy) return;
    const current = gestures.currentViewport();
    gestures.commitViewport({
      ...current,
      pan: { ...current.pan, x: current.pan.x + dx / current.zoom, y: current.pan.y + dy / current.zoom },
    });
  }

  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      const stopped = gestures.escapeGesture();
      if (start) setLinkSource(null);
      if (stopped || start) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing) return;
    const direction = directions.find(({ shortcut }) => shortcut === event.key);
    if (direction) {
      event.preventDefault();
      if (movable.length && tool === "select") nudge(movable[0], direction, event.shiftKey);
      else pan(direction, event.shiftKey);
      return;
    }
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

  const optionsHidden = !(options?.showControls ?? true);
  const showMove = tool === "select" && movable.length > 0;
  const viewportActions = [
    { icon: Remove, label: "zoom_out", run: () => zoom(-1) },
    { icon: Add, label: "zoom_in", run: () => zoom(1) },
    { icon: FitScreenOutlined, label: "fit_view", run: fit },
    { icon: RestartAltOutlined, label: "reset_view", run: reset },
  ] as const;
  const linkDraft = gestures.preview?.link;
  const linkAnchor = linkDraft ? scene.tables.get(linkDraft.start.tableId) : undefined;
  const linkY = linkDraft && linkAnchor ? fieldCenter(linkAnchor, linkDraft.start.fieldId) : null;
  const relationshipName = (id: CanvasEntity["id"], name: string) => name || t("unnamed_relationship", { id });

  function nodeView(node: CanvasNode) {
    const key = nodeKey(node);
    return (
      <CanvasNodes
        key={key} node={node} bounds={positions?.get(key) ?? node} selected={selectedKeys.has(key)} tool={tool}
        linkedField={start} foreignKeys={foreignKeys} options={options} onSelect={selectEntity}
        onBeginMove={gestures.moveDown} onBeginResize={gestures.resizeDown} onBeginLink={gestures.connectDown}
        onLinkClick={linkClick} onMove={nudge} onResize={nudgeResize}
      />
    );
  }

  return (
    <CanvasViewport
      ref={frame} aria-label={t("canvas_label")} tabIndex={0}
      onFocusCapture={revealKeyboardFocus}
      onKeyDown={keyDown} onPointerMove={gestures.pointerMove} onPointerUp={gestures.pointerUp}
      onPointerCancel={gestures.cancelPointer} onLostPointerCapture={gestures.cancelPointer}
    >
      <Background
        data-pan={tool === "pan"} data-link={tool === "link"} onPointerDown={gestures.backgroundDown}
        style={options?.showGrid === false ? undefined : {
          backgroundImage: "radial-gradient(circle at center, var(--diagram-grid-color) 1px, transparent 1.4px)",
          backgroundSize: `${grid}px ${grid}px`, backgroundPosition: `${origin.x - grid / 2}px ${origin.y - grid / 2}px`,
        }}
      />
      <WireLayer viewBox={`${clip.x} ${clip.y} ${clip.width || 1} ${clip.height || 1}`} role="group" aria-label={t("relationships")}>
        {visibleNodes.filter(({ kind }) => kind === "area").map((node) => {
          const bounds = positions?.get(nodeKey(node)) ?? node;
          return <rect key={nodeKey(node)} x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} rx="6"
            fill={safeCanvasColor(node.color) ?? theme.palette.primary.main} fillOpacity={0.08} aria-hidden />;
        })}
        {measured && wires.map(({ relationship, segments }) => {
          const key = nodeKey({ kind: "relationship", id: relationship.id });
          const selected = selectedKeys.has(key);
          const activeSegments = selected ? segments : segments.filter((segment) => intersects(segment.bounds, overscan));
          if (!activeSegments.length) return null;
          const color = selected ? theme.palette.primary.main : safeCanvasColor(relationship.color) ?? theme.palette.text.secondary;
          const name = relationshipName(relationship.id, relationship.name);
          const sourceMany = relationship.cardinality === "many_to_one" || relationship.cardinality === "many_to_many";
          const targetMany = relationship.cardinality === "one_to_many" || relationship.cardinality === "many_to_many";
          const paths = activeSegments.map(({ path }) => path).join(" ");
          const label = activeSegments[0].label;
          const characters = Array.from(relationship.name);
          const labelText = characters.length > 26 ? `${characters.slice(0, 25).join("")}…` : relationship.name;
          const relationshipTarget: CanvasEntity = { kind: "relationship", id: relationship.id };
          return (
            <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round" color={color}>
              <path d={paths} stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth={selected ? 2.5 : 1.5} aria-hidden />
              {options?.showCardinality !== false && (
                <path data-wire-cardinality d={activeSegments.map(({ from, to }) =>
                  `${cardinalityTick(from, sourceMany)} ${cardinalityTick(to, targetMany)}`,
                ).join(" ")} stroke="currentColor" strokeWidth="1.5" aria-hidden />
              )}
              {options?.showRelationshipLabels !== false && labelText && (
                <WireLabel x={label.x} y={label.y - 6} textAnchor="middle" aria-hidden>{labelText}</WireLabel>
              )}
              <path
                d={paths} data-wire-hit data-diagram-entity={key} role="button" tabIndex={0}
                vectorEffect="non-scaling-stroke" aria-pressed={selected} aria-label={t("inspect_relationship", { name })}
                onClick={(event) => selectEntity(relationshipTarget, event)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectionChange([relationshipTarget]);
                    onActivate?.(relationshipTarget);
                  }
                }}
              />
            </g>
          );
        })}
        {linkDraft && linkAnchor && linkY !== null && (
          <path
            d={`M ${linkAnchor.x + linkAnchor.width} ${linkY} L ${linkDraft.end.x} ${linkDraft.end.y}`}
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
      {tool === "link" && scene.tables.size > 0 && (
        <CanvasNotice role="status">{t(fieldTargets.size ? (start ? "link_destination" : "link_source") : "link_no_columns")}</CanvasNotice>
      )}
      {!scene.nodes.length && (
        <CanvasNotice data-empty="true">
          {t(Object.entries(document.content).some(([kind, entries]) =>
            (kind === "tables" || kind === "notes" || kind === "areas" || kind === "views") && entries.length,
          ) ? "empty_hidden" : "empty")}
        </CanvasNotice>
      )}
      {options?.showDebugCoordinates && <CanvasDiagnostics frame={frame} viewport={live} clip={clip} linking={tool === "link"} />}
      {!optionsHidden && (
        <CanvasActions>
          <CanvasButtonGroup role="group" dir="ltr" aria-label={t(showMove ? "move_group" : "pan_group")}>
            {directions.map((direction, position) => {
              const Icon = directionIcons[position];
              return (
                <IconButton
                  key={direction.shortcut}
                  aria-label={t(`${showMove ? "move" : "pan"}_${direction.label}`)}
                  onClick={() => { if (showMove) nudge(movable[0], direction); else pan(direction); }}
                >
                  <Icon fontSize="small" aria-hidden />
                </IconButton>
              );
            })}
          </CanvasButtonGroup>
          <CanvasButtonGroup role="group" aria-label={t("viewport_group")}>
            {viewportActions.map(({ icon: Icon, label, run }) => (
              <Tooltip key={label} title={t(label)}>
                <IconButton type="button" aria-label={t(label)} onClick={run}>
                  <Icon fontSize="small" aria-hidden />
                </IconButton>
              </Tooltip>
            ))}
          </CanvasButtonGroup>
        </CanvasActions>
      )}
      <VisuallyHidden role="status" aria-live="polite">
        <span key={announcement.revision}>{announcement.text}</span>
      </VisuallyHidden>
    </CanvasViewport>
  );
}
