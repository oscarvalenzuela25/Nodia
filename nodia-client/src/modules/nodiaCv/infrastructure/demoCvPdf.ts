import type { Buffer } from "node:buffer";
import { create as readFont, type Font } from "fontkit";
import PDFDocument from "pdfkit";
import sansRegularUrl from "../assets/pdf/DejaVuSans.woff2?url";
import sansBoldUrl from "../assets/pdf/DejaVuSans-Bold.woff2?url";
import serifRegularUrl from "../assets/pdf/DejaVuSerif.woff2?url";
import serifBoldUrl from "../assets/pdf/DejaVuSerif-Bold.woff2?url";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import {
  composeDemoCvPdf, demoCvPdfLimits, DemoCvPdfError,
  type CvPdfBlock, type CvPdfDocument, type CvPdfLanguage,
} from "./demoCvPdfDocument";
import { cvPdfTemplateSchema } from "./generationSchema";
import type { CvPdfDescription, CvPdfTemplate, CvVerifiedBytes } from "./pdfVersions";
import type { ProfileRecord } from "./profileSchema";

export { DemoCvPdfError } from "./demoCvPdfDocument";

const renderer = "nodia-cv/demo-pdfkit-0.21.0/2";
const fontUrls = { sansRegular: sansRegularUrl, sansBold: sansBoldUrl, serifRegular: serifRegularUrl, serifBold: serifBoldUrl };
type FontName = keyof typeof fontUrls;
type DocumentFont = { bytes: Uint8Array<ArrayBuffer>; font: Font };
const fontCache = new Map<FontName, Promise<DocumentFont>>();

const templates = {
  professional: { margin: 36, title: 23, heading: 10.75, body: 10, accent: "#1c1d20", serifTitle: true, serifBody: true, rule: "below" },
  classic: { margin: 35, title: 24, heading: 11.75, body: 10, accent: "#224e62", serifTitle: false, serifBody: false, rule: "below" },
  compact: { margin: 34, title: 22, heading: 11, body: 9.75, accent: "#364558", serifTitle: false, serifBody: false, rule: "none" },
  editorial: { margin: 35, title: 26, heading: 12.25, body: 9.95, accent: "#664b35", serifTitle: true, serifBody: false, rule: "above" },
  contemporary: { margin: 35, title: 24, heading: 11.75, body: 10, accent: "#29477a", serifTitle: false, serifBody: false, rule: "side" },
} as const satisfies Record<CvPdfTemplate, object>;
type Template = typeof templates[CvPdfTemplate];
type KeepTogether = "section" | "entry" | "required";

function affordance(block: CvPdfBlock, template: Template) {
  const heading = block.kind === "section";
  const title = block.kind === "title";
  const centered = title || block.kind === "subtitle" || block.kind === "contact";
  const serif = template.serifBody || (template.serifTitle && (title || heading));
  const bold = title || heading || block.kind === "group";
  const font: FontName = serif ? (bold ? "serifBold" : "serifRegular") : (bold ? "sansBold" : "sansRegular");
  const size = { title: template.title, subtitle: 11, contact: 9.25, section: template.heading, group: template.body + 0.25, body: template.body }[block.kind];
  return {
    heading, centered, font, size: block.trailingDate ? 9.25 : size,
    color: heading || block.url ? template.accent : "#232427",
    before: heading ? 7 : block.kind === "group" ? 3 : 0,
  };
}

function loadFont(name: FontName) {
  const cached = fontCache.get(name);
  if (cached) return cached;
  const loading = (async () => {
    const response = await fetch(fontUrls[name], { credentials: "omit" });
    if (!response.ok) throw new DemoCvPdfError("pdf_render_failed");
    const bytes = new Uint8Array(await response.arrayBuffer());
    // FontKit accepts Uint8Array in the browser; its declaration still names Buffer.
    const font = readFont(bytes as Buffer<ArrayBuffer>);
    if (!("hasGlyphForCodePoint" in font)) throw new DemoCvPdfError("pdf_render_failed");
    return { bytes, font };
  })().catch((error: unknown) => {
    fontCache.delete(name);
    throw error;
  });
  fontCache.set(name, loading);
  return loading;
}

