import { expect, it } from "vitest";
import { generateDiagramVisual } from "../../../modules/formats/visual";
import { createDiagramSvg } from "../../../modules/formats/visual/diagramSvg";
import { pdfFromJpeg } from "../../../modules/formats/visual/pdf";
import { visualPixelSize } from "../../../modules/formats/visual/size";
import type { VisualOptions } from "../../../modules/formats/visual";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import type { DiagramDocument, DiagramField, DiagramTable } from "../../../modules/library/domain/document";

const field: DiagramField = {
  id: 1, name: "account_id", type: "BIGINT", primary: false, increment: false, notNull: true, unique: false,
  default: "", check: "", comment: "",
};
const orders: DiagramTable = {
  id: 1, name: "orders & stock", x: -240, y: 60, color: "", comment: "",
  fields: [field, { ...field, id: "1", name: "tenant_id", type: "VARCHAR", size: 48 }], indices: [],
};
const accounts: DiagramTable = {
  ...orders, id: "1", name: "accounts", x: 1900, y: -610, collapsed: true,
  fields: [
    { ...field, name: "account_key", primary: true }, { ...field, id: "1", name: "tenant_key" },
    { ...field, id: 2, name: "unlinked_account_field" },
  ],
};
const blank = createEmptyDiagram({ id: "visual-fixture", name: "ملف & <diagram> 💡\u0000", database: "postgresql" });
const document: DiagramDocument = {
  ...blank,
  content: {
    ...blank.content,
    tables: [orders, accounts, { ...orders, id: 3, name: "hidden sample", x: 80000, hidden: true }],
    relationships: [{
      id: 1, name: "order account", startTableId: 1, endTableId: "1",
      fields: [{ startFieldId: 1, endFieldId: 1 }, { startFieldId: "1", endFieldId: "1" }],
      cardinality: "many_to_one", updateConstraint: "no_action", deleteConstraint: "no_action",
    }],
    notes: [{ id: 1, title: "Review", content: "Text <column> & example", color: "", x: -500, y: -300, width: 260, height: 130 }],
    areas: [{ id: 1, name: "Subscriptions", color: "", x: 150, y: -290, width: 440, height: 920 }],
    views: [{ id: 1, name: "Latest orders", color: "", x: 270, y: 660, baseTableId: 1, columns: [], joins: [], conditions: [] }],
  },
};
const options: VisualOptions = {
  background: "#151522", paper: "#25283a", text: "#f6f8ff", muted: "#b7c0d9", primary: "#93b5ff",
  divider: "rgba(255, 255, 255, 0.16)", connector: "orthogonal",
};

it("renders the complete visible scene and composite connector independently of the current viewport", async () => {
  const { xml, bounds } = createDiagramSvg(document, options, 1);
  const moved = { ...document, viewport: { pan: { x: 50000, y: -50000 }, zoom: 0.25 } };
  expect(createDiagramSvg(moved, options, 1).xml).toBe(xml);
  expect((await generateDiagramVisual(moved, "svg", options)).type).toBe("image/svg+xml");
  expect(bounds.x).toBeLessThan(-500);
  expect(bounds.y).toBeLessThan(-610);
  expect(bounds.x + bounds.width).toBeGreaterThan(2120);
  expect(bounds.x + bounds.width).toBeLessThan(80000);

  const svg = new DOMParser().parseFromString(xml, "image/svg+xml");
  expect(svg.querySelector("parsererror")).toBeNull();
  expect(svg.documentElement.firstElementChild?.textContent).toBe("ملف & <diagram> 💡\ufffd");
  expect(svg.querySelector("[data-entity=note] desc")?.textContent).toBe("Text <column> & example");
  expect(svg.querySelector("[data-entity=area] title")?.textContent).toBe("Subscriptions");
  expect(svg.querySelector("[data-entity=view] title")?.textContent).toBe("Latest orders");
  expect(svg.querySelectorAll("[data-entity=table]")).toHaveLength(2);
  expect([...svg.querySelectorAll("[data-entity=table] text")].some((node) => node.textContent === "VARCHAR(48)")).toBe(true);
  const path = svg.querySelector("[data-entity=relationship] path")?.getAttribute("d");
  expect(path?.match(/M /g)).toHaveLength(5);
  expect(path).toContain(" H ");
  expect(xml).toContain("account_key");
  expect(xml).not.toContain("unlinked_account_field");
  expect([...svg.querySelectorAll("[data-entity=relationship] text")].map(({ textContent }) => textContent))
    .toEqual(["n", "1", "order account"]);
  expect(xml).toContain(options.divider);
  expect(svg.querySelector("image, script, foreignObject, [href]")).toBeNull();
});

it("honors appearance controls and keeps resource references out of SVG paint", () => {
  const { xml } = createDiagramSvg(document, {
    ...options, muted: "url(#untrusted)", showDataTypes: false, showCardinality: false, showRelationshipLabels: false,
    labels: { viewSummary: () => "Localized view summary" }, direction: "rtl",
  }, 1);
  const svg = new DOMParser().parseFromString(xml, "image/svg+xml");
  const wire = svg.querySelector("[data-entity=relationship]");
  expect(wire?.querySelectorAll("path")).toHaveLength(1);
  expect(wire?.querySelector("text")).toBeNull();
  expect(wire?.querySelector("path")?.getAttribute("stroke")).toBe("#526076");
  expect(svg.querySelector("[data-entity=view]")?.textContent).toContain("Localized view summary");
  expect(xml).not.toContain("BIGINT");
  expect(xml).not.toContain("url(");
});

it("caps large exports by side and area while preserving ordinary raster scale", () => {
  expect(visualPixelSize({ width: 420, height: 300 }, 2)).toEqual({ width: 840, height: 600 });
  expect(visualPixelSize({ width: 24000, height: 12000 }, 2)).toEqual({ width: 4096, height: 2048 });
  const { width, height } = visualPixelSize({ width: 25000, height: 25000 }, 2);
  expect(width).toBe(height);
  expect(width * height).toBeLessThanOrEqual(8 * 1024 * 1024);
});

function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

it("indexes PDF objects by byte offset across a binary image stream", async () => {
  const bytes = new Uint8Array([0xff, 0xd8, 0x00, 0xcd, 0xff, 0xd9]);
  const pdf = pdfFromJpeg(new Blob([bytes], { type: "image/jpeg" }), { width: 120, height: 64 }, { width: 60, height: 32 });
  expect(pdf.type).toBe("application/pdf");
  const file = await readBytes(pdf);
  const text = new TextDecoder("windows-1252").decode(file);
  const journal = Number(text.match(/startxref\n(\d+)\n/)?.[1]);
  expect(text.slice(journal)).toMatch(/^xref\n0 6\n/);
  const index = [...text.slice(journal).matchAll(/^(\d{10}) 00000 n $/gm)];
  expect(index).toHaveLength(5);
  for (const [number, entry] of index.entries()) {
    expect(text.slice(Number(entry[1]))).toMatch(new RegExp(`^${number + 1} 0 obj`));
  }
  expect(text).toContain("/MediaBox [0 0 45.00 24.00]");
  const stream = text.indexOf("stream\n", Number(index[3][1])) + "stream\n".length;
  expect(file.slice(stream, stream + bytes.length)).toEqual(bytes);
});
