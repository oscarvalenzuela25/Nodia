import {
  fieldHeight, fieldKey, headerHeight, relationshipSegments, safeCanvasColor, sceneFor,
} from "../../editor/components/DiagramCanvas/geometry";
import type { Bounds, CanvasNode, RelationshipSegment } from "../../editor/components/DiagramCanvas/geometry";
import type { DiagramDocument, DiagramRelationship } from "../../library/domain/document";
import { exportBounds, visualPixelSize } from "./size";
import { estimatedTextWidth, svgElement, svgNamespace, svgText, visualColors, wrapText } from "./svg";
import type { VisualColors } from "./svg";
import type { VisualOptions } from "./types";

const gap = 12;
const labelWidth = 160;

type Wire = { relationship: DiagramRelationship; segments: RelationshipSegment[] };
type TableNode = Extract<CanvasNode, { kind: "table" }>;
type Paint = { colors: VisualColors; options: VisualOptions };

function textEdge(box: Bounds, right: boolean, padding = gap) {
  return { x: right ? box.x + box.width - padding : box.x + padding, anchor: right ? "end" as const : "start" as const };
}

function drawTitle(node: CanvasNode, group: SVGElement, { colors, options }: Paint, margin = 0) {
  const title = node.kind === "note" ? node.record.title || options.labels?.untitledNote || "Untitled note" : node.record.name;
  svgElement(group, "title", {}, title);
  svgText(group, title, {
    ...textEdge(node, options.direction === "rtl"),
    y: node.y + headerHeight / 2,
    width: node.width - 2 * gap - margin,
    fill: colors.text,
    bold: true,
  });
}

function drawArea(root: SVGElement, node: CanvasNode, paint: Paint) {
  const group = svgElement(root, "g", { "data-entity": node.kind });
  const color = safeCanvasColor(node.color) ?? paint.colors.primary;
  svgElement(group, "rect", {
    x: node.x, y: node.y, width: node.width, height: node.height, rx: 6,
    fill: color, "fill-opacity": 0.09, stroke: color, "stroke-dasharray": "5 3",
  });
  drawTitle(node, group, paint);
}

function drawTableRows(group: SVGElement, node: TableNode, keys: ReadonlySet<string>, { colors, options }: Paint) {
  if (node.record.collapsed === true) return;
  const rtl = options.direction === "rtl";
  const showType = options.showDataTypes !== false;
  if (!node.record.fields.length) {
    svgText(group, options.labels?.noColumns ?? "No columns", {
      ...textEdge(node, rtl), y: node.y + headerHeight + fieldHeight / 2, width: node.width - 2 * gap,
      fill: colors.muted, size: 12,
    });
  }
  for (const [index, field] of node.record.fields.entries()) {
    const row = svgElement(group, "g");
    const top = node.y + headerHeight + index * fieldHeight;
    svgElement(row, "path", {
      d: `M ${node.x} ${top} H ${node.x + node.width}`,
      stroke: colors.divider, fill: "none",
    });
    const foreign = keys.has(fieldKey({ tableId: node.id, fieldId: field.id }));
    const marker = field.primary ? "PK" : foreign ? "FK" : "";
    const marked = marker ? 23 : 0;
    const type = field.size === undefined || field.size === "" ? field.type : `${field.type}(${field.size})`;
    const typeWidth = showType ? Math.ceil(Math.min(node.width * 0.45, estimatedTextWidth(type, 12))) : 0;
    const comment = options.showComments && field.comment;
    const commentWidth = comment ? 17 : 0;
    const y = top + fieldHeight / 2;
    svgElement(row, "title", {}, showType ? `${field.name} · ${type}` : field.name);
    if (marker) svgText(row, marker, {
      ...textEdge(node, rtl), y, width: marked, fill: colors.primary, bold: true, size: 10,
    });
    svgText(row, field.name, {
      ...textEdge(node, rtl, gap + marked), y,
      width: node.width - (2 * gap + marked + typeWidth + commentWidth + 4), fill: colors.text, size: 13,
    });
    if (showType) svgText(row, type, {
      ...textEdge(node, !rtl, gap + commentWidth), y, width: typeWidth, fill: colors.muted, size: 12,
    });
    if (comment) {
      svgElement(row, "desc", {}, comment);
      svgText(row, "ⓘ", { ...textEdge(node, !rtl), y, width: commentWidth, fill: colors.muted, size: 11 });
    }
  }
}