function drawHeadingRule(pdf: PDFKit.PDFDocument, template: Template, y: number, after: boolean) {
  const margin = template.margin;
  if (!after && template.rule === "side") {
    pdf.save().fillColor(template.accent).rect(margin, y + 2, 2, template.heading - 1).fill().restore();
  }
  if ((after && template.rule === "below") || (!after && template.rule === "above")) {
    pdf.save().strokeColor(template.accent).lineWidth(0.5)
      .moveTo(margin, y).lineTo(pdf.page.width - margin, y).stroke().restore();
  }
}

function measureBlock(
  pdf: PDFKit.PDFDocument,
  block: CvPdfBlock,
  style: ReturnType<typeof affordance>,
  template: Template,
  fonts: Map<FontName, DocumentFont>,
) {
  const value = block.bullet ? "• " + block.text : block.text;
  const asset = fonts.get(style.font);
  if (!asset || [...value].some(char => !asset.font.hasGlyphForCodePoint(char.codePointAt(0)!))) {
    throw new DemoCvPdfError("pdf_text_mismatch");
  }
  pdf.font(style.font).fontSize(style.size);
  const leading = style.heading && template.rule === "side" ? 7 : 0;
  const options: PDFKit.Mixins.TextOptions = {
    align: style.centered ? "center" : "left",
    width: pdf.page.width - template.margin * 2 - leading,
    lineGap: 1,
    link: block.url,
    underline: !!block.url,
  };
  const after = block.kind === "title" || style.heading ? 3 : 1.25;
  const height = style.before + pdf.heightOfString(value, options) + after;
  const firstLine = style.before + pdf.currentLineHeight(true);
  return { style, value, leading, options, height, firstLine, after };
}

function renderPages(
  document: CvPdfDocument,
  template: Template,
  styles: ReturnType<typeof affordance>[],
  fonts: Map<FontName, DocumentFont>,
  keep: KeepTogether,
  signal?: AbortSignal,
) {
  const pdf = new PDFDocument({
    size: "A4",
    margin: template.margin,
    lang: document.language,
    compress: false,
    info: { Title: document.blocks[0]?.text, Creator: "Nodia CV" },
    // PDFKit 0.21.0 accepts null to skip loading unregistered standard browser fonts.
    font: null as unknown as PDFKit.PDFDocumentOptions["font"],
  });
  return new Promise<ArrayBuffer>((resolve, reject) => {
    for (const [name, asset] of fonts) pdf.registerFont(name, asset.bytes);

    const { blocks } = document;
    const prepared = blocks.map((block, index) => measureBlock(pdf, block, styles[index], template, fonts));
    const offsets = [0];
    for (const { height } of prepared) offsets.push(offsets.at(-1)! + height);
    const heightOf = (start: number, end: number) => offsets[end] - offsets[start];
    const margin = template.margin;
    const usableHeight = pdf.page.height - margin * 2;
    const chunks: Uint8Array[] = [];
    let size = 0;
    let pages = 1;
    pdf.on("data", (chunk: Uint8Array) => {
      size += chunk.byteLength;
      if (size <= demoCvPdfLimits.bytes) chunks.push(chunk);
    });
    pdf.on("error", () => reject(new DemoCvPdfError("pdf_render_failed")));
    pdf.on("end", () => {
      if (size > demoCvPdfLimits.bytes) {
        reject(new DemoCvPdfError("pdf_limits"));
        return;
      }
      const pdfBytes = new Uint8Array(size);
      let cursor = 0;
      for (const chunk of chunks) {
        pdfBytes.set(chunk, cursor);
        cursor += chunk.byteLength;
      }
      resolve(pdfBytes.buffer);
    });
    pdf.on("pageAdded", () => {
      pages += 1;
      if (pages > demoCvPdfLimits.pages) throw new DemoCvPdfError("pdf_limits");
    });

    for (let start = 0; start < blocks.length;) {
      signal?.throwIfAborted();
      const section = blocks[start].kind === "section";
      let end = start + 1;
      while (end < blocks.length && blocks[end - 1].keepWithNext) end++;
      if (keep !== "required") {
        const entry = section ? start + 1 : start;
        if (blocks[entry]?.kind === "group") {
          let afterEntry = entry + 1;
          while (afterEntry < blocks.length && blocks[afterEntry].kind !== "group" &&
            blocks[afterEntry].kind !== "section") afterEntry++;
          if (heightOf(start, afterEntry) <= usableHeight) end = Math.max(end, afterEntry);
        }
        if (section && keep === "section") {
          let afterSection = start + 1;
          while (afterSection < blocks.length && blocks[afterSection].kind !== "section") afterSection++;
          if (heightOf(start, afterSection) <= usableHeight) end = Math.max(end, afterSection);
        }
      }

      const height = heightOf(start, end);
      // An oversized paragraph continues on the next page. Reserve its first
      // line with the heading to avoid a heading alone at the page bottom.
      const required = height <= usableHeight ? height :
        Math.min(heightOf(start, end - 1) + prepared[end - 1].firstLine, usableHeight);
      if (pdf.y > margin && pdf.y + required > pdf.page.height - margin) pdf.addPage();
      for (const { style, value, leading, options, after } of prepared.slice(start, end)) {
        pdf.font(style.font).fontSize(style.size).fillColor(style.color);
        pdf.y += style.before;
        if (style.heading) drawHeadingRule(pdf, template, pdf.y, false);
        pdf.text(value, margin + leading, pdf.y, options);
        if (style.heading) drawHeadingRule(pdf, template, pdf.y, true);
        pdf.y += after;
      }
      start = end;
    }
    pdf.end();
  }).finally(() => {
    // PDFKit's bundled browser stream does not implement Node's destroy method.
    pdf.destroy?.();
  });
}

