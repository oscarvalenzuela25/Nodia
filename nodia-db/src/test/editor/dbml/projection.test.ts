import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDbml } from "../../../modules/editor/dbml/parseDbml";
import { printDbml } from "../../../modules/editor/dbml/projectDbml";
import { reconcileDbml } from "../../../modules/editor/dbml/reconcileDbml";
import { maxDbmlBytes } from "../../../modules/editor/dbml/types";
import { createEmptyDiagram, type DiagramDocument } from "../../../modules/library/domain/document";
import { decodeLegacyDocument } from "../../../modules/library/legacy/documentCodec";

function fixture(name: string) {
  return readFileSync(new URL("../../../../../ops/lab/nodia-db/" + name, import.meta.url), "utf8");
}

function project(source: string, base: DiagramDocument) {
  const parsed = parseDbml(source);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.problems));
  return reconcileDbml(base, parsed.projection);
}

function diagram(source: string) {
  return decodeLegacyDocument(JSON.parse(fixture(source)));
}

describe("reversible DBML projection", () => {
  it("round trips the legacy fixture including composite keys and data outside DBML", () => {
    const original = diagram("dialects/generic.json");
    const review = project(printDbml(original.content), original);
    expect(review).toEqual({ ok: true, document: original, removed: 0 });
    if (review.ok) expect(review.document).toBe(original);
  });

  it("preserves a compound primary key ordered differently from the table fields", () => {
    const original = diagram("dialects/generic.json");
    const source = printDbml(original.content).replace('("sector_id", "relay_id") [pk]', '("relay_id", "sector_id") [pk]');
    const review = project(source, original);
    expect(review.ok && review.document.content.tables[0].dbmlPrimaryOrder).toEqual(["relay-id", "relay-sector"]);
    if (review.ok) expect(printDbml(review.document.content)).toContain('("relay_id", "sector_id") [pk]');
  });

  it("renames tables and fields without replacing IDs, layout, composite pairs or views", () => {
    const original = diagram("dialects/generic.json");
    const draft = printDbml(original.content)
      .replaceAll('"relay_point"', '"tower"')
      .replaceAll('"relay_id"', '"tower_id"');
    const review = project(draft, original);
    expect(review.ok).toBe(true);
    if (!review.ok) return;
    const { tables, relationships, notes, views, areas } = review.document.content;
    expect(tables[0]).toMatchObject({ id: "relay", name: "tower", x: 40, y: 60 });
    expect(tables[0].fields[1]).toMatchObject({ id: "relay-id", name: "tower_id" });
    expect(relationships).toEqual(original.content.relationships);
    expect(views).toBe(original.content.views);
    expect(areas).toBe(original.content.areas);
    expect(notes).toBe(original.content.notes);
    expect(review.document.viewport).toBe(original.viewport);
    expect(review.removed).toBe(0);
  });

  it("keeps numeric and string IDs distinct and preserves scoped IDs on rename", () => {
    const original = diagram("dialects/generic.json");
    const [a, b] = original.content.tables;
    const base: DiagramDocument = {
      ...original,
      content: {
        ...original.content,
        tables: [{ ...a, id: 1 }, { ...b, id: "1" }],
        relationships: [],
        views: [],
      },
    };
    const dbml = printDbml(base.content).replaceAll('"relay_point"', '"numeric"').replaceAll('"field_sample"', '"string"');
    const review = project(dbml, base);
    expect(review.ok && review.document.content.tables.map(({ id, name }) => [id, name])).toEqual([[1, "numeric"], ["1", "string"]]);
  });

  it("rejects forged duplication of an identity from the same table", () => {
    const original = diagram("dialects/generic.json");
    const draft = printDbml(original.content).replace("nodia:field:%22relay-id%22", "nodia:field:%22relay-sector%22");
    expect(project(draft, original)).toMatchObject({ ok: false, problems: [{ code: "identity" }] });
  });

  it("protects an existing view when a valid DBML draft removes its column", () => {
    const original = diagram("dialects/generic.json");
    const draft = printDbml(original.content).split("\n").filter((line) => !line.trim().startsWith('"value" ')).join("\n");
    expect(project(draft, original)).toMatchObject({
      ok: false,
      problems: [{ code: "dependent", detail: "sample_readings" }],
    });
  });

  it("marks a valid deletion of authored entities for confirmation", () => {
    const original = diagram("dialects/generic.json");
    const base = { ...original, content: { ...original.content, views: [] } };
    const review = project("", base);
    expect(review.ok && review.removed).toBe(3);
    if (review.ok) {
      expect(review.document.content.tables).toEqual([]);
      expect(review.document.content.notes).toBe(base.content.notes);
    }
  });

  it("keeps inline enum values inline and preserves default string, number and boolean types", () => {
    const original = diagram("dialects/generic.json");
    const [table] = original.content.tables;
    const [column] = table.fields;
    const fields = [
      { ...column, id: 1, name: "state", type: "ENUM", values: ["new", "done"], default: "new" },
      { ...column, id: 2, name: "enabled", type: "BOOLEAN", default: false, primary: false },
      { ...column, id: 3, name: "amount", type: "INT", default: 0, primary: false },
      { ...column, id: 4, name: "label", type: "VARCHAR", default: "false", dbmlDefaultType: "string", primary: false },
    ];
    const base: DiagramDocument = {
      ...createEmptyDiagram({ id: "types", name: "Types", database: "generic" }),
      content: {
        ...original.content,
        relationships: [],
        views: [],
        tables: [{ ...table, fields, indices: [], uniqueConstraints: [] }],
      },
    };
    expect(project(printDbml(base.content), base)).toEqual({ ok: true, document: base, removed: 0 });
  });
});

describe("DBML diagnostics", () => {
  it("reports a source line and column for the reference invalid fixture", () => {
    const result = parseDbml(fixture("invalid.dbml"));
    expect(result).toMatchObject({ ok: false, problems: [{ code: "syntax", line: 3, column: 24 }] });
  });

  it("signals extra constructions instead of applying unsupported changes", () => {
    expect(parseDbml("Note annotation {\n  'Outside the projection'\n}")).toMatchObject({
      ok: false,
      problems: [{ code: "unsupported", line: 1 }],
    });
  });

  it("rejects code above the byte limit", () => {
    const result = parseDbml("é".repeat(maxDbmlBytes / 2 + 1));
    expect(result).toMatchObject({ ok: false, problems: [{ code: "limit" }] });
  });
});