function drawNode(root: SVGElement, node: CanvasNode, foreignKeys: ReadonlySet<string>, paint: Paint) {
  const { colors, options } = paint;
  const group = svgElement(root, "g", { "data-entity": node.kind });
  const color = safeCanvasColor(node.color) ?? colors.primary;
  const { x, y, width, height } = node;
  const tinted = Math.min(height, headerHeight);
  svgElement(group, "rect", { x, y, width, height, rx: 6, fill: colors.paper, stroke: colors.divider });
  svgElement(group, "rect", { x, y, width, height: tinted, rx: 6, fill: color, "fill-opacity": 0.12 });
  if (node.kind === "table") svgElement(group, "path", { d: `M ${x + 6} ${y + 1} H ${x + width - 6}`, stroke: color, "stroke-width": 2 });
  const comment = (node.kind === "table" || node.kind === "view") && options.showComments && typeof node.record.comment === "string"
    ? node.record.comment
    : "";
  drawTitle(node, group, paint, comment ? 20 : 0);
  if (comment) {
    svgElement(group, "desc", {}, comment);
    svgText(group, "ⓘ", {
      ...textEdge(node, options.direction !== "rtl"), y: y + headerHeight / 2, width: 20, fill: colors.muted,
    });
  }

  if (node.kind === "table") drawTableRows(group, node, foreignKeys, paint);
  if (node.kind === "note") {
    const fontSize = 13;
    const lineHeight = 17;
    const available = height - headerHeight - 2 * gap;
    const lines = wrapText(node.record.content, width - 2 * gap, fontSize, Math.floor(available / lineHeight));
    for (const [index, line] of lines.entries()) svgText(group, line, {
      ...textEdge(node, options.direction === "rtl"),
      y: y + headerHeight + gap + index * lineHeight,
      width: width - 2 * gap, fill: colors.text, size: fontSize,
    });
    if (node.record.content) svgElement(group, "desc", {}, node.record.content);
  }
  if (node.kind === "view") {
    const { columns, joins } = node.record;
    const summary = options.labels?.viewSummary?.(columns.length, joins.length) ?? `${columns.length} columns · ${joins.length} joins`;
    svgText(group, summary, {
      ...textEdge(node, options.direction === "rtl"), y: y + headerHeight + 21, width: width - 2 * gap,
      fill: colors.muted, size: 12,
    });
  }
}

function cardinality(point: RelationshipSegment["from"], many: boolean) {
  const { x, y, side } = point;
  return many
    ? `M ${x} ${y - 5} L ${x + side * 10} ${y} L ${x} ${y + 5}`
    : `M ${x + side * 5} ${y - 4} V ${y + 4}`;
}

function drawWire(root: SVGElement, { relationship, segments }: Wire, { colors, options }: Paint) {
  const group = svgElement(root, "g", { "data-entity": "relationship" });
  const color = safeCanvasColor(relationship.color) ?? colors.muted;
  if (relationship.name) svgElement(group, "title", {}, relationship.name);
  svgElement(group, "path", { d: segments.map(({ path }) => path).join(" "), fill: "none", stroke: color, "stroke-width": 1.5 });
  if (options.showCardinality !== false) {
    const many = relationship.cardinality === "many_to_many";
    const sourceMany = many || relationship.cardinality === "many_to_one";
    const targetMany = many || relationship.cardinality === "one_to_many";
    svgElement(group, "path", {
      d: segments.map(({ from, to }) => `${cardinality(from, sourceMany)} ${cardinality(to, targetMany)}`).join(" "),
      fill: "none", stroke: color, "stroke-width": 1.5,
    });
  }
  if (options.showRelationshipLabels !== false && relationship.name) {
    const { x, y } = segments[0].label;
    svgText(group, relationship.name, {
      x, y: y - 8, anchor: "middle", width: labelWidth, fill: colors.text, halo: colors.background, size: 12, bold: true,
    });
  }
}

export function createDiagramSvg(document: DiagramDocument, options: VisualOptions, scale: 1 | 2) {
  const colors = visualColors(options);
  const width = options.tableWidth;
  const scene = sceneFor(document.content, width && Number.isFinite(width) && width > 0 ? width : undefined);
  const paths: Wire[] = [];
  const boxes: Bounds[] = [...scene.nodes];
  const foreignKeys = new Set<string>();
  for (const relationship of document.content.relationships) {
    for (const pair of relationship.fields) {
      foreignKeys.add(fieldKey({ tableId: relationship.startTableId, fieldId: pair.startFieldId }));
    }
    if (relationship.hidden === true) continue;
    const segments = relationshipSegments(relationship, scene.tables, options.connector ?? "curved");
    if (!segments.length) continue;
    paths.push({ relationship, segments });
    for (const { bounds } of segments) boxes.push(bounds);
    if (options.showRelationshipLabels !== false && relationship.name) {
      const label = segments[0].label;
      boxes.push({ x: label.x - labelWidth / 2, y: label.y - 14, width: labelWidth, height: 16 });
    }
  }
  const bounds = exportBounds(boxes);
  const size = visualPixelSize(bounds, scale);
  const root = globalThis.document.createElementNS(svgNamespace, "svg");
  root.setAttribute("width", String(size.width));
  root.setAttribute("height", String(size.height));
  root.setAttribute("viewBox", `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);
  root.setAttribute("font-family", "system-ui, sans-serif");
  root.setAttribute("role", "img");
  svgElement(root, "title", {}, document.name);
  svgElement(root, "rect", { ...bounds, fill: colors.background });
  const paint = { colors, options };
  for (const node of scene.nodes) if (node.kind === "area") drawArea(root, node, paint);
  for (const wire of paths) drawWire(root, wire, paint);
  for (const node of scene.nodes) if (node.kind !== "area") drawNode(root, node, foreignKeys, paint);
  const xml = new XMLSerializer().serializeToString(root);
  return { xml, size, bounds, background: colors.background };
}
