/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createField, createRelationship, createTable } from "../../modules/editor/domain/commands";
import { generateSeedData, seedQuantities, type SeedOptions } from "../../modules/formats/data/seedData";
import { createEmptyDiagram } from "../../modules/library/domain/document";

function example() {
  const document = createEmptyDiagram({ id: "sample", database: "sqlite", name: "Lab" });
  const parent = {
    ...createTable(1, "region", { x: 0, y: 0 }),
    fields: [
      { ...createField("code", "key", "VARCHAR"), size: 15, primary: true, notNull: true },
      { ...createField("number", "serial", "INTEGER"), primary: true, notNull: true },
      createField("comment", "note", "TEXT"),
    ],
  };
  const child = {
    ...createTable("1", "audit", { x: 100, y: 0 }),
    fields: [createField(0, "source_key", "VARCHAR"), createField("0", "source_serial", "INTEGER")],
  };
  const link = createRelationship("ref", "1", 1, [
    { startFieldId: 0, endFieldId: "code" }, { startFieldId: "0", endFieldId: "number" },
  ]);
  return { ...document, content: { ...document.content, tables: [child, parent], relationships: [{ ...link, name: "audit_region" }] } };
}

const options: SeedOptions = { tableIds: ["1", 1], count: 5, format: "json", database: "sqlite", includeNulls: true, seed: 421 };

describe("local seed data", () => {
  it("generates each offered count, preserves nulls, and fills foreign keys from the same ordered parent tuple", () => {
    const document = example();
    for (const count of seedQuantities) {
      const result = generateSeedData(document, { ...options, count });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      const data = JSON.parse(result.text) as Record<string, Record<string, unknown>[]>;
      expect(result.rowCount).toBe(count * 2);
      expect(data.region).toHaveLength(count);
      expect(data.audit).toHaveLength(count);
      expect(data.region.some((row) => row.note === null)).toBe(true);
      expect(data.audit.map((row) => [row.source_key, row.source_serial])).toEqual(data.region.map((row) => [row.key, row.serial]));
      expect(result.warnings).toEqual([]);
    }
  });

  it("can load generated SQLite statements with compound FK checks on", () => {
    const result = generateSeedData(example(), { ...options, format: "sql" });
    if (!result.ok) throw new Error(result.code);
    const database = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
    try {
      database.exec('CREATE TABLE region ("key" TEXT, "serial" INTEGER, "note" TEXT, PRIMARY KEY ("key", "serial"))');
      database.exec('CREATE TABLE audit ("source_key" TEXT, "source_serial" INTEGER, FOREIGN KEY ("source_key", "source_serial") REFERENCES region ("key", "serial"))');
      database.exec(result.text);
      expect(database.prepare("SELECT count(*) AS count FROM audit").get()).toMatchObject({ count: 5 });
      expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("warns for partial selections and outputs a consistent multi-table CSV with escaped cells", () => {
    const document = example();
    const result = generateSeedData(document, { ...options, tableIds: ["1"] });
    expect(result).toMatchObject({ ok: true, rowCount: 5, warnings: [{ code: "partial_reference", name: "audit_region" }] });
    const parent = document.content.tables[1];
    const marked = { ...parent, fields: parent.fields.map((field) =>
      field.id === "comment" ? { ...field, values: ['A, "North"'] } : field) };
    const csv = generateSeedData({ ...document, content: { ...document.content, tables: [document.content.tables[0], marked] } }, {
      ...options, includeNulls: false, format: "csv",
    });
    if (!csv.ok) throw new Error(csv.code);
    expect(csv.text.split("\r\n")[0]).toBe("_table,key,serial,note,source_key,source_serial");
    expect(csv.text).toContain('"A, ""North"""');
    expect(csv.text.trimEnd().split("\r\n")).toHaveLength(11);
  });

  it("bounds output before expanding long model values across rows", () => {
    const document = example();
    const parent = document.content.tables[1];
    const oversized = { ...parent, fields: parent.fields.map((field) =>
      field.id === "comment" ? { ...field, values: ["x".repeat(1024 * 1024)] } : field) };
    expect(generateSeedData({ ...document, content: { ...document.content, tables: [oversized] } }, {
      ...options, tableIds: [1], count: 100,
    })).toEqual({ ok: false, code: "size" });
  });

  it("marks dependency cycles without claiming the resulting relationships are executable", () => {
    const document = example();
    const loop = createRelationship("cycle", 1, "1", [{ startFieldId: "code", endFieldId: 0 }]);
    const result = generateSeedData({
      ...document, content: { ...document.content, relationships: [...document.content.relationships, loop] },
    }, options);
    expect(result).toMatchObject({ ok: true, warnings: expect.arrayContaining([{ code: "cycle", name: "region" }]) });
  });
});
