import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { NodiaCvPublicPdfQueryDto, NodiaCvPublicVersionDto } from '../dto/nodia-cv-pdf-version.dto.js';
import { NodiaCvPdfVersionsStore } from '../nodia-cv-pdf-versions.store.js';
import { CV_PDF_RENDERER, type CvPdfLanguage } from '../pdf/nodia-cv-pdf-contract.js';
import { NodiaCvPdfRenderer } from '../pdf/nodia-cv-pdf-renderer.service.js';
import { cvDocumentMarkdown, cvLocalizedVersionDocument } from '../pdf/nodia-cv-version-document.js';
import { cvGenerationError } from '../policies/nodia-cv-generation-errors.js';
import type { CvVersionLocale } from '../policies/nodia-cv-version-draft.js';

@Injectable()
export class ReadNodiaCvPublicVersionUseCase {
  constructor(
    private readonly data: DataSource,
    private readonly store: NodiaCvPdfVersionsStore,
    private readonly renderer: NodiaCvPdfRenderer,
  ) {}

  async read(slug: string, language?: CvPdfLanguage): Promise<NodiaCvPublicVersionDto> {
    const source = await this.publishedSource(slug, language);
    const { blocks, missing_contact } = cvLocalizedVersionDocument(source, 'classic');
    const document = { language: source.snapshot.language, blocks, missing_contact };
    return {
      language: document.language,
      available_languages: source.available_languages,
      template: source.template,
      document,
      markdown: cvDocumentMarkdown(document),
    };
  }

  async pdf(slug: string, query: NodiaCvPublicPdfQueryDto) {
    const source = await this.publishedSource(slug, query.language);
    const language = source.snapshot.language;
    const template = query.template ?? source.template;
    const pdf = template === source.template
      ? await this.store.publishedPdf(this.data.manager, slug, source.content_revision, language)
      : await this.renderAlternateTemplate(slug, source.content_revision, source, template);
    if (!pdf) cvGenerationError('version_not_found', 404);
    if (createHash('sha256').update(pdf.bytes).digest('hex') !== pdf.sha256)
      cvGenerationError('pdf_integrity_failed', 500);
    return { bytes: pdf.bytes, sha256: pdf.sha256, filename: `cv-${language}.pdf` };
  }

  private async publishedSource(slug: string, language?: CvPdfLanguage) {
    const source = await this.store.publishedSource(this.data.manager, slug, language);
    if (!source) cvGenerationError('version_not_found', 404);
    if (!source.snapshot) cvGenerationError('version_language_not_found', 404);
    return { ...source, snapshot: source.snapshot };
  }

  private async renderAlternateTemplate(
    slug: string,
    revision: number,
    locale: Pick<CvVersionLocale, 'snapshot' | 'markdown'>,
    template: NonNullable<NodiaCvPublicPdfQueryDto['template']>,
  ) {
    const pdf = await this.renderer.renderDocument(cvLocalizedVersionDocument(locale, template), template);
    if (pdf.renderer !== CV_PDF_RENDERER) cvGenerationError('pdf_integrity_failed', 500);
    if (!await this.store.isPublishedRevision(this.data.manager, slug, revision))
      cvGenerationError('version_not_found', 404);
    return pdf;
  }
}
