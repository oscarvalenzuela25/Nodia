import { readFileSync } from 'node:fs';
import { create as readFont, type Font } from 'fontkit';
import PDFDocument from 'pdfkit';
import {
  CV_PDF_LIMITS,
  CvPdfError,
  cvPdfCapacity,
  isCvPdfTemplate,
  type CvPdfBlock,
  type CvPdfBlockKind,
  type CvPdfDocument,
  type CvPdfTemplate,
} from './nodia-cv-pdf-contract.js';

export const CV_A4_WIDTH = 595.28;
export const CV_A4_HEIGHT = 841.89;

type Style = {
  size: number;
  height: number;
  color: string;
  after: number;
  bold?: true;
  before?: number;
  font?: 'SerifRegular' | 'SerifBold' | 'Regular' | 'Bold';
  marker?: 'rule' | 'bar' | 'underline' | 'bullet';
};

interface TemplateLayout {
  margin: number;
  styles: Record<CvPdfBlockKind, Style>;
  date?: Style;
  topRule?: string;
}

const letter: TemplateLayout = {
  margin: 48,
  styles: {
    title: { size: 24, height: 32, color: '#172438', after: 2, bold: true },
    subtitle: { size: 12, height: 17, color: '#36516f', after: 5 },
    contact: { size: 9.5, height: 14, color: '#42546a', after: 3 },
    section: {
      size: 14,
      height: 21,
      color: '#36516f',
      before: 10,
      after: 3,
      bold: true,
    },
    group: {
      size: 11,
      height: 16,
      color: '#172438',
      before: 4,
      after: 2,
      bold: true,
    },
    body: { size: 10.5, height: 15, color: '#223244', after: 3 },
  },
};

