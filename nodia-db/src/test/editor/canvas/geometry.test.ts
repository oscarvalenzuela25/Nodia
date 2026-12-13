import { describe, expect, it } from "vitest";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import type { DiagramField, DiagramRelationship, DiagramTable } from "../../../modules/library/domain/document";
import {
  fieldHeight, fitViewport, headerHeight, intersects, moveNodes, nodeKey, relationshipSegments, resizeNode,
  safeCanvasColor, sceneFor, worldBounds, worldPoint, zoomAt,
} from "../../../modules/editor/components/DiagramCanvas/geometry";

const empty = createEmptyDiagram({ id: "geometry", name: "Geometry", database: "generic" });
const field = (id: string | number): DiagramField => ({
  id, name: `field_${typeof id}`, type: "INTEGER", default: "", check: "", primary: false, unique: false,
  notNull: false, increment: false, comment: "",
});
const table = (id: string | number, x: number, y: number, flags = {}): DiagramTable => ({
  id, x, y, color: "", name: `table_${typeof id}`, comment: "", fields: [field(1), field("1")], indices: [], ...flags,
});

describe("diagram geometry", () => {
  it("retains the point under the cursor when zooming and the persisted model-space center", () => {
    const viewport = { pan: { x: -120, y: 44 }, zoom: 0.85 };
    const size = { width: 700, height: 420 };
    const cursor = { x: 112, y: 189 };
    const target = worldPoint(cursor, size, viewport);
    const zoomed = zoomAt(viewport, size, 1.25, cursor);
    const before = worldPoint({ x: size.width / 2, y: size.height / 2 }, size, viewport);
    const after = worldPoint(cursor, size, zoomed);

    expect(before).toEqual({ x: -120, y: 44 });
    expect(after.x).toBeCloseTo(target.x);
    expect(after.y).toBeCloseTo(target.y);
  });

  it("fits a large scene from its physical bounds at mobile dimensions", () => {
    const nodes = [{ x: -300, y: -45, width: 220, height: 300 }, { x: 1794, y: 4700, width: 220, height: 250 }];
    const size = { width: 320, height: 420 };
    const fitted = fitViewport(nodes, size, empty.viewport)!;
    const clip = worldBounds(size, fitted);

    expect(fitted.zoom).toBeLessThan(0.12);
    for (const node of nodes) {
      expect(intersects(clip, node)).toBe(true);
      expect(node.x).toBeGreaterThanOrEqual(clip.x);
      expect(node.y).toBeGreaterThanOrEqual(clip.y);
      expect(node.x + node.width).toBeLessThanOrEqual(clip.x + clip.width);
      expect(node.y + node.height).toBeLessThanOrEqual(clip.y + clip.height);
    }
  });

  it("moves the chosen nodes as a group, snaps only the moved axis, and preserves locked positions", () => {
    const nodes = sceneFor({ ...empty.content, tables: [table("one", 13, 17), table("two", 60, 51), table("locked", 100, 20, { locked: true })] }).nodes;

    expect(moveNodes(nodes, nodes[0], { x: 20, y: 0 }, true)).toEqual([
      { entity: { kind: "table", id: "one" }, x: 24, y: 17 },
      { entity: { kind: "table", id: "two" }, x: 71, y: 51 },
    ]);
    expect(resizeNode(nodes[0], { x: -1000, y: 90 }, false)).toEqual({ width: 160, height: headerHeight + 2 * fieldHeight });
    expect(resizeNode(nodes[0], { x: 1000, y: 0 }, false).width).toBe(640);
  });

  it("attaches each ordered pair to its own row and distinguishes numeric and text IDs", () => {
    const content = { ...empty.content, tables: [table(1, 0, 0), table("1", 400, 70)] };
    const scene = sceneFor(content);
    const relationship: DiagramRelationship = {
      id: "rel", name: "pair", startTableId: 1, endTableId: "1", cardinality: "many_to_one",
      fields: [{ startFieldId: "1", endFieldId: 1 }, { startFieldId: 1, endFieldId: "1" }],
      deleteConstraint: "cascade", updateConstraint: "no_action",
    };
    const first = relationshipSegments(relationship, scene.tables, "curved");
    const second = relationshipSegments(relationship, scene.tables, "orthogonal");

    expect(nodeKey(scene.nodes[0])).not.toBe(nodeKey(scene.nodes[1]));
    expect(first.map(({ from, to }) => [from.y, to.y])).toEqual([
      [headerHeight + 1.5 * fieldHeight, 70 + headerHeight + fieldHeight / 2],
      [headerHeight + fieldHeight / 2, 70 + headerHeight + 1.5 * fieldHeight],
    ]);
    expect(first[0].path).toContain(" C ");
    expect(second[0].path).toContain(" H ");

    const collapsed = sceneFor({ ...content, tables: [table(1, 0, 0, { collapsed: true }), table("1", 400, 70)] });
    expect(relationshipSegments(relationship, collapsed.tables, "curved")[0].from.y).toBe(headerHeight / 2);
    const hidden = sceneFor({ ...content, tables: [table(1, 0, 0, { hidden: true }), table("1", 400, 70)] });
    expect(relationshipSegments(relationship, hidden.tables, "curved")).toEqual([]);
  });

  it("renders hexadecimal diagram colors without accepting CSS resource references", () => {
    expect(safeCanvasColor("#485fa0")).toBe("#485fa0");
    expect(safeCanvasColor("url(https://example.invalid/a.svg)")).toBeUndefined();
  });
});
