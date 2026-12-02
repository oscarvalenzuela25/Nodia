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
  centered?: true;
  marker?: 'rule' | 'bar' | 'underline' | 'bullet';
};

interface TemplateLayout {
  margin: number;
  styles: Record<CvPdfBlockKind, Style>;
  topRule?: string;
}

const classic: TemplateLayout = {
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

const compact: TemplateLayout = {
  margin: 40,
  styles: {
    title: { size: 21, height: 27, color: '#172438', after: 1, bold: true },
    subtitle: { size: 11, height: 15, color: '#36516f', after: 4 },
    contact: { size: 9.5, height: 13, color: '#42546a', after: 1 },
    section: {
      size: 12.5,
      height: 17,
      color: '#36516f',
      before: 8,
      after: 2,
      bold: true,
    },
    group: {
      size: 10.25,
      height: 14,
      color: '#172438',
      before: 3,
      after: 1,
      bold: true,
    },
    body: { size: 9.75, height: 13, color: '#223244', after: 2 },
  },
};

const layouts: Record<CvPdfTemplate, TemplateLayout> = {
  professional: {
    margin: 39,
    styles: {
      title: {
        size: 20,
        height: 26,
        color: '#141414',
        after: 2,
        font: 'SerifBold',
        centered: true,
      },
      subtitle: {
        size: 11,
        height: 15,
        color: '#141414',
        after: 2,
        font: 'SerifRegular',
        centered: true,
      },
      contact: {
        size: 10,
        height: 13,
        color: '#141414',
        after: 1,
        font: 'SerifRegular',
        centered: true,
      },
      section: {
        size: 10.75,
        height: 14,
        color: '#141414',
        before: 13,
        after: 3,
        font: 'SerifBold',
        marker: 'underline',
      },
      group: {
        size: 10.4,
        height: 14,
        color: '#141414',
        before: 3,
        after: 1,
        font: 'SerifBold',
      },
      body: {
        size: 10.4,
        height: 14,
        color: '#141414',
        after: 2,
        font: 'SerifRegular',
      },
    },
  },
  classic,
  compact,
  editorial: {
    margin: 53,
    styles: {
      title: {
        size: 29,
        height: 38,
        color: '#3e372d',
        after: 2,
        font: 'SerifBold',
      },
      subtitle: {
        size: 12,
        height: 17,
        color: '#473d33',
        after: 4,
        bold: true,
      },
      contact: { size: 9.5, height: 14, color: '#564e43', after: 2 },
      section: {
        size: 13.5,
        height: 20,
        color: '#3e372d',
        before: 15,
        after: 3,
        font: 'SerifBold',
        marker: 'rule',
      },
      group: {
        size: 11,
        height: 16,
        color: '#342f29',
        before: 3,
        after: 1,
        bold: true,
      },
      body: { size: 10.5, height: 15, color: '#342f29', after: 3 },
    },
  },
  contemporary: {
    margin: 48,
    topRule: '#283f69',
    styles: {
      title: {
        size: 27,
        height: 34,
        color: '#283f69',
        after: 2,
        bold: true,
        centered: true,
      },
      subtitle: {
        size: 12,
        height: 17,
        color: '#26364d',
        after: 3,
        bold: true,
        centered: true,
      },
      contact: {
        size: 9.5,
        height: 14,
        color: '#42546a',
        after: 2,
        centered: true,
      },
      section: {
        size: 13.5,
        height: 20,
        color: '#283f69',
        before: 13,
        after: 3,
        bold: true,
        marker: 'bar',
      },
      group: {
        size: 11,
        height: 16,
        color: '#26364d',
        before: 3,
        after: 1,
        bold: true,
      },
      body: { size: 10.5, height: 15, color: '#26364d', after: 3 },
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
  trailing?: CvPdfPageText;
}

export interface CvPdfLayout {
  margin: number;
  pages: CvPdfPageLine[][];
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

function layoutPdf(
  doc: PDFKit.PDFDocument,
  blocks: CvPdfBlock[],
  styles: Style[],
  margin: number,
  maximumPages: number,
): CvPdfLayout {
  const maximumWidth = CV_A4_WIDTH - 2 * margin;
  const usableHeight = CV_A4_HEIGHT - 2 * margin;
  const prepared = blocks.map((block, index) => {
    const style = styles[index];
    selectFont(doc, style);
    const indent = block.bullet ? 10 : 0;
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
        let left = margin + indent;
        if (style.centered) left += (maximumWidth - width) / 2;
        if (block.trailingDate) left += maximumWidth - width;
        return { ...line, left, width };
      }),
      style,
      inline: false,
    };
  });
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
    if (title.left + title.width + 14 <= current.lines[0].left) {
      current.height = 0;
      current.inline = true;
    }
  }

  const pages: CvPdfPageLine[][] = [[]];
  let page = pages[0];
  let top = margin;
  for (let start = 0; start < prepared.length;) {
    let end = start + 1;
    while (end < prepared.length && blocks[end - 1].keepWithNext) end++;
    const group = prepared.slice(start, end);
    const minimumHeight = group.reduce(
      (total, block) => total + block.height,
      0,
    );
    if (minimumHeight > usableHeight) throw new CvPdfError('pdf_limits');
    if (top + minimumHeight > CV_A4_HEIGHT - margin) {
      if (pages.length >= maximumPages) throw new CvPdfError('pdf_limits');
      page = [];
      pages.push(page);
      top = margin;
    }
    for (const [offset, { lines, style, inline }] of group.entries()) {
      const block = start + offset;
      if (inline) {
        page.at(-1)!.trailing = { ...lines[0], block, style };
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
    start = end;
  }

  return { margin, pages };
}

function renderMarker(
  doc: PDFKit.PDFDocument,
  line: CvPdfPageLine,
  margin: number,
) {
  if (line.marker === 'rule' || line.marker === 'underline') {
    const underline = line.marker === 'underline';
    const top = underline ? line.top + line.style.height : line.top - 5;
    doc
      .save()
      .strokeColor(underline ? line.style.color : '#8e8272')
      .lineWidth(underline ? 0.95 : 0.42)
      .moveTo(margin, top)
      .lineTo(CV_A4_WIDTH - margin, top)
      .stroke()
      .restore();
  } else if (line.marker === 'bar') {
    doc
      .save()
      .rect(margin - 7, line.top + 2, 2, 13)
      .fill(line.style.color)
      .restore();
  } else if (line.marker === 'bullet') {
    doc
      .save()
      .circle(margin + 3, line.top + line.style.height / 2, 1.5)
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
  selectFont(doc, line.style).fillColor(line.url ? '#205b88' : line.style.color);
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
  const settings = layouts[template];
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
    let style = settings.styles[block.kind];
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
    const layout = layoutPdf(
      doc,
      document.blocks,
      styles,
      settings.margin,
      cvPdfCapacity(document.profileOnly).pages,
    );
    const output = readBytes(doc);
    try {
      for (const page of layout.pages) {
        doc.addPage();
        if (settings.topRule) {
          doc
            .save()
            .rect(
              layout.margin,
              layout.margin - 11,
              CV_A4_WIDTH - 2 * layout.margin,
              2.5,
            )
            .fill(settings.topRule)
            .restore();
        }
        for (const line of page) {
          renderMarker(doc, line, layout.margin);
          if (line.trailing) {
            const baseline = line.top + line.style.size;
            renderText(doc, line, baseline, 'alphabetic');
            renderText(doc, line.trailing, baseline, 'alphabetic');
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
