import type { Nodes, PhrasingContent, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import type { CvPdfTemplate } from "./pdfVersions";
import { demoCvPdfLimits, DemoCvPdfError, type CvPdfBlock, type CvPdfDocument, type CvPdfLanguage } from "./demoCvPdfDocument";

const prefixes = { title: "# ", subtitle: "", contact: "", section: "## ", group: "### ", body: "" };
const escaped = /[\\*_[\]<>#\x60]/gu;

function markdownText(value: string) {
  return value.replace(escaped, "\\$&")
    .replace(/^([+.-])/u, "\\$1")
    .replace(/^(\d{1,9})([.)])(?=\s)/u, "$1\\$2");
}

export function demoCvMarkdown(document: CvPdfDocument) {
  return document.blocks.map(block => {
    const text = markdownText(block.text);
    const content = block.url ? "[" + text + "](<" + block.url + ">)" : text;
    if (block.kind === "subtitle") return "**" + content + "**";
    return (block.bullet ? "- " : prefixes[block.kind]) + content;
  }).join("\n\n");
}

export function normalizeDemoCvMarkdown(value: string) {
  const markdown = value.replace(/\r\n?/gu, "\n").normalize("NFC").trim();
  if (!markdown || markdown.length > 36_000 ||
      new TextEncoder().encode(markdown).byteLength > 96_000 ||
      /[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(markdown.replace(/[\n\t]/gu, ""))) {
    throw new DemoCvPdfError("invalid_cv_markdown");
  }
  return markdown;
}

function textOf(node: Nodes): string {
  if (node.type === "html") return "";
  if (node.type === "break") return " ";
  if ("value" in node) return node.value;
  if ("children" in node) return node.children.map(textOf).join("");
  return "alt" in node ? node.alt ?? "" : "";
}

function linkOf(inline: readonly PhrasingContent[]) {
  const node = inline.length === 1 ? inline[0] : undefined;
  const value = node?.type === "link" ? node.url : undefined;
  if (!value || value.length > 2048 || !/^https?:\/\//iu.test(value)) return undefined;
  try {
    const url = new URL(value);
    return !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function hasContact(block: CvPdfBlock) {
  return block.kind === "contact" && Boolean(
    block.url || /[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9][0-9 .()-]{6,}/u.test(block.text),
  );
}

export function demoCvMarkdownDocument(markdown: string, language: CvPdfLanguage, template: CvPdfTemplate): CvPdfDocument {
  const nodes = fromMarkdown(markdown).children;
  const blocks: CvPdfBlock[] = [];
  let header = true;
  function push(requested: CvPdfBlock["kind"], text: string, url?: string, bullet = false) {
    const normalized = text.normalize("NFC").replace(/\s+/gu, " ").trim();
    if (!normalized) return;
    const kind = blocks.length ? requested : "title";
    blocks.push({
      kind,
      text: kind === "section" && template === "professional" ? normalized.toLocaleUpperCase(language) : normalized,
      url,
      bullet: kind === "body" && bullet,
      keepWithNext: kind === "title" || kind === "subtitle" || kind === "section" || kind === "group",
    });
  }

  function append(node: RootContent, bullet = false) {
    switch (node.type) {
      case "heading": {
        const kind = node.depth <= 2 ? "section" : "group";
        if (blocks.length) header = false;
        push(kind, textOf(node), linkOf(node.children));
        return;
      }
      case "paragraph": {
        const strong = node.children.length === 1 && node.children[0].type === "strong" ? node.children[0] : null;
        const kind = header && !bullet ? (strong ? "subtitle" : "contact") : "body";
        push(kind, textOf(node), linkOf(strong?.children ?? node.children), bullet);
        return;
      }
      case "list":
        for (const listItem of node.children) {
          for (const child of listItem.children) append(child, true);
        }
        return;
      case "blockquote":
        for (const child of node.children) append(child, bullet);
        return;
      case "code":
        push("body", node.value, undefined, bullet);
        return;
    }
  }

  for (const node of nodes) append(node);
  if (!blocks.length) throw new DemoCvPdfError("invalid_cv_markdown");
  if (blocks.length > demoCvPdfLimits.blocks ||
      blocks.reduce((total, block) => total + block.text.length, 0) > demoCvPdfLimits.textUnits) {
    throw new DemoCvPdfError("pdf_limits");
  }
  return { language, blocks, missing_contact: !blocks.some(hasContact) };
}
