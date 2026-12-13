/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { emptyHistory, moveHistory, recordHistory } from "../../modules/editor/application/history";
import { parseDbml } from "../../modules/editor/dbml/parseDbml";
import { printDbml } from "../../modules/editor/dbml/projectDbml";
import { reconcileDbml } from "../../modules/editor/dbml/reconcileDbml";
import { parseImportedJson } from "../../modules/formats/application/readJson";
import { planImport } from "../../modules/formats/domain/importPlan";
import { createEmptyDiagram, type DiagramDocument } from "../../modules/library/domain/document";

const fixtures = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../ops/lab/nodia-db");

function legacyFixture(path: string) {
  const text = readFileSync(resolve(fixtures, path), "utf8");
  const result = parseImportedJson(text, "Legacy");
  if (!result.ok) throw new Error(JSON.stringify(result.problem));
  return result.document;
}

describe("editor interchange", () => {
  it("appends typed-ID collisions with new IDs and keeps compound FK order, view references and the destination identity", () => {
    const source = legacyFixture("folder/Levantamiento de campo.json");
    const target = { ...source, name: "Keep the active name" };
    const plan = planImport(target, source, "append");
    expect(plan.conflict).toBeUndefined();
    const next = plan.document;
    expect(next.id).toBe(target.id);
    expect(next.metadata).toBe(target.metadata);
    expect(next.viewport).toBe(target.viewport);
    expect(next.name).toBe(target.name);
    expect(next.content.tables[0]).toBe(target.content.tables[0]);
    const incoming = next.content.tables.slice(target.content.tables.length);
    expect(incoming).toHaveLength(source.content.tables.length);
    expect(incoming.every(({ id }, index) => id !== source.content.tables[index].id)).toBe(true);
    expect(plan.renamed).toHaveLength(source.content.tables.length + source.content.views.length);
    const tableMap = new Map(source.content.tables.map(({ id }, index) => [id, incoming[index].id]));
    const link = source.content.relationships[0];
    const added = next.content.relationships.at(-1);
    expect(added?.startTableId).toBe(tableMap.get(link.startTableId));
    expect(added?.endTableId).toBe(tableMap.get(link.endTableId));
    expect(added?.fields).toEqual(link.fields);
    const base = source.content.views[0].baseTableId;
    expect(next.content.views.at(-1)?.baseTableId).toBe(base === null ? null : tableMap.get(base));
    expect(Math.min(...incoming.map(({ x }) => x))).toBeGreaterThan(Math.max(...target.content.tables.map(({ x }) => x)));
  });

  it("does not confuse numeric IDs with string IDs during append", () => {
    const source = legacyFixture("drawdb-numeric.ddb");
    const table = source.content.tables[0];
    const target: DiagramDocument = {
      ...source,
      content: { ...source.content, tables: [{ ...table, id: String(table.id), name: "existing" }], relationships: [] },
    };
    const { document } = planImport(target, source, "append");
    expect(document.content.tables[0].id).toBe(String(table.id));
    expect(document.content.tables[1].id).toBe(table.id);
  });

  it("applies replacement as one reversible model change and leaves the opened document address intact", () => {
    const source = legacyFixture("folder/Catalogo Oracle historico.json");
    const target = legacyFixture("folder/Levantamiento de campo.json");
    const { document } = planImport(target, source, "replace");
    expect(document).toMatchObject({ id: target.id, name: target.name, kind: target.kind, database: "oraclesql" });
    expect(document.content).toBe(source.content);
    expect(document.viewport).toBe(source.viewport);
    const history = recordHistory(emptyHistory, target, document, "import", "2026-12-12T12:00:00Z");
    expect(history.entries).toHaveLength(1);
    expect(moveHistory(history, document, -1)?.document).toEqual({ ...target, viewport: source.viewport });
  });

  it("keeps the layout and initial framing when a DDB is imported into an empty diagram", () => {
    const imported = legacyFixture("drawdb-numeric.ddb");
    const source = { ...imported, content: {
      ...imported.content,
      tables: imported.content.tables.map((table, index) => ({ ...table, x: -651.5 - index, y: 311.875 - index })),
    } };
    const target = createEmptyDiagram({ id: "target", database: "postgresql", name: "Active" });
    const { document } = planImport(target, source, "append");
    expect(document.id).toBe(target.id);
    expect(document.viewport.fitOnOpen).toBe(true);
    expect(document.content).toBe(source.content);
  });

  it("requires a decision when different definitions would share a type name", () => {
    const target = createEmptyDiagram({ id: "target", database: "postgresql", name: "A" });
    const existing = { ...target, content: { ...target.content, enums: [{ name: "status", values: ["active"] }] } };
    const source = { ...existing, content: { ...existing.content, enums: [{ name: "status", values: ["archived"] }] } };
    const plan = planImport(existing, source, "append");
    expect(plan.conflict).toEqual({ code: "types", name: "status" });
    expect(plan.document).toBe(existing);
    expect(planImport(existing, existing, "append").document.content.enums).toHaveLength(1);
  });

  it("keeps imported DBML marker IDs, including scoped field identities", () => {
    const source = legacyFixture("folder/Levantamiento de campo.json");
    const parsed = parseDbml(printDbml(source.content));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const fresh = createEmptyDiagram({ id: "blank", database: source.database, name: "Fresh" });
    const result = reconcileDbml(fresh, parsed.projection, { useImportedIds: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.content.tables.map((table) => [table.id, table.fields.map(({ id }) => id)]))
      .toEqual(source.content.tables.map((table) => [table.id, table.fields.map(({ id }) => id)]));
    expect(result.document.content.relationships[0].id).toBe(source.content.relationships[0].id);
  });

  it("distinguishes malformed JSON from a document with dangling relationship references", () => {
    expect(parseImportedJson('{\n"tables": ]}', "Broken")).toMatchObject({ ok: false, problem: { code: "syntax" } });
    const raw = JSON.parse(readFileSync(resolve(fixtures, "dialects/generic.json"), "utf8"));
    raw.relationships[0].startTableId = "missing-id";
    expect(parseImportedJson(JSON.stringify(raw), "Broken")).toMatchObject({
      ok: false, problem: { code: "structure", detail: expect.stringContaining("startTableId") },
    });
  });
});