const layouts: Record<CvPdfTemplate, TemplateLayout> = {
  professional: {
    margin: 36,
    date: {
      size: 9.5,
      height: 12,
      color: '#4b4b4b',
      after: 1.5,
      font: 'SerifRegular',
    },
    styles: {
      title: {
        size: 23,
        height: 28,
        color: '#1c1d20',
        after: 2,
        font: 'SerifBold',
      },
      subtitle: {
        size: 11,
        height: 14,
        color: '#333538',
        after: 3,
        font: 'SerifRegular',
      },
      contact: {
        size: 9.5,
        height: 12,
        color: '#4b4b4b',
        after: 1,
        font: 'SerifRegular',
      },
      section: {
        size: 10.75,
        height: 14,
        color: '#1c1d20',
        before: 8,
        after: 3,
        font: 'SerifBold',
        marker: 'underline',
      },
      group: {
        size: 10.25,
        height: 13,
        color: '#1c1d20',
        before: 3.5,
        after: 1.25,
        font: 'SerifBold',
      },
      body: {
        size: 10,
        height: 12.65,
        color: '#232427',
        after: 1.15,
        font: 'SerifRegular',
      },
    },
  },
  classic: {
    margin: 35,
    date: { size: 9.4, height: 12, color: '#435968', after: 1.5 },
    styles: {
      title: { size: 24, height: 29, color: '#192b38', after: 2, bold: true },
      subtitle: {
        size: 11.2,
        height: 14.5,
        color: '#224e62',
        after: 3,
        bold: true,
      },
      contact: { size: 9.4, height: 12, color: '#435968', after: 1 },
      section: {
        size: 11.75,
        height: 15,
        color: '#224e62',
        before: 8,
        after: 3,
        bold: true,
        marker: 'underline',
      },
      group: {
        size: 10.25,
        height: 13,
        color: '#192b38',
        before: 3.5,
        after: 1.25,
        bold: true,
      },
      body: { size: 10, height: 12.35, color: '#202d36', after: 1.1 },
    },
  },
  compact: {
    margin: 34,
    date: { size: 9.25, height: 11.75, color: '#455265', after: 1.25 },
    styles: {
      title: { size: 22, height: 27, color: '#1c2838', after: 1.5, bold: true },
      subtitle: {
        size: 10.75,
        height: 13.5,
        color: '#364558',
        after: 2.5,
        bold: true,
      },
      contact: { size: 9.25, height: 11.75, color: '#455265', after: 1 },
      section: {
        size: 11,
        height: 14,
        color: '#364558',
        before: 7,
        after: 2,
        bold: true,
      },
      group: {
        size: 10.1,
        height: 13,
        color: '#1c2838',
        before: 3,
        after: 1.25,
        bold: true,
      },
      body: { size: 9.75, height: 12.75, color: '#263548', after: 1.25 },
    },
  },
  editorial: {
    margin: 35,
    date: { size: 9.4, height: 12, color: '#594c40', after: 1.5 },
    styles: {
      title: {
        size: 26,
        height: 31,
        color: '#342a23',
        after: 2,
        font: 'SerifBold',
      },
      subtitle: {
        size: 11.2,
        height: 14.5,
        color: '#664b35',
        after: 3,
        bold: true,
      },
      contact: { size: 9.4, height: 12, color: '#594c40', after: 1 },
      section: {
        size: 12.25,
        height: 15,
        color: '#664b35',
        before: 8,
        after: 3,
        font: 'SerifBold',
        marker: 'rule',
      },
      group: {
        size: 10.25,
        height: 13,
        color: '#342a23',
        before: 3.25,
        after: 1,
        bold: true,
      },
      body: { size: 9.95, height: 12.25, color: '#332e2a', after: 1 },
    },
  },
  contemporary: {
    margin: 35,
    topRule: '#29477a',
    date: { size: 9.4, height: 12, color: '#435371', after: 1.5 },
    styles: {
      title: {
        size: 24,
        height: 29,
        color: '#29477a',
        after: 2,
        bold: true,
      },
      subtitle: {
        size: 11.2,
        height: 14.5,
        color: '#293956',
        after: 3,
        bold: true,
      },
      contact: { size: 9.4, height: 12, color: '#435371', after: 1 },
      section: {
        size: 11.75,
        height: 15,
        color: '#29477a',
        before: 8,
        after: 3,
        bold: true,
        marker: 'bar',
      },
      group: {
        size: 10.25,
        height: 13,
        color: '#293956',
        before: 3.5,
        after: 1.25,
        bold: true,
      },
      body: { size: 10, height: 12.35, color: '#253147', after: 1.1 },
    },
  },
};

interface WrappedLine {
  text: string;
  separator: ' ' | '';
}

interface CvPdfPageText extends WrappedLine {
  block: number;
  left: number;
  style: Style;
  url?: string;
}

export interface CvPdfPageLine extends CvPdfPageText {
  top: number;
  marker?: Style['marker'];
  inline?: CvPdfPageText[];
}

export interface CvPdfLayout {
  margin: number;
  pages: CvPdfPageLine[][];
}

interface MeasuredLine extends WrappedLine {
  left: number;
  width: number;
}

interface PreparedBlock {
  height: number;
  lines: MeasuredLine[];
  style: Style;
  inline: boolean;
}

type PageRange = { start: number; end: number };
type KeepTogether = 'section' | 'entry' | 'required';

