import { describe, expect, it } from "vitest";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import type { DiagramField, DiagramRelationship, DiagramTable } from "../../../modules/library/domain/document";
import {
  fieldHeight, fitViewport, headerHeight, intersects, moveNodes, nodeKey, relationshipWires, resizeNode,
  safeCanvasColor, sceneFor, worldBounds, worldPoint, zoomAt,
} from "../../../modules/editor/components/DiagramCanvas/geometry";
import { clearRoute, relationshipLabelBounds, routeConnector, routeObstacles } from "../../../modules/editor/components/DiagramCanvas/wireRouting";

const empty = createEmptyDiagram({ id: "geometry", name: "Geometry", database: "generic" });
const field = (id: string | number): DiagramField => ({
  id, name: `field_${typeof id}`, type: "INTEGER", default: "", check: "", primary: false, unique: false,
  notNull: false, increment: false, comment: "",
});
const table = (id: string | number, x: number, y: number, flags = {}): DiagramTable => ({
  id, x, y, color: "", name: `table_${typeof id}`, comment: "", fields: [field(1), field("1")], indices: [], ...flags,
});
const link = (
  id: number, startTableId: number, startFieldId: string | number, endTableId: number, endFieldId: string | number,
): DiagramRelationship => ({
  id, startTableId, endTableId, name: `link_${id}`, cardinality: "many_to_one",
  fields: [{ startFieldId, endFieldId }], updateConstraint: "no_action", deleteConstraint: "no_action",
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

  it("fits a large scene at mobile dimensions and above the floating controls", () => {
    const nodes = [{ x: -300, y: -45, width: 220, height: 300 }, { x: 1794, y: 4700, width: 220, height: 250 }];
    const size = { width: 320, height: 420 };
    for (const bottomInset of [0, 120]) {
      const fitted = fitViewport(nodes, size, empty.viewport, bottomInset)!;
      const clip = worldBounds(size, fitted);
      const dockTop = worldPoint({ x: 0, y: size.height - bottomInset }, size, fitted).y;

      expect(fitted.zoom).toBeLessThan(0.12);
      for (const node of nodes) {
        expect(intersects(clip, node)).toBe(true);
        expect(node.x).toBeGreaterThanOrEqual(clip.x);
        expect(node.y).toBeGreaterThanOrEqual(clip.y);
        expect(node.x + node.width).toBeLessThanOrEqual(clip.x + clip.width);
        expect(node.y + node.height).toBeLessThanOrEqual(dockTop);
      }
    }
  });

  it("moves the chosen nodes as a group, snaps only the moved axis, and preserves locked positions", () => {
    const nodes = sceneFor({ ...empty.content, tables: [table("one", 13, 17), table("two", 60, 51), table("locked", 100, 20, { locked: true })] }).nodes;

    expect(moveNodes(nodes, nodes[0], { x: 20, y: 0 }, true)).toEqual([
      { entity: { kind: "table", id: "one" }, x: 24, y: 17 },
      { entity: { kind: "table", id: "two" }, x: 71, y: 51 },
    ]);
    expect(resizeNode(nodes[0], { x: -1000, y: 90 }, false)).toEqual({ width: 160, height: 131 });
    expect(resizeNode(nodes[0], { x: 1000, y: 0 }, false).width).toBe(640);
  });

  it("attaches each ordered pair to its own row and distinguishes numeric and text IDs", () => {
    const relationship: DiagramRelationship = {
      id: "rel", name: "pair", startTableId: 1, endTableId: "1", cardinality: "many_to_one",
      fields: [{ startFieldId: "1", endFieldId: 1 }, { startFieldId: 1, endFieldId: "1" }],
      deleteConstraint: "cascade", updateConstraint: "no_action",
    };
    const expanded = { ...table(1, 0, 0), fields: [field("unlinked"), field(1), field("1")] };
    const content = { ...empty.content, tables: [expanded, table("1", 400, 70)], relationships: [relationship] };
    const scene = sceneFor(content);
    const first = relationshipWires([relationship], scene, "curved")[0].segments;
    const second = relationshipWires([relationship], scene, "orthogonal")[0].segments;

    expect(nodeKey(scene.nodes[0])).not.toBe(nodeKey(scene.nodes[1]));
    expect(first.map(({ from, to }) => [from.y, to.y])).toEqual([
      [68 + 2 * fieldHeight, 70 + 68],
      [68 + fieldHeight, 70 + 68 + fieldHeight],
    ]);
    expect(first[0].path).toContain(" C ");
    expect(second[0].path).toContain(" Q ");
    expect(second.map(({ path }) => path).join(" ").match(/M /g)).toHaveLength(5);
    expect(second[0].markers).not.toBeNull();
    expect(second[1].markers).toBeNull();

    const collapsed = sceneFor({ ...content, tables: [{ ...expanded, collapsed: true }, table("1", 400, 70)] });
    expect(collapsed.tables.get(1)?.visibleFields.map(({ id }) => id)).toEqual([1, "1"]);
    expect(relationshipWires([relationship], collapsed, "curved")[0].segments[0].from.y).toBe(68 + fieldHeight);
    const hidden = sceneFor({ ...content, tables: [table(1, 0, 0, { hidden: true }), table("1", 400, 70)] });
    expect(relationshipWires([relationship], hidden, "curved")).toEqual([]);
  });

  it("keeps the positions and facing column anchors of a dense imported layout", () => {
    const locations = [
      [705, 403, 9], [188, 247, 6], [187, 710, 6], [691, -40, 8], [1042, -38, 6],
      [-424, 866, 6], [-416, 420, 5], [-417, -32, 8], [165, -228, 6], [-860, -44, 8],
    ];
    const tables = locations.map(([x, y, count], index) => ({
      ...table(index, x + 0.25, y + 0.75), fields: Array.from({ length: count }, (_, row) => field(row)),
    }));
    const endpoints = [
      [2, 1, 6, 0, -1], [2, 2, 5, 0, -1], [8, 1, 7, 0, -1], [8, 2, 3, 0, 1],
      [3, 2, 4, 0, 1], [9, 2, 7, 0, 1], [1, 1, 7, 0, -1], [1, 2, 6, 0, -1],
    ];
    const relationships = endpoints.map(([source, row, target, targetRow], id) => link(id, source, row, target, targetRow));
    const scene = sceneFor({ ...empty.content, tables, relationships });
    const wires = relationshipWires(relationships, scene, "orthogonal");

    expect(scene.nodes.map(({ x, y, width, height }) => [x, y, width, height]))
      .toEqual(locations.map(([x, y, count]) => [x + 0.25, y + 0.75, 220, 57 + 37 * count]));
    expect(wires).toHaveLength(8);
    for (const [index, [source, row, target, targetRow, side]] of endpoints.entries()) {
      const { from, to } = wires[index].segments[0];
      expect(from).toEqual({ x: tables[source].x + (side === 1 ? 220 : 0), y: tables[source].y + 68 + 37 * row, side });
      expect(to).toEqual({ x: tables[target].x + (side === -1 ? 220 : 0), y: tables[target].y + 68 + 37 * targetRow, side: -side });
    }
  });

  it("routes around an intervening table without moving either field anchor", () => {
    const obstacles = routeObstacles([
      { x: 0, y: 0, width: 220, height: 131 },
      { x: 300, y: -70, width: 220, height: 230 },
      { x: 630, y: 0, width: 220, height: 131 },
      ...Array.from({ length: 12 }, (_, index) => ({ x: -1000, y: 400 * index - 2400, width: 220, height: 131 })),
    ]);
    const from = { x: 220, y: 68, side: 1 } as const;
    const to = { x: 630, y: 68, side: -1 } as const;
    const points = routeConnector(from, to, obstacles, new Map())!;
    expect(points[0]).toEqual(from);
    expect(points.at(-1)).toEqual(to);
    expect(points.length).toBeGreaterThanOrEqual(6);
    expect(clearRoute(points, obstacles)).toBe(true);
    expect(points.some(({ y }) => y < -70 || y > 160)).toBe(true);
    expect(clearRoute([from, to], obstacles)).toBe(false);
    expect(clearRoute([{ x: 300, y: -85 }, { x: 300, y: 165 }], obstacles)).toBe(true);
  });

  it("uses exposed edges for overlapped tables and follows moved or resized tables during a preview", () => {
    const tables = [table(1, 0, 0), table(2, 160, 35, { width: 180 })];
    const relationships = [link(1, 1, 1, 2, 1)];
    const scene = sceneFor({ ...empty.content, tables, relationships });
    const before = relationshipWires(relationships, scene, "orthogonal")[0].segments[0];
    expect(before.from).toEqual({ x: 0, y: 68, side: -1 });
    expect(before.to).toEqual({ x: 340, y: 103, side: 1 });

    const preview = new Map([[nodeKey(scene.nodes[1]), { ...scene.nodes[1], x: -480, y: -60, width: 300 }]]);
    const after = relationshipWires(relationships, scene, "orthogonal", preview)[0].segments[0];
    expect(after.from).toEqual(before.from);
    expect(after.to).toEqual({ x: -180, y: 8, side: 1 });
    expect(tables[1].x).toBe(160);
  });

  it("keeps a composite name clear of nearby cards without routing the wire differently", () => {
    const tables = [
      table(1, 40, 60, { fields: [field(0), field(1), field(2)] }),
      table(2, 300, 190, { fields: [field(0), field(1), field(2), field(3)] }),
    ];
    const relationship: DiagramRelationship = {
      ...link(1, 2, 1, 1, 0), name: "fk_sample_relay",
      fields: [{ startFieldId: 1, endFieldId: 0 }, { startFieldId: 2, endFieldId: 1 }],
    };
    const scene = sceneFor({
      ...empty.content, tables, relationships: [relationship],
      notes: [{ id: 1, title: "Comments", content: "", color: "", x: 80, y: 260, width: 180, height: 82 }],
    });
    const original = relationshipWires([{ ...relationship, name: "" }], scene, "orthogonal")[0].segments;
    const labeled = relationshipWires([relationship], scene, "orthogonal")[0].segments;
    const label = labeled[0].label;
    const box = relationshipLabelBounds(label);
    expect(label.text).toBe(relationship.name);
    expect(scene.nodes.some((node) => intersects(node, box))).toBe(false);
    expect(labeled.map(({ path }) => path)).toEqual(original.map(({ path }) => path));
  });

  it("assigns adjacent lanes to neighboring foreign keys and routes self-relations outside the table", () => {
    const tables = [table(1, -400, 0), table(2, 0, 240)];
    const relationships = [link(1, 1, 1, 2, 1), link(2, 1, "1", 2, 1)];
    const scene = sceneFor({ ...empty.content, tables, relationships });
    const wires = relationshipWires(relationships, scene, "orthogonal");
    expect(wires[0].segments[0].label.x).not.toBe(wires[1].segments[0].label.x);
    const loop = relationshipWires([link(3, 1, 1, 1, 1)], scene, "orthogonal")[0].segments[0];
    expect(loop.from).toEqual(loop.to);
    expect(loop.from.y).toBe(headerHeight + 18);
    expect(loop.path).toContain(" Q ");
    expect(loop.bounds.width).toBeGreaterThan(44);
    expect(loop.markers?.start).not.toEqual(loop.markers?.end);
  });

  it("renders hexadecimal diagram colors without accepting CSS resource references", () => {
    expect(safeCanvasColor("#485fa0")).toBe("#485fa0");
    expect(safeCanvasColor("url(https://example.invalid/a.svg)")).toBeUndefined();
  });
});
