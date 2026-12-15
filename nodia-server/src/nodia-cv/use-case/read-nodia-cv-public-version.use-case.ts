import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import type {
  NodiaCvPublicPdfQueryDto,
  NodiaCvPublicVersionDto,
} from '../dto/nodia-cv-pdf-version.dto.js';
import { NodiaCvPdfVersionsStore } from '../nodia-cv-pdf-versions.store.js';
import {
  CV_PDF_RENDERER,
  type CvPdfLanguage,
  type CvPdfTemplate,
} from '../pdf/nodia-cv-pdf-contract.js';
import {
  NODIA_CV_PUBLIC_PDF_RENDERER,
  type NodiaCvPdfRenderer,
} from '../pdf/nodia-cv-pdf-renderer.service.js';
import {
  cvDocumentMarkdown,
  cvLocalizedVersionDocument,
  cvPublicWhatsAppPhone,
} from '../pdf/nodia-cv-version-document.js';
import { cvGenerationError } from '../policies/nodia-cv-generation-errors.js';
import type { CvVersionLocale } from '../policies/nodia-cv-version-draft.js';
import { NODIA_CV_ROUTE } from '../types/nodia-cv-profile.types.js';

@Injectable()
export class ReadNodiaCvPublicVersionUseCase {
  constructor(
    private readonly data: DataSource,
    private readonly store: NodiaCvPdfVersionsStore,
    private readonly modules: CheckModuleAccessUseCase,
    @Inject(NODIA_CV_PUBLIC_PDF_RENDERER)
    private readonly renderer: NodiaCvPdfRenderer,
  ) {}

  async read(slug: string, language?: CvPdfLanguage): Promise<NodiaCvPublicVersionDto> {
    const source = await this.data.transaction('REPEATABLE READ', manager =>
      this.publishedSource(manager, slug, language),
    );
    const { blocks, missing_contact } = cvLocalizedVersionDocument(source, 'classic');
    const document = { language: source.snapshot.language, blocks, missing_contact };
    const whatsappPhone = cvPublicWhatsAppPhone(source.snapshot.profile.contact, blocks);
    return {
      language: document.language,
      available_languages: source.available_languages,
      template: source.template,
      document,
      markdown: cvDocumentMarkdown(document),
      ...(whatsappPhone ? { whatsapp_phone: whatsappPhone } : {}),
    };
  }

  async pdf(slug: string, query: NodiaCvPublicPdfQueryDto) {
    const { source, template, stored } = await this.data.transaction(
      'REPEATABLE READ',
      async manager => {
        const source = await this.publishedSource(manager, slug, query.language);
        const template = query.template ?? source.template;
        const stored = template === source.template
          ? await this.store.publishedPdf(manager, slug, source.content_revision, source.snapshot.language)
          : undefined;
        return { source, template, stored };
      },
    );
    const pdf = template === source.template
      ? stored
      : await this.renderAlternateTemplate(slug, source, template);
    if (!pdf) cvGenerationError('version_not_found', 404);
    if (createHash('sha256').update(pdf.bytes).digest('hex') !== pdf.sha256)
      cvGenerationError('pdf_integrity_failed', 500);
    return { bytes: pdf.bytes, sha256: pdf.sha256, filename: `cv-${source.snapshot.language}.pdf` };
  }

  private async publishedSource(manager: EntityManager, slug: string, language?: CvPdfLanguage) {
    const source = await this.store.publishedSource(manager, slug, language);
    if (!source) cvGenerationError('version_not_found', 404);
    await this.requireOwnerAccess(manager, source.owner_user_id);
    if (!source.snapshot) cvGenerationError('version_language_not_found', 404);
    return { ...source, snapshot: source.snapshot };
  }

  private async requireOwnerAccess(manager: EntityManager, owner: string) {
    try {
      await this.modules.execute(owner, [NODIA_CV_ROUTE], manager);
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ForbiddenException)
        cvGenerationError('version_not_found', 404);
      throw error;
    }
  }

  private async renderAlternateTemplate(
    slug: string,
    source: Pick<CvVersionLocale, 'snapshot' | 'markdown'> & {
      content_revision: number;
      owner_user_id: string;
    },
    template: CvPdfTemplate,
  ) {
    const document = cvLocalizedVersionDocument(source, template);
    const pdf = await this.renderer.renderDocument(document, template);
    if (pdf.renderer !== CV_PDF_RENDERER) cvGenerationError('pdf_integrity_failed', 500);
    await this.data.transaction('REPEATABLE READ', async manager => {
      if (!await this.store.isPublishedRevision(manager, slug, source.content_revision))
        cvGenerationError('version_not_found', 404);
      await this.requireOwnerAccess(manager, source.owner_user_id);
    });
    return pdf;
  }
}
