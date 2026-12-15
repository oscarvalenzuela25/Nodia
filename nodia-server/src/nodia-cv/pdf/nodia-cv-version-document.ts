import { cvGenerationError } from '../policies/nodia-cv-generation-errors.js';
import { cvInternationalPhone } from '../policies/nodia-cv-phone.js';
import type { NodiaCvProfileDetail } from '../types/nodia-cv-profile.types.js';
import type { CvVersionLocale } from '../policies/nodia-cv-version-draft.js';
import {
  CV_MARKDOWN_MAX_LENGTH,
  CV_PDF_LIMITS,
  cvPdfCapacity,
  normalizeCvPdfText,
  type CvPdfBlock,
  type CvPdfDocument,
  type CvPdfLanguage,
  type CvPdfTemplate,
} from './nodia-cv-pdf-contract.js';
import { presentationUrl } from './nodia-cv-pdf-links.js';
import { composeCvPdfDocument } from './nodia-cv-pdf-source.js';

const escaped = /[\\*_[\]<>#\x60]/gu;
const escapedCharacter = /\\([\\*_[\]<>#\x60+.-])/gu;
const linkPattern = /^\[((?:\\.|[^\\\]])*)\]\(([^()\s]+)\)$/u;

function markdownText(text: string) {
  return text.replace(escaped, '\\$&').replace(/^([+.-])/u, '\\$1');
}

function renderLine(block: CvPdfBlock) {
  const text = markdownText(block.text);
  const url = presentationUrl(block.url);
  const content = url
    ? '[' + text + '](' + url.replaceAll('(', '%28').replaceAll(')', '%29') + ')'
    : text;
  switch (block.kind) {
    case 'title': return '# ' + content;
    case 'subtitle': return '**' + content + '**';
    case 'section': return '## ' + content;
    case 'group': return '### ' + content;
    default: return block.bullet ? '- ' + content : content;
  }
}

export function cvDocumentMarkdown(document: CvPdfDocument) {
  return document.blocks.map(renderLine).join('\n\n');
}

function inlineText(value: string) {
  const link = linkPattern.exec(value);
  const text = normalizeCvPdfText((link?.[1] ?? value).replace(escapedCharacter, '$1'));
  const url = link ? presentationUrl(link[2]) : undefined;
  return { text, ...(url ? { url } : {}) };
}

export function normalizeCvVersionMarkdown(value: string) {
  const markdown = value.replace(/\r\n?/gu, '\n').normalize('NFC').trim();
  if (!markdown || markdown.length > CV_MARKDOWN_MAX_LENGTH ||
      Buffer.byteLength(markdown) > 96_000 ||
      /[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(markdown.replace(/[\n\t]/gu, ''))) {
    cvGenerationError('invalid_cv_markdown', 422);
  }
  return markdown;
}

function hasContact(block: CvPdfBlock) {
  return block.kind === 'contact' && Boolean(
    block.url || /[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9][0-9 .()-]{6,}/u.test(block.text),
  );
}

export function cvDocumentFromMarkdown(
  markdown: string,
  language: CvPdfLanguage,
  template: CvPdfTemplate,
  profileOnly: boolean,
): CvPdfDocument {
  const blocks: CvPdfBlock[] = [];
  let header = true;
  for (const sourceLine of markdown.split('\n')) {
    const line = sourceLine.trim();
    if (!line) continue;
    const heading = /^(#{1,6})\s+(.+)$/u.exec(line);
    const bullet = /^(?:[-+*]|\d+\.)\s+(.+)$/u.exec(line);
    const subtitle = header && /^\*\*(.+)\*\*$/u.exec(line);
    const value = heading?.[2] ?? bullet?.[1] ?? (subtitle ? subtitle[1] : line);
    const inline = inlineText(value);
    if (!inline.text) continue;

    if (!blocks.length) {
      blocks.push({ kind: 'title', ...inline, keepWithNext: true });
    } else if (heading) {
      header = false;
      const kind = heading[1].length <= 2 ? 'section' : 'group';
      blocks.push({
        ...inline,
        text: kind === 'section' && template === 'professional'
          ? inline.text.toLocaleUpperCase(language)
          : inline.text,
        kind,
        keepWithNext: true,
        ...(kind === 'group' ? { startsEntry: true } : {}),
      });
    } else if (subtitle) {
      blocks.push({ kind: 'subtitle', ...inline, keepWithNext: true });
    } else {
      blocks.push({
        kind: header && !bullet ? 'contact' : 'body',
        ...inline,
        ...(bullet ? { bullet: true } : {}),
      });
    }
  }
  if (!blocks.length) cvGenerationError('invalid_cv_markdown', 422);
  if (
    blocks.length > cvPdfCapacity(profileOnly).blocks ||
    blocks.reduce((total, block) => total + block.text.length, 0) > CV_PDF_LIMITS.textUnits
  ) cvGenerationError('pdf_limits', 422);

  return {
    language,
    blocks,
    missing_contact: !blocks.some(hasContact),
    ...(profileOnly ? { profileOnly } : {}),
  };
}

export function cvLocalizedVersionDocument(
  locale: Pick<CvVersionLocale, 'snapshot' | 'markdown'>,
  template: CvPdfTemplate,
) {
  const { snapshot, markdown } = locale;
  const profileOnly = snapshot.kind === 'profile';
  return markdown
    ? cvDocumentFromMarkdown(markdown, snapshot.language, template, profileOnly)
    : composeCvPdfDocument(snapshot, template, profileOnly);
}

export function cvPublicWhatsAppPhone(
  contact: NodiaCvProfileDetail['contact'],
  blocks: readonly CvPdfBlock[],
): string | undefined {
  if (contact.whatsapp_enabled !== true) return undefined;
  const phone = cvInternationalPhone(contact.phone);
  if (!phone) return undefined;
  // Use the same contact rows shown by the public reader, including Markdown edits.
  return blocks.some(block => block.kind === 'contact' && !block.url &&
    block.text.split(' · ').some(value => cvInternationalPhone(value) === phone))
    ? phone
    : undefined;
}