function pageRanges(
  blocks: CvPdfBlock[],
  prepared: PreparedBlock[],
  usableHeight: number,
  maximumPages: number,
  keep: KeepTogether,
): PageRange[] | null {
  const offsets = [0];
  for (const { height } of prepared) offsets.push(offsets.at(-1)! + height);
  const heightOf = (start: number, end: number) => offsets[end] - offsets[start];
  const pages: PageRange[] = [];
  let first = 0;

  for (let start = 0; start < blocks.length;) {
    const section = blocks[start].kind === 'section';
    let end = start + 1;
    while (end < blocks.length && blocks[end - 1].keepWithNext) end++;

    if (keep !== 'required') {
      const entry = section ? start + 1 : start;
      if (blocks[entry]?.startsEntry) {
        let afterEntry = entry + 1;
        while (
          afterEntry < blocks.length &&
          blocks[afterEntry].kind !== 'section' &&
          !blocks[afterEntry].startsEntry
        )
          afterEntry++;
        if (heightOf(start, afterEntry) <= usableHeight)
          end = Math.max(end, afterEntry);
      }
      if (keep === 'section' && section) {
        let afterSection = start + 1;
        while (
          afterSection < blocks.length &&
          blocks[afterSection].kind !== 'section'
        )
          afterSection++;
        if (heightOf(start, afterSection) <= usableHeight)
          end = Math.max(end, afterSection);
      }
    }

    if (heightOf(start, end) > usableHeight) return null;
    if (heightOf(first, end) > usableHeight) {
      if (pages.length + 1 >= maximumPages) return null;
      pages.push({ start: first, end: start });
      first = start;
    }
    start = end;
  }
  return [...pages, { start: first, end: blocks.length }];
}

const segmenter = new Intl.Segmenter();
function wrapText(
  text: string,
  measure: (text: string) => number,
  maximumWidth: number,
  maximumLines: number,
): WrappedLine[] {
  const lines: WrappedLine[] = [];
  let line = '';
  let separator: WrappedLine['separator'] = '';
  const commit = (nextSeparator: WrappedLine['separator']) => {
    if (lines.length >= maximumLines) throw new CvPdfError('pdf_limits');
    lines.push({ text: line, separator });
    line = '';
    separator = nextSeparator;
  };

  for (const word of text.split(' ')) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= maximumWidth) {
      line = joined;
      continue;
    }
    if (line) commit(' ');
    if (measure(word) <= maximumWidth) {
      line = word;
      continue;
    }
    for (const { segment } of segmenter.segment(word)) {
      if (measure(line + segment) > maximumWidth) {
        if (!line || measure(segment) > maximumWidth)
          throw new CvPdfError('pdf_limits');
        commit('');
      }
      line += segment;
    }
  }
  if (line) commit('');
  return lines;
}

function fontAsset(name: string): { bytes: Buffer; font: Font } {
  const bytes = readFileSync(new URL(`./assets/${name}.ttf`, import.meta.url));
  const font = readFont(bytes);
  if (!('hasGlyphForCodePoint' in font))
    throw new CvPdfError('pdf_render_failed');
  return { bytes, font };
}

function fontName(style: Style) {
  return style.font ?? (style.bold ? 'Bold' : 'Regular');
}

function selectFont(doc: PDFKit.PDFDocument, style: Style) {
  return doc.font(fontName(style)).fontSize(style.size);
}

function alignDates(
  blocks: CvPdfBlock[],
  prepared: PreparedBlock[],
  margin: number,
  width: number,
) {
  for (const [index, current] of prepared.entries()) {
    if (!blocks[index].trailingDate || current.lines.length !== 1) continue;
    const previous = prepared[index - 1];
    if (
      blocks[index - 1]?.kind !== 'group' ||
      !blocks[index - 1].keepWithNext ||
      previous.lines.length !== 1
    )
      continue;
    const title = previous.lines[0];
    const date = current.lines[0];
    const dateLeft = margin + width - date.width;
    if (title.left + title.width + 14 > dateLeft) continue;
    date.left = dateLeft;
    current.height = 0;
    current.inline = true;
  }
}

function alignContactLinks(
  blocks: CvPdfBlock[],
  prepared: PreparedBlock[],
  margin: number,
  width: number,
) {
  const gap = 14;
  let row: MeasuredLine[] = [];
  let rowWidth = 0;
  for (const [index, block] of blocks.entries()) {
    const current = prepared[index];
    if (block.kind !== 'contact' || !block.url || current.lines.length !== 1) {
      row = [];
      continue;
    }
    const link = current.lines[0];
    const combinedWidth = rowWidth + gap + link.width;
    if (
      !row.length ||
      !blocks[index - 1]?.keepWithNext ||
      combinedWidth > width
    ) {
      row = [link];
      rowWidth = link.width;
      continue;
    }
    row.push(link);
    rowWidth = combinedWidth;
    let left = margin + (width - rowWidth) / 2;
    for (const item of row) {
      item.left = left;
      left += item.width + gap;
    }
    current.height = 0;
    current.inline = true;
  }
}