async function renderPdf(document: CvPdfDocument, template: Template, signal?: AbortSignal) {
  const styles = document.blocks.map(block => affordance(block, template));
  const names = new Set(styles.map(style => style.font));
  const fonts = new Map(await Promise.all([...names].map(async name => [name, await loadFont(name)] as const)));
  for (const keep of ["section", "entry"] as const) {
    signal?.throwIfAborted();
    try {
      return await renderPages(document, template, styles, fonts, keep, signal);
    } catch (error) {
      if (!(error instanceof DemoCvPdfError) || error.code !== "pdf_limits") throw error;
    }
  }
  signal?.throwIfAborted();
  return renderPages(document, template, styles, fonts, "required", signal);
}

async function readPdf(buffer: ArrayBuffer, signal?: AbortSignal) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  signal?.throwIfAborted();
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({
    data: new Uint8Array(buffer.slice(0)),
    stopAtErrors: true,
    useWorkerFetch: false,
    useWasm: false,
  });
  const abort = () => { void task.destroy().catch(() => undefined); };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages < 1 || pdf.numPages > demoCvPdfLimits.pages) throw new DemoCvPdfError("pdf_limits");
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      signal?.throwIfAborted();
      const page = await pdf.getPage(pageNumber);
      const { items } = await page.getTextContent();
      pages.push(items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("").trim());
    }
    return { text: pages.join("\n\n"), pages: pdf.numPages };
  } catch (error) {
    signal?.throwIfAborted();
    throw error instanceof DemoCvPdfError ? error : new DemoCvPdfError("pdf_read_failed");
  } finally {
    signal?.removeEventListener("abort", abort);
    await task.destroy().catch(() => undefined);
  }
}

function comparable(value: string) {
  return value.normalize("NFC").replace(/\s/gu, "");
}

export async function generateDemoCvPdf(
  profile: ProfileRecord,
  { language, template, signal, document: edited }: {
    language: CvPdfLanguage; template: CvPdfTemplate; signal?: AbortSignal; document?: CvPdfDocument;
  },
): Promise<{ description: CvPdfDescription; bytes: CvVerifiedBytes }> {
  signal?.throwIfAborted();
  if (!cvPdfTemplateSchema.safeParse(template).success || (language !== "es" && language !== "en")) {
    throw new DemoCvPdfError("pdf_render_failed");
  }
  const document = edited ?? composeDemoCvPdf(profile, language, template);
  const buffer = await renderPdf(document, templates[template], signal);
  const read = await readPdf(buffer, signal);
  signal?.throwIfAborted();
  if (!read.text.trim()) throw new DemoCvPdfError("pdf_no_text");
  const expected = document.blocks.map(block => block.bullet ? "• " + block.text : block.text).join("\n");
  if (comparable(read.text) !== comparable(expected)) throw new DemoCvPdfError("pdf_text_mismatch");
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  signal?.throwIfAborted();
  const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return {
    description: {
      format: "a4", renderer, sha256, page_count: read.pages, extracted_text: read.text,
      missing_contact: document.missing_contact,
    },
    bytes: { buffer, sha256 },
  };
}
