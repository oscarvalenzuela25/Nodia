// @vitest-environment node
/// <reference types="node" />

import { readFileSync } from "node:fs";
import { TextReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { IDBFactory } from "fake-indexeddb";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  restoreTransfer,
  reviewTransfer,
  type ConflictChoice,
  type TransferFile,
} from "../../modules/library/application/transfer";
import type { DiagramDocument, LegacyJsonObject } from "../../modules/library/domain/document";
import { createIndexedDbDiagramRepository } from "../../modules/library/infrastructure/indexedDbDiagramRepository";
import { readTransferFile, writeLegacyBackup } from "../../modules/library/legacy/backupArchive";

// The shared test setup clears browser storage. These tests use native Blob and structured clone.
vi.stubGlobal("localStorage", { clear: () => undefined });

const fixtureDirectory = new URL("../../../../ops/lab/nodia-db/", import.meta.url);
const folderFile = "folder/Levantamiento de campo.json";
const ddbFile = "drawdb-numeric.ddb";
const invalidDdbFile = "drawdb-missing-field-id.ddb";
const diagramPath = "diagrams/Levantamiento de campo(41).json";
const historicalPath = "diagrams/Muestras antiguas(42).json";
const templatePath = "templates/Revisión de sitio(7).json";
const diagramId = "a7f84031-db86-43ab-9d51-9095f060095c";
const templateId = "ec19309b-48fc-4b90-a429-09d157166d02";
const keepName = (name: string) => name;
const defaultChoices = new Map<string, ConflictChoice>();

function fixtureText(path: string): string {
  return readFileSync(new URL(path, fixtureDirectory), "utf8");
}

function fixtureJson(path: string): LegacyJsonObject {
  return JSON.parse(fixtureText(path)) as LegacyJsonObject;
}

async function storedZip(entries: ReadonlyArray<readonly [path: string, content: string]>): Promise<File> {
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    level: 0, useWebWorkers: false, extendedTimestamp: false,
    lastModDate: new Date(2026, 11, 11, 12, 0, 0),
  });
  for (const [path, content] of entries) await writer.add(path, new TextReader(content));
  return new File([await writer.close()], "fixture.zip");
}

function legacyZip(renamedHistoricalPath = historicalPath): Promise<File> {
  // Model the legacy backup writer using the small DB-00 source fixtures.
  const { references, areas, ...folder } = fixtureJson(folderFile);
  const historical = fixtureJson(ddbFile);
  if (!Array.isArray(historical.tables)) throw new Error("DB-00 historical fixture has no tables");

  return storedZip([
    [diagramPath, JSON.stringify({
      ...folder,
      id: 41,
      diagramId,
      relationships: references,
      subjectAreas: areas,
      gistId: "",
      loadedFromGistId: "",
    })],
    [renamedHistoricalPath, JSON.stringify({
      id: 42,
      name: historical.title,
      lastModified: "2026-12-11T11:00:00.000Z",
      tables: historical.tables,
      relationships: historical.relationships,
      notes: historical.notes,
      subjectAreas: historical.subjectAreas,
      pan: { x: 0, y: 0 },
      zoom: 1,
    })],
    [templatePath, JSON.stringify({
      id: 7,
      templateId,
      title: "Revisión de sitio",
      custom: 1,
      database: "generic",
      tables: historical.tables.slice(0, 1),
      relationships: [],
      notes: [],
      subjectAreas: [],
    })],
  ]);
}

function diagramAt(transfer: TransferFile, path: string): DiagramDocument {
  const entry = transfer.entries.find((item) => item.path === path);
  if (!entry || !("document" in entry)) throw new Error("Fixture entry missing or invalid: " + path);
  return entry.document;
}

function repositoryPair() {
  const indexedDB = new IDBFactory();
  return {
    first: createIndexedDbDiagramRepository({ indexedDB }),
    second: createIndexedDbDiagramRepository({ indexedDB }),
  };
}

