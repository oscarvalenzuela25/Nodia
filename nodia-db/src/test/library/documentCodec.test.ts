/// <reference types="node" />

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  createEmptyDiagram,
  duplicateDiagramDocument,
  type LegacyJsonObject,
} from "../../modules/library/domain/document";
import {
  decodeLegacyDocument,
  encodeLegacyDocument,
  LegacyDocumentError,
  sameDiagramContent,
} from "../../modules/library/legacy/documentCodec";

const fixtureDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../ops/lab/nodia-db");
const legacyFolder = "folder/Levantamiento de campo.json";
const oracleFolder = "folder/Catalogo Oracle historico.json";
const legacyNumeric = "drawdb-numeric.ddb";
const missingFieldId = "drawdb-missing-field-id.ddb";
const legacyRtl = "rtl-ar.json";

function parseFixture(relativePath: string): LegacyJsonObject {
  return JSON.parse(readFileSync(resolve(fixtureDirectory, relativePath), "utf8")) as LegacyJsonObject;
}

describe("legacy document codec", () => {
  it("round-trips the folder fixture through folder and exchange, with exact FK pairs and engine data", () => {
    const input = parseFixture(legacyFolder);
    const document = decodeLegacyDocument(input, { sourceKey: "folder:Levantamiento de campo.json" });
    const { content } = document;

    expect(document.viewport).toEqual({ pan: { x: -120, y: 44 }, zoom: 0.85 });
    expect(document.metadata.lastModified).toBe("2026-12-11T11:08:00.000Z");
    expect(content.tables[0].uniqueConstraints?.[0].fields).toEqual(["sector_id", "code"]);
    expect(content.tables[1].indices[0].fields).toEqual(["sector_id", "relay_id"]);
    expect(content.tables[1].fields[3]).toMatchObject({ type: "DECIMAL", default: 0, size: "8,2", check: "value >= 0" });
    expect(content.relationships[0].fields).toEqual([
      { startFieldId: "sample-sector", endFieldId: "relay-sector" },
      { startFieldId: "sample-relay", endFieldId: "relay-id" },
    ]);
    expect(content.views[0].conditions[0].value).toBe(0);
    expect(content.notes[0].content).toContain("Conservar ambos extremos.");
    expect(content.areas[0].id).toBe(13);

    const folder = encodeLegacyDocument(document, "folder");
    const exchange = encodeLegacyDocument(document, "exchange");
    expect(folder.diagramId).toBe(document.id);
    expect(folder.references).toEqual(input.references);
    expect(folder.areas).toEqual(input.areas);
    expect(folder).not.toHaveProperty("relationships");
    expect(exchange.title).toBe(document.name);
    expect(exchange.relationships).toEqual(input.references);
    expect(exchange.subjectAreas).toMatchObject([{ id: 0 }]);
    expect(exchange).not.toHaveProperty("references");
    expect(decodeLegacyDocument(folder)).toEqual(document);
    expect(decodeLegacyDocument(exchange)).toEqual(document);
  });

  it("writes legacy-compatible exchange fields and restores the original IDs, colors and extensions", () => {
    const source = decodeLegacyDocument(parseFixture(legacyFolder));
    const previous = { version: 7, userValue: "preserve this extra field" };
    const document = {
      ...source,
      content: {
        ...source.content,
        tables: source.content.tables.map((item) => ({ ...item, color: "", nodiaDbExchangeProjection: previous })),
        notes: source.content.notes.map((item) => ({ ...item, id: "qa-note", color: "" })),
        areas: source.content.areas.map((item) => ({ ...item, id: "qa-area", color: "#abc" })),
        views: source.content.views.map((item) => ({
          ...item, color: "", conditions: [
            { ...item.conditions[0], id: "qa-in", operator: "IN", value: ["a", "O'Hara", 7] },
            { ...item.conditions[0], id: "qa-bool", operator: "=", value: false },
          ],
        })),
        types: [{ id: 13, name: "qa_type", fields: [{ id: 4, name: "x", type: "INTEGER" }] }],
      },
    };
    const output = encodeLegacyDocument(document);

    expect(output.tables).toMatchObject([{ color: "#4f46e5" }, { color: "#4f46e5" }]);
    expect(output.notes).toMatchObject([{ id: 0, color: "#fcf7ac" }]);
    expect(output.subjectAreas).toMatchObject([{ id: 0, color: "#aabbcc" }]);
    expect(output.views).toMatchObject([{ color: "#4f46e5", conditions: [
      { value: "('a', 'O''Hara', 7)" }, { value: "FALSE" },
    ] }]);
    expect(output.types).toMatchObject([{ id: "13", comment: "", fields: [{ id: "4" }] }]);
    const reopened = decodeLegacyDocument(output);
    expect(reopened.content).toEqual({
      ...document.content, types: [{ ...document.content.types[0], comment: "" }],
    });
    expect(encodeLegacyDocument(reopened)).toEqual(output);
    const folder = encodeLegacyDocument(document, "folder");
    expect(folder.tables).toEqual(document.content.tables);
    expect(folder.areas).toEqual(document.content.areas);
    expect(encodeLegacyDocument(document, "zip").notes).toEqual(document.content.notes);
  });

  it("preserves legacy edits over projected values when reopening exchange JSON", () => {
    const source = decodeLegacyDocument(parseFixture(legacyFolder));
    const notes = source.content.notes.map((item) => ({ ...item, id: "qa-note", color: "" }));
    const exported = encodeLegacyDocument({ ...source, content: { ...source.content, notes } });
    const edited: unknown = JSON.parse(JSON.stringify(exported, (key: string, value: unknown) => {
      if (key === "notes" && Array.isArray(value)) return value.map((item) => ({ ...item, id: 1, color: "#331177" }));
      return value;
    }));
    const reopened = decodeLegacyDocument(edited);
    expect(reopened.content.notes).toEqual(notes.map((note) => ({ ...note, id: 1, color: "#331177" })));
  });

  it("keeps Oracle and mixed-script text in supported historical files", () => {
    const oracle = decodeLegacyDocument(parseFixture(oracleFolder));
    expect(oracle.database).toBe("oraclesql");
    expect(oracle.viewport).toEqual({ pan: { x: -22, y: 18 }, zoom: 1.15 });
    expect(oracle.content.tables[0].fields.some(({ type }) => type === "VARCHAR2")).toBe(true);
    expect(oracle.content.relationships[0].fields).toEqual([
      { startFieldId: "inspection-beacon", endFieldId: "beacon-id" },
    ]);

    const rtl = decodeLegacyDocument(parseFixture(legacyRtl));
    const recovered = decodeLegacyDocument(encodeLegacyDocument(rtl, "folder"));
    expect(recovered.name).toBe(rtl.name);
    expect(recovered.content).toEqual(rtl.content);
  });

  it("preserves fractional and negative layout from a legacy exchange without a saved camera", () => {
    const input = parseFixture(legacyNumeric);
    if (!Array.isArray(input.tables)) throw new Error("Expected fixture tables");
    const tables = input.tables.map((table, index) => ({
      ...table, x: -621.875 + 389.5 * index, y: 211.125 - 533.25 * index,
    }));
    const source = { ...input, tables };
    const document = decodeLegacyDocument(source);
    expect(document.viewport).toEqual({ pan: { x: 0, y: 0 }, zoom: 1, fitOnOpen: true });
    expect(document.content.tables.map(({ x, y }) => [x, y])).toEqual([
      [-621.875, 211.125], [-232.375, -322.125],
    ]);
    const saved = decodeLegacyDocument({ ...source, pan: { x: 0, y: 0 }, zoom: 1 });
    expect(saved.id).toBe(document.id);
    expect(saved.viewport).toEqual({ pan: { x: 0, y: 0 }, zoom: 1 });
    for (const format of ["folder", "exchange", "zip"] as const) {
      const exported = encodeLegacyDocument(document, format);
      expect(exported).toMatchObject({ pan: { x: 0, y: 0 }, zoom: 1, fitOnOpen: true });
      expect(decodeLegacyDocument(exported)).toEqual(document);
    }
    expect(() => decodeLegacyDocument({ ...source, fitOnOpen: "true" }))
      .toThrow(new LegacyDocumentError("invalid-value", "$.fitOnOpen"));
  });

  it("keeps the center and zoom of a legacy transform without adding initial framing", () => {
    const input = parseFixture(legacyNumeric);
    const transform = { pan: { x: -438.5, y: 23.125 }, zoom: 0.625, scrollAnchor: 2 };
    const recovered = decodeLegacyDocument({ ...input, transform });
    expect(recovered.viewport).toEqual({ pan: transform.pan, zoom: transform.zoom });
    const output = encodeLegacyDocument(recovered);
    expect(output.transform).toEqual(transform);
    expect(output).not.toHaveProperty("fitOnOpen");
  });

  it("resolves numeric and string IDs exactly, including field IDs scoped by table", () => {
    const legacy = decodeLegacyDocument(parseFixture(legacyNumeric));
    const [site, reading] = legacy.content.tables;
    expect(legacy.database).toBe("generic");
    expect(legacy.metadata.lastModified).toBeNull();
    expect(site.fields[0].id).toBe(0);
    expect(reading.fields[0].id).toBe(0);

    const exchange = encodeLegacyDocument(legacy);
    const stringSite = { ...site, id: "10", fields: [{ ...site.fields[0], id: "0" }] };
    const baselineLink = legacy.content.relationships[0];
    const extraLink = {
      ...baselineLink,
      id: "string-id-fk",
      endTableId: "10",
      fields: [{ startFieldId: 1, endFieldId: "0" }],
    };
    const mixed = {
      ...exchange,
      tables: [site, reading, stringSite],
      relationships: [baselineLink, extraLink],
    };
    const normalized = decodeLegacyDocument(mixed);
    expect(normalized.content.relationships.map(({ endTableId, fields }) => [endTableId, fields[0].endFieldId]))
      .toEqual([[10, 0], ["10", "0"]]);

    expect(() => decodeLegacyDocument({
      ...mixed,
      relationships: [{ ...extraLink, endTableId: 10 }],
    })).toThrow(new LegacyDocumentError("invalid-reference", "$.relationships[0].fields[0].endFieldId"));
  });

  it("rejects a missing field ID and a duplicate ID inside the same table", () => {
    expect(() => decodeLegacyDocument(parseFixture(missingFieldId)))
      .toThrow(new LegacyDocumentError("invalid-value", "$.tables[1].fields[1].id"));
    const source = decodeLegacyDocument(parseFixture(legacyNumeric));
    const table = source.content.tables[0];
    expect(() => decodeLegacyDocument({
      ...encodeLegacyDocument(source),
      tables: [{ ...table, fields: [table.fields[0], table.fields[0]] }],
    })).toThrow(new LegacyDocumentError("invalid-value", "$.tables[0].fields[1].id"));
  });

  it("accepts equivalent aliases and reports disagreements without choosing an arbitrary value", () => {
    const folder = parseFixture(legacyFolder);
    const mixed = {
      ...folder,
      title: folder.name,
      relationships: folder.references,
      subjectAreas: folder.areas,
      transform: { pan: folder.pan, zoom: folder.zoom },
    };
    expect(decodeLegacyDocument(mixed)).toEqual(decodeLegacyDocument(folder));
    for (const [overrides, path] of [
      [{ title: "Otro" }, "$.name"],
      [{ relationships: [] }, "$.relationships"],
      [{ subjectAreas: [] }, "$.subjectAreas"],
      [{ transform: { zoom: 1 } }, "$.zoom"],
    ] as const) {
      expect(() => decodeLegacyDocument({ ...mixed, ...overrides }))
        .toThrow(new LegacyDocumentError("alias-conflict", path));
    }
  });

  it("rejects a disagreement between compound relationship fields and the simple aliases", () => {
    const source = decodeLegacyDocument(parseFixture(legacyFolder));
    const relationship = { ...source.content.relationships[0], endFieldId: "relay-id" };
    expect(() => decodeLegacyDocument({ ...encodeLegacyDocument(source), relationships: [relationship] }))
      .toThrow(new LegacyDocumentError("alias-conflict", "$.relationships[0].endFieldId"));
  });

  it("preserves logical IDs and keeps legacy numeric identities stable across backup entry renames", () => {
    const firstId = "a7f84031-db86-43ab-9d51-9095f060095c";
    const folderDocument = decodeLegacyDocument(parseFixture(legacyFolder));
    const exportRecord = encodeLegacyDocument(folderDocument, "zip");
    const source = { ...exportRecord, id: 41, diagramId: firstId };
    const restored = decodeLegacyDocument(source, { kind: "diagram", sourceKey: "diagrams/file(41).json" });

    expect(restored.id).toBe(firstId);
    expect(restored.metadata.legacyLocalId).toBe(41);
    expect(encodeLegacyDocument(restored, "zip")).toMatchObject({ id: 41, diagramId: firstId, name: restored.name });
    const legacy = { ...parseFixture(legacyNumeric), id: 42 };
    const one = decodeLegacyDocument(legacy, { kind: "diagram", sourceKey: "diagrams/first(42).json" });
    const two = decodeLegacyDocument(legacy, { kind: "diagram", sourceKey: "diagrams/renamed(42).json" });
    const stringId = decodeLegacyDocument({ ...legacy, id: "42" }, { kind: "diagram" });

    expect(two.id).toBe(one.id);
    expect(stringId.id).not.toBe(one.id);
    expect(decodeLegacyDocument(encodeLegacyDocument(one, "zip"))).toEqual(one);
  });

  it("preserves a backed-up custom template's own title and ID", () => {
    const templateId = "ec19309b-48fc-4b90-a429-09d157166d02";
    const template = decodeLegacyDocument({
      ...parseFixture(legacyNumeric),
      id: 7,
      templateId,
      custom: 1,
    }, { kind: "template" });

    expect(template.kind).toBe("template");
    expect(template.id).toBe(templateId);
    expect(template.metadata.custom).toBe(1);
    const exported = encodeLegacyDocument(template, "zip");
    expect(exported).not.toHaveProperty("name");
    expect(exported).toMatchObject({ id: 7, templateId, custom: 1, title: template.name });
    expect(decodeLegacyDocument(exported)).toEqual(template);
  });

  it("retains safe extra content through JSON without including packaging time in conflict comparison", () => {
    const original = decodeLegacyDocument(parseFixture(legacyFolder));
    const folder = encodeLegacyDocument(original, "folder");
    const input = {
      ...folder,
      extrasFromVersion62: { size: 0, flag: false, detail: null },
      transform: { scrollAnchor: 12, pan: folder.pan, zoom: folder.zoom },
      tables: [
        {
          ...original.content.tables[0],
          fields: [
            { ...original.content.tables[0].fields[0], unsigned: true, engineOptions: { flag: false } },
            ...original.content.tables[0].fields.slice(1),
          ],
        },
        original.content.tables[1],
      ],
    };
    const document = decodeLegacyDocument(input);
    const output = encodeLegacyDocument(document);
    expect(output.extrasFromVersion62).toEqual(input.extrasFromVersion62);
    expect(output.transform).toEqual(input.transform);
    expect(document.content.tables[0].fields[0].engineOptions).toEqual({ flag: false });
    expect(decodeLegacyDocument(output)).toEqual(document);

    const newPackaging = decodeLegacyDocument({ ...output, lastModified: "2026-12-12T08:00:00.000Z", id: 99 });
    expect(sameDiagramContent(document, newPackaging)).toBe(true);
    expect(sameDiagramContent(document, decodeLegacyDocument({ ...output, extrasFromVersion62: { flag: true } }))).toBe(false);
  });

  it("rejects unsafe object members and accessor input without executing it", () => {
    expect(() => decodeLegacyDocument(JSON.parse('{"title":"Example","tables":[],"settings":{"__proto__":{"enabled":true}}}')))
      .toThrow(new LegacyDocumentError("unsafe-member", "$.settings.__proto__"));

    const getter = vi.fn();
    const input = Object.defineProperty({ tables: [] }, "name", { enumerable: true, get: getter });
    expect(() => decodeLegacyDocument(input)).toThrow(new LegacyDocumentError("invalid-value", "$.name"));
    expect(getter).not.toHaveBeenCalled();
  });

  it("creates an empty document and duplicates under a new identity without carrying the previous bindings", () => {
    const empty = createEmptyDiagram({ id: "empty-1", name: "Vacío", database: "postgresql" });
    expect(decodeLegacyDocument(encodeLegacyDocument(empty))).toEqual(empty);
    const source = decodeLegacyDocument({
      ...parseFixture(legacyNumeric),
      id: 42,
      diagramId: "original-1",
      gistId: "historical-gist",
      loadedFromGistId: "historical-source",
    });
    const duplicate = duplicateDiagramDocument(source, { id: "copy-1", name: "Copia" });

    expect(duplicate).toMatchObject({ id: "copy-1", name: "Copia", kind: "diagram" });
    expect(duplicate.metadata).toEqual({ lastModified: null, extras: {} });
    expect(duplicate.content).toEqual(source.content);
    expect(duplicate.content).not.toBe(source.content);
    expect(duplicate.viewport).not.toBe(source.viewport);
    expect(source.metadata.gistId).toBe("historical-gist");
  });
});