function layoutPdf(
  doc: PDFKit.PDFDocument,
  document: CvPdfDocument,
  styles: Style[],
  margin: number,
): CvPdfLayout {
  const { blocks } = document;
  const maximumPages = cvPdfCapacity(document.profileOnly).pages;
  const maximumWidth = CV_A4_WIDTH - 2 * margin;
  const usableHeight = CV_A4_HEIGHT - 2 * margin;
  const prepared = blocks.map((block, index): PreparedBlock => {
    const style = styles[index];
    selectFont(doc, style);
    const indent = block.bullet ? 10 : 0;
    const centered =
      document.kind !== 'letter' &&
      (block.kind === 'title' ||
        block.kind === 'subtitle' ||
        block.kind === 'contact');
    const lines = wrapText(
      block.text,
      (value) => doc.widthOfString(value),
      maximumWidth - indent,
      Math.floor(usableHeight / style.height),
    );
    return {
      height: (style.before ?? 0) + lines.length * style.height + style.after,
      lines: lines.map((line) => {
        const width = doc.widthOfString(line.text);
        const left = centered
          ? margin + (maximumWidth - width) / 2
          : margin + indent;
        return { ...line, left, width };
      }),
      style,
      inline: false,
    };
  });
  alignDates(blocks, prepared, margin, maximumWidth);
  if (document.kind !== 'letter')
    alignContactLinks(blocks, prepared, margin, maximumWidth);

  // Prefer complete sections, then entries. Documents near the existing page
  // cap can still use the mandatory heading/first-block breaks.
  const preferredRanges =
    document.kind === 'letter'
      ? null
      : (pageRanges(blocks, prepared, usableHeight, maximumPages, 'section') ??
        pageRanges(blocks, prepared, usableHeight, maximumPages, 'entry'));
  const ranges = preferredRanges ??
    pageRanges(blocks, prepared, usableHeight, maximumPages, 'required');
  if (!ranges) throw new CvPdfError('pdf_limits');
  const pages = ranges.map(({ start, end }) => {
    const page: CvPdfPageLine[] = [];
    let top = margin;
    const pageBlocks = prepared.slice(start, end);
    for (const [offset, { lines, style, inline }] of pageBlocks.entries()) {
      const block = start + offset;
      if (inline) {
        const line = page.at(-1)!;
        (line.inline ??= []).push({
          ...lines[0],
          block,
          style,
          url: blocks[block].url,
        });
        continue;
      }
      top += style.before ?? 0;
      for (const [index, line] of lines.entries()) {
        const markerIndex = style.marker === 'underline' ? lines.length - 1 : 0;
        const marker = index === markerIndex ? style.marker : undefined;
        page.push({
          ...line,
          block,
          top,
          style,
          url: blocks[block].url,
          marker: blocks[block].bullet && index === 0 ? 'bullet' : marker,
        });
        top += style.height;
      }
      top += style.after;
    }
    return page;
  });

  return { margin, pages };
}

function renderMarker(
  doc: PDFKit.PDFDocument,
  line: CvPdfPageLine,
  margin: number,
) {
  if (line.marker === 'rule' || line.marker === 'underline') {
    const underline = line.marker === 'underline';
    const top = underline ? line.top + line.style.height : line.top - 4;
    doc
      .save()
      .strokeColor(underline ? line.style.color : '#8e8272')
      .lineWidth(underline ? 0.6 : 0.45)
      .moveTo(margin, top)
      .lineTo(CV_A4_WIDTH - margin, top)
      .stroke()
      .restore();
  } else if (line.marker === 'bar') {
    doc
      .save()
      .rect(margin - 7, line.top + 2, 2, line.style.height - 4)
      .fill(line.style.color)
      .restore();
  } else if (line.marker === 'bullet') {
    doc
      .save()
      .circle(margin + 3, line.top + line.style.height / 2, 1.25)
      .fill(line.style.color)
      .restore();
  }
}