describe("backup transfer", () => {
  let legacy: TransferFile;

  beforeAll(async () => {
    legacy = await readTransferFile(await legacyZip());
  });

  it("restores two diagrams and a custom template, then reopens an exported ZIP on a fresh library", async () => {
    const { first } = repositoryPair();
    const diagram = diagramAt(legacy, diagramPath);
    const historical = diagramAt(legacy, historicalPath);
    const template = diagramAt(legacy, templatePath);
    expect(legacy.entries).toHaveLength(3);
    expect(diagram).toMatchObject({
      id: diagramId,
      kind: "diagram",
      metadata: { legacyLocalId: 41, lastModified: "2026-12-11T11:08:00.000Z" },
      viewport: { pan: { x: -120, y: 44 }, zoom: 0.85 },
    });
    expect(diagram.content.tables).toHaveLength(2);
    expect(diagram.content.tables.flatMap(({ fields }) => fields)).toHaveLength(7);
    expect(diagram.content.relationships[0].fields).toEqual([
      { startFieldId: "sample-sector", endFieldId: "relay-sector" },
      { startFieldId: "sample-relay", endFieldId: "relay-id" },
    ]);
    expect(historical).toMatchObject({
      kind: "diagram", database: "generic", metadata: { legacyLocalId: 42 },
    });
    expect(historical.content.tables.map(({ id }) => id)).toEqual([10, 20]);
    expect(historical.content.relationships[0].fields).toMatchObject([{ startFieldId: 1, endFieldId: 0 }]);
    const renamedPath = "diagrams/renamed(42).json";
    const renamedBackup = await readTransferFile(await legacyZip(renamedPath));
    expect(diagramAt(renamedBackup, renamedPath).id).toBe(historical.id);
    expect(template).toMatchObject({
      id: templateId, kind: "template", name: "Revisión de sitio",
      metadata: { legacyLocalId: 7, custom: 1 },
      viewport: { pan: { x: 0, y: 0 }, zoom: 1, fitOnOpen: true },
    });
    expect(template.content.tables).toHaveLength(1);

    const preview = await reviewTransfer(first, legacy);
    expect(preview.entries.map(({ status }) => status)).toEqual(["new", "new", "new"]);
    const restored = await restoreTransfer(first, preview, defaultChoices, keepName);
    expect(restored.receipt.entries.map(({ outcome }) => outcome)).toEqual(["imported", "imported", "imported"]);

    const saved = (await first.readAll()).map(({ document }) => document);
    expect(saved).toHaveLength(3);
    const exported = await writeLegacyBackup(saved);
    const reopened = await readTransferFile(new File([exported], "round-trip.zip"));
    expect(reopened.entries).toHaveLength(3);

    const { first: destination } = repositoryPair();
    await restoreTransfer(destination, await reviewTransfer(destination, reopened), defaultChoices, keepName);
    expect((await destination.readAll()).map(({ document }) => document)).toEqual(saved);
  });

  it("preserves the local original on copy, applies replacement and replays the exact receipt once", async () => {
    const { first, second } = repositoryPair();
    const incoming = diagramAt(legacy, diagramPath);
    const historical = diagramAt(legacy, historicalPath);
    const original = await first.save({ ...incoming, name: "Local field survey" }, null);
    const beforeReplace = await first.save({ ...historical, name: "Local old samples" }, null);
    const preview = await reviewTransfer(first, legacy);
    expect(preview.entries.map(({ status }) => status)).toEqual(["conflict", "conflict", "new"]);
    const decisions = new Map<string, ConflictChoice>([[diagramPath, "copy"], [historicalPath, "replace"]]);
    const makeCopyName = vi.fn((name: string) => name + " copy");

    const restored = await restoreTransfer(first, preview, decisions, makeCopyName);
    expect(restored.replayed).toBe(false);
    expect(restored.receipt.entries.map(({ outcome }) => outcome)).toEqual(["copied", "replaced", "imported"]);
    const copy = restored.receipt.entries[0].address;
    if (!copy) throw new Error("Copy missing from receipt");
    expect(copy.id).not.toBe(incoming.id);
    expect(await second.open(incoming)).toEqual(original);
    expect((await second.open(copy)).document).toMatchObject({
      name: incoming.name + " copy", content: incoming.content, viewport: incoming.viewport,
    });
    const replacement = await second.open(historical);
    expect(replacement.document).toEqual(historical);
    expect(replacement.revision).not.toBe(beforeReplace.revision);

    const replay = await restoreTransfer(second, preview, decisions, makeCopyName);
    expect(replay).toEqual({ receipt: restored.receipt, replayed: true });
    expect(makeCopyName).toHaveBeenCalledTimes(1);
    expect(await first.readAll()).toHaveLength(4);
    expect(await first.open(historical)).toEqual(replacement);
  });

  it("rejects a stale review when an unchanged row was edited in another tab", async () => {
    const { first, second } = repositoryPair();
    const incoming = diagramAt(legacy, diagramPath);
    const historical = diagramAt(legacy, historicalPath);
    const unchanged = await first.save(incoming, null);
    const replaceable = await first.save({ ...historical, name: "Original local samples" }, null);
    const preview = await reviewTransfer(first, legacy);
    expect(preview.entries.map(({ status }) => status)).toEqual(["same", "conflict", "new"]);

    const finalEdit = await second.save({ ...incoming, name: "New local edit" }, unchanged.revision);
    const decisions = new Map<string, ConflictChoice>([[historicalPath, "replace"]]);
    await expect(restoreTransfer(first, preview, decisions, keepName)).rejects.toMatchObject({ code: "conflict" });

    expect(await second.open(incoming)).toEqual(finalEdit);
    expect(await second.open(historical)).toEqual(replaceable);
    await expect(second.open({ kind: "template", id: templateId })).rejects.toMatchObject({ code: "not-found" });
  });

  it("imports standalone JSON and DDB and coalesces equivalent folder aliases", async () => {
    const { first } = repositoryPair();
    const folder = fixtureJson(folderFile);
    const folderTransfer = await readTransferFile(new File([fixtureText(folderFile)], "folder.json"));
    const numericTransfer = await readTransferFile(new File([fixtureText(ddbFile)], ddbFile));
    const folderDocument = diagramAt(folderTransfer, "folder.json");
    const numeric = diagramAt(numericTransfer, ddbFile);

    expect(numeric.content.tables.map(({ fields }) => fields.map(({ id }) => id))).toEqual([[0], [0, 1]]);
    for (const input of [folderTransfer, numericTransfer]) {
      const restored = await restoreTransfer(first, await reviewTransfer(first, input), defaultChoices, keepName);
      expect(restored.receipt.entries).toMatchObject([{ outcome: "imported" }]);
    }

    const alternate = { ...folder, relationships: folder.references, subjectAreas: folder.areas, title: folder.name };
    const aliases = await readTransferFile(new File([JSON.stringify(alternate)], "aliases.json"));
    const preview = await reviewTransfer(first, aliases);
    expect(diagramAt(aliases, "aliases.json")).toEqual(folderDocument);
    expect(preview.entries).toMatchObject([{ status: "same" }]);
    const matched = await restoreTransfer(first, preview, defaultChoices, keepName);
    expect(matched.receipt.entries).toMatchObject([{ outcome: "unchanged" }]);
    expect(await first.readAll()).toHaveLength(2);
  });

  it("reports individual malformed documents and leaves other entries available for restoration", async () => {
    const { first } = repositoryPair();
    const folder = fixtureJson(folderFile);
    const archive = await storedZip([
      ["diagrams/valid.json", fixtureText(folderFile)],
      ["diagrams/no-field-id.ddb", fixtureText(invalidDdbFile)],
      ["diagrams/invalid-json.json", "{invalid"],
      ["diagrams/conflicting-aliases.json", JSON.stringify({ ...folder, relationships: [] })],
      ["README.txt", "Legacy notes about this backup"],
    ]);
    const parsed = await readTransferFile(archive);
    expect(parsed.entries).toMatchObject([
      { path: "diagrams/valid.json", document: { kind: "diagram" } },
      { issue: "invalid_document", detail: "$.tables[1].fields[1].id" },
      { issue: "invalid_document" },
      { issue: "invalid_document", detail: "$.relationships" },
      { issue: "unsupported_entry" },
    ]);
    const preview = await reviewTransfer(first, parsed);
    expect(preview.entries.map(({ status }) => status)).toEqual(["new", "invalid", "invalid", "invalid", "invalid"]);
    const restored = await restoreTransfer(first, preview, defaultChoices, keepName);
    expect(restored.receipt.entries.map(({ outcome }) => outcome)).toEqual(["imported", "invalid", "invalid", "invalid", "invalid"]);
    expect((await first.readAll()).map(({ document }) => document)).toEqual([diagramAt(parsed, "diagrams/valid.json")]);
  });

  it("rejects non-ZIP content and a truncated ZIP", async () => {
    await expect(readTransferFile(new File([fixtureText(folderFile)], "broken.zip")))
      .rejects.toMatchObject({ code: "invalid" });
    const archive = await legacyZip();
    const truncated = archive.slice(0, archive.size - 12);
    await expect(readTransferFile(new File([truncated], "truncated.zip")))
      .rejects.toMatchObject({ code: "invalid" });
  });
});