function renderText(
  doc: PDFKit.PDFDocument,
  line: CvPdfPageText,
  top: number,
  baseline?: 'alphabetic',
) {
  selectFont(doc, line.style).fillColor(
    line.url ? '#205b88' : line.style.color,
  );
  doc.text(line.text, line.left, top, {
    baseline,
    lineBreak: false,
    link: line.url,
    underline: !!line.url,
  });
}

function readBytes(doc: PDFKit.PDFDocument): Promise<Buffer> {
  let bytes = 0;
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > CV_PDF_LIMITS.bytes) {
        doc.destroy(new CvPdfError('pdf_limits'));
        return;
      }
      chunks.push(chunk);
    });
    doc.once('error', reject);
    doc.once('end', () => resolve(Buffer.concat(chunks)));
  });
}

export async function renderCvPdfBytes(
  document: CvPdfDocument,
  template: CvPdfTemplate,
): Promise<{ bytes: Buffer; layout: CvPdfLayout }> {
  if (!isCvPdfTemplate(template)) throw new CvPdfError('pdf_render_failed');
  const settings = document.kind === 'letter' ? letter : layouts[template];
  const fonts = {
    Regular: fontAsset('DejaVuSans'),
    Bold: fontAsset('DejaVuSans-Bold'),
    ...(template === 'editorial' || template === 'professional'
      ? { SerifBold: fontAsset('DejaVuSerif-Bold') }
      : {}),
    ...(template === 'professional'
      ? { SerifRegular: fontAsset('DejaVuSerif') }
      : {}),
  };
  const styles = document.blocks.map((block) => {
    let style =
      (block.trailingDate && settings.date) || settings.styles[block.kind];
    const points = [...new Set(block.text)].map((character) =>
      character.codePointAt(0)!,
    );
    const supports = (name: ReturnType<typeof fontName>) => {
      const asset = fonts[name];
      return (
        asset && points.every((point) => asset.font.hasGlyphForCodePoint(point))
      );
    };
    if (style.font === 'SerifBold' && !supports('SerifBold'))
      style = { ...style, font: 'Bold' };
    if (style.font === 'SerifRegular' && !supports('SerifRegular'))
      style = { ...style, font: 'Regular' };
    if (!supports(fontName(style))) throw new CvPdfError('pdf_text_mismatch');
    return style;
  });

  const doc = new PDFDocument({
    size: 'A4',
    margin: settings.margin,
    autoFirstPage: false,
    lang: document.language,
    info: {
      Title: document.language === 'es' ? 'Currículum' : 'Résumé',
      Creator: 'Nodia CV',
    },
  });
  try {
    for (const [name, asset] of Object.entries(fonts))
      doc.registerFont(name, asset.bytes);
    const layout = layoutPdf(doc, document, styles, settings.margin);
    const output = readBytes(doc);
    try {
      for (const [index, page] of layout.pages.entries()) {
        doc.addPage();
        if (index === 0 && settings.topRule) {
          doc
            .save()
            .rect((CV_A4_WIDTH - 44) / 2, layout.margin - 11, 44, 2)
            .fill(settings.topRule)
            .restore();
        }
        for (const line of page) {
          renderMarker(doc, line, layout.margin);
          if (line.inline) {
            const baseline = line.top + line.style.size;
            renderText(doc, line, baseline, 'alphabetic');
            for (const text of line.inline)
              renderText(doc, text, baseline, 'alphabetic');
          } else {
            renderText(doc, line, line.top);
          }
        }
      }
      doc.end();
    } catch {
      doc.destroy(new CvPdfError('pdf_render_failed'));
    }
    return { bytes: await output, layout };
  } finally {
    doc.destroy();
  }
}
