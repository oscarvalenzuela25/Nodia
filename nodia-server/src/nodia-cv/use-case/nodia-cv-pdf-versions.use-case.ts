import { Inject, Injectable, Optional } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { QueryFailedError, type EntityManager } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import {
  NODIA_AI_DELETION_JOURNAL,
  type NodiaAiDeletionJournalPort,
} from '../../nodia-ai-recovery/types/deletion-journal.js';
import type { PrepareNodiaCvApplicationDocumentDto } from '../dto/nodia-cv-application-document.dto.js';
import type {
  CopyNodiaCvVersionDto,
  ListNodiaCvVersionsDto,
  NodiaCvSavedPreviewDto,
  NodiaCvSavedVersionDto,
  NodiaCvVerifiedVersionSourceDto,
  NodiaCvVersionPublicationDto,
  PrepareNodiaCvPdfDto,
  ReplaceNodiaCvVersionDto,
  SaveNodiaCvVersionDto,
  UpdateNodiaCvVersionMarkdownDto,
} from '../dto/nodia-cv-pdf-version.dto.js';
import { NodiaCvGenerationScope } from '../nodia-cv-generation-scope.service.js';
import { NodiaCvGenerationStore } from '../nodia-cv-generation.store.js';
import { NodiaCvPdfVersionsStore } from '../nodia-cv-pdf-versions.store.js';
import { NodiaCvProfilesService, profileDetail } from '../nodia-cv-profiles.service.js';
import { composeCvApplicationDocument } from '../pdf/nodia-cv-application-document.js';
import { cvPdfRendererIncludesFactLinks, type CvPdfLanguage } from '../pdf/nodia-cv-pdf-contract.js';
import {
  CV_PDF_RENDERER,
  NodiaCvPdfRenderer,
  snapshotCvPdfSource,
  type CvPdfSource,
  type CvPdfTemplate,
} from '../pdf/nodia-cv-pdf-renderer.service.js';
import {
  cvDocumentMarkdown,
  cvLocalizedVersionDocument,
  normalizeCvVersionMarkdown,
} from '../pdf/nodia-cv-version-document.js';
import { cvGenerationError } from '../policies/nodia-cv-generation-errors.js';
import {
  recoverableGeneration,
  requireLiveCvGeneration,
} from '../policies/nodia-cv-generation-status.js';
import { protectNodiaCvDelete } from '../policies/nodia-cv-protected-delete.js';
import { isCvProfileDraft, prepareCvProfileDraft } from '../policies/nodia-cv-profile-draft.js';
import { cvProfileForLanguage, cvProfileLanguages } from '../policies/nodia-cv-profile-locales.js';
import {
  CV_VERSION_COPY_PURPOSE,
  cvSavedLocale,
  prepareCvVersionDraft,
  type CvVersionLocale,
} from '../policies/nodia-cv-version-draft.js';
import type { CvGenerationRow } from '../types/nodia-cv-generation.types.js';
import { cvTechnologyDestinations } from '../engine/technologies.js';

type RenderedPdf = Awaited<ReturnType<NodiaCvPdfRenderer['render']>>;
type CurrentDraft = Omit<CvGenerationRow, 'offer_text'> & {
  profile_id: string;
  profile_snapshot: CvPdfSource['profile'];
  draft: CvPdfSource['draft'];
  review: CvPdfSource['review'];
  review_revision: number;
} & ({ kind: 'profile'; offer_text: null } | { kind: 'offer'; offer_text: string });
type OwnerTransaction<T> = (
  manager: EntityManager,
  owner: string,
) => Promise<T>;
type VersionArtifact = Awaited<ReturnType<NodiaCvPdfVersionsStore['draftPdf']>>;
type VerifiedLocale = {
  draft: CurrentDraft;
  pdf: NonNullable<VersionArtifact>;
  locale: CvVersionLocale;
};

const sha256 = (input: string | Buffer) =>
  createHash('sha256').update(input).digest('hex');

function assertPdfIntegrity(pdf: { bytes: Buffer; sha256: string }) {
  if (sha256(pdf.bytes) !== pdf.sha256)
    cvGenerationError('pdf_integrity_failed', 500);
}

function mapVersionNameConflict<T>(work: Promise<T>): Promise<T> {
  return work.catch((error: unknown) => {
    const cause: unknown = error instanceof QueryFailedError ? error.driverError : null;
    if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505' &&
        'constraint' in cause && cause.constraint === 'uq_nodia_cv_version_owner_name') {
      cvGenerationError('version_name_conflict');
    }
    throw error;
  });
}

function sourceOf(draft: CurrentDraft): CvPdfSource {
  return {
    language: draft.language,
    profile: draft.profile_snapshot,
    draft: draft.draft,
    review: draft.review,
    profileOnly: draft.kind === 'profile',
  };
}

function archivedLocale(
  draft: CurrentDraft,
  renderer: string,
): CvVersionLocale {
  const { requirements, selectedFacts, remainingFacts, technologyOptions } = draft.draft;
  const evidenceIds = new Set(requirements.flatMap(({ evidenceIds }) => evidenceIds));
  const requirementIds = new Set(requirements.map(({ id }) => id));
  return {
    markdown: null,
    analysis: draft.kind === 'profile' ? null : {
      requirements,
      facts: [...selectedFacts, ...remainingFacts].filter(({ id }) => evidenceIds.has(id)),
      evidence: draft.review.evidence.filter(({ requirement_id }) => requirementIds.has(requirement_id)),
      ...(draft.review.confirmed_requirement_ids
        ? { confirmed_requirement_ids: draft.review.confirmed_requirement_ids }
        : {}),
      ...(technologyOptions ? { technology_options: technologyOptions } : {}),
      technology_destinations: cvTechnologyDestinations(draft.draft, draft.profile_snapshot.include_main_stack !== false),
      ...(draft.review.technologies ? { technologies: draft.review.technologies } : {}),
    },
    snapshot: {
      ...snapshotCvPdfSource(sourceOf(draft), {
        includeLinks: cvPdfRendererIncludesFactLinks(renderer),
      }),
      profile_id: draft.profile_id,
      profile_revision: draft.profile_revision,
      review_revision: draft.review_revision,
      ...(draft.kind === 'profile'
        ? { kind: 'profile' }
        : { offer_sha256: draft.source_version?.offer_sha256 ?? sha256(draft.offer_text) }),
    },
  };
}

function assertPairedLocales(primary: VerifiedLocale, alternate: VerifiedLocale) {
  const left = primary.locale.snapshot;
  const right = alternate.locale.snapshot;
  if (
    left.language === right.language ||
    left.profile_id !== right.profile_id ||
    left.profile_revision !== right.profile_revision ||
    left.kind !== right.kind ||
    left.offer_sha256 !== right.offer_sha256 ||
    primary.pdf.template !== alternate.pdf.template ||
    primary.draft.source_version?.id !== alternate.draft.source_version?.id ||
    primary.draft.vacancy_title !== alternate.draft.vacancy_title ||
    primary.draft.vacancy_company !== alternate.draft.vacancy_company
  ) cvGenerationError('version_languages_mismatch');
}

function artifactIdentity(input: NodiaCvVerifiedVersionSourceDto) {
  return [input.generation_id.toLowerCase(), input.revision, input.artifact_id.toLowerCase(), input.sha256];
}

@Injectable()
export class NodiaCvPdfVersionsUseCase {
  private readonly renders = new Map<string, Promise<RenderedPdf>>();

  constructor(
    private readonly scope: NodiaCvGenerationScope,
    private readonly generations: NodiaCvGenerationStore,
    private readonly store: NodiaCvPdfVersionsStore,
    private readonly renderer: NodiaCvPdfRenderer,
    private readonly profiles: NodiaCvProfilesService,
    @Optional() @Inject(NODIA_AI_DELETION_JOURNAL)
    private readonly deletionJournal?: NodiaAiDeletionJournalPort,
  ) {}

  async prepare(
    actor: ActorReference,
    id: string,
    input: PrepareNodiaCvPdfDto,
  ) {
    const identity = { template: input.template, renderer: CV_PDF_RENDERER };
    const admission = await this.authorized(actor, async (manager, owner) => {
      const draft = await this.draft(manager, owner, id, input.revision);
      const existing = await this.store.prepared(manager, draft, identity);
      if (existing)
        return { artifact: { ...existing, expires_at: draft.expires_at } };
      return { draft };
    });
    if (admission.artifact) return admission.artifact;

    // Rendering and reading never hold a PostgreSQL transaction or authority lock.
    const pdf = await this.render(admission.draft, input.template);
    return this.authorized(actor, async (manager, owner) => {
      const draft = await this.draft(
        manager,
        owner,
        admission.draft.id,
        input.revision,
      );
      const existing = await this.store.prepared(manager, draft, identity);
      const artifact =
        existing ??
        (await this.store.insertPrepared(
          manager,
          draft,
          randomUUID(),
          input.template,
          pdf,
        ));
      return { ...artifact, expires_at: draft.expires_at };
    });
  }

  draftPdf(actor: ActorReference, id: string, artifactId: string) {
    return this.authorized(actor, async (manager, owner) => {
      const draft = await this.draft(manager, owner, id);
      const pdf = await this.store.draftPdf(manager, draft, artifactId);
      if (!pdf) cvGenerationError('pdf_not_found', 404);
      assertPdfIntegrity(pdf);
      return {
        bytes: pdf.bytes,
        sha256: pdf.sha256,
        filename: `nodia-cv-${pdf.template}-${pdf.language}.pdf`,
      };
    });
  }

  async applicationDocumentPdf(
    actor: ActorReference,
    id: string,
    input: PrepareNodiaCvApplicationDocumentDto,
  ) {
    const language = await this.authorized(actor, async (manager, owner) =>
      (await this.draft(manager, owner, id, input.revision)).language,
    );
    const document = composeCvApplicationDocument(language, input);
    const pdf = await this.renderer.renderDocument(document, 'classic');
    if (pdf.page_count !== 1) cvGenerationError('pdf_limits', 422);
    assertPdfIntegrity(pdf);
    const filename =
      input.kind === 'cover'
        ? 'nodia-cover-letter.pdf'
        : 'nodia-recommendation-draft.pdf';
    return this.authorized(actor, async (manager, owner) => {
      await this.draft(manager, owner, id, input.revision);
      return { bytes: pdf.bytes, sha256: pdf.sha256, filename };
    });
  }

  list(actor: ActorReference, query: ListNodiaCvVersionsDto) {
    return this.authorized(actor, (manager, owner) =>
      this.store.list(manager, owner, query.page, query.limit),
    );
  }

  nextNumber(actor: ActorReference) {
    return this.authorized(actor, async (manager, owner) => {
      const number = await this.store.nextNumber(manager, owner);
      if (number > 2147483647) cvGenerationError('request_failed', 500);
      return { version_number: number };
    });
  }

  detail(actor: ActorReference, id: string, language?: CvPdfLanguage) {
    return this.authorized(actor, (manager, owner) =>
      this.version(manager, owner, id, language),
    );
  }

  rename(actor: ActorReference, id: string, name: string) {
    return mapVersionNameConflict(this.authorized(actor, async (manager, owner) => {
      await this.store.lockVersions(manager, owner);
      if (!(await this.store.hasVersion(manager, owner, id)))
        cvGenerationError('version_not_found', 404);
      await this.assertVersionNameAvailable(manager, owner, name, id);
      const renamed = await this.store.renameVersion(manager, owner, id, name);
      if (!renamed) cvGenerationError('version_not_found', 404);
      return renamed;
    }));
  }

  async preview(
    actor: ActorReference,
    id: string,
    template: CvPdfTemplate,
    language?: CvPdfLanguage,
  ): Promise<NodiaCvSavedPreviewDto> {
    const source = await this.authorized(actor, (manager, owner) =>
      this.savedSource(manager, owner, id),
    );
    const locale = cvSavedLocale(source, language);
    const pdf = await this.renderLocale(locale, template);
    const { bytes, ...diagnostics } = pdf;
    return this.authorized(actor, async (manager, owner) => {
      await this.savedSource(manager, owner, id, source.content_revision);
      return {
        ...diagnostics,
        format: 'a4',
        template,
        language: locale.snapshot.language,
        pdf_base64: bytes.toString('base64'),
      };
    });
  }

  copy(actor: ActorReference, id: string, input: CopyNodiaCvVersionDto) {
    const sourceId = id.toLowerCase();
    const request = { key: input.request_key };
    const requestHash = sha256(
      JSON.stringify([CV_VERSION_COPY_PURPOSE, sourceId, ...(input.language ? [input.language] : [])]),
    );
    const replay = (row: CvGenerationRow | null) => {
      if (!row) cvGenerationError('request_failed', 500);
      requireLiveCvGeneration(row);
      if (row.request_hash !== requestHash)
        cvGenerationError('request_key_conflict');
      return recoverableGeneration(row);
    };
    return this.scope.transaction(async (manager) => {
      const current = await this.scope.authorize(manager, actor);
      const previous = await this.generations.status(
        manager,
        current.actorId,
        request,
      );
      if (previous) return replay(previous);

      const version = await this.savedSource(
        manager,
        current.actorId,
        sourceId,
        undefined,
        true,
      );
      const locale = cvSavedLocale(version, input.language);
      const row = await this.generations.copyVersion(manager, {
        ...prepareCvVersionDraft({ ...version, ...locale, language: locale.snapshot.language }),
        id: randomUUID(),
        owner: current.actorId,
        sessionId: current.sessionId,
        requestKey: request.key,
        requestHash,
        vacancyTitle: version.vacancy_title,
        vacancyCompany: version.vacancy_company,
      });
      // The unique owner/request key pairs the originating receipt with its copy.
      return replay(
        row ??
          (await this.generations.status(manager, current.actorId, request)),
      );
    });
  }

  versionPdf(actor: ActorReference, id: string, language?: CvPdfLanguage) {
    return this.authorized(actor, async (manager, owner) => {
      const pdf = await this.store.versionPdf(manager, owner, id, language);
      if (!pdf) cvGenerationError('version_not_found', 404);
      assertPdfIntegrity(pdf);
      return {
        bytes: pdf.bytes,
        sha256: pdf.sha256,
        filename: `nodia-cv-${pdf.version_number}${language ? '-' + language : ''}.pdf`,
      };
    });
  }

  save(actor: ActorReference, input: SaveNodiaCvVersionDto) {
    const hash = sha256(
      JSON.stringify([
        ...artifactIdentity(input),
        ...(input.name === undefined ? [] : [input.name]),
        ...(input.alternate ? [artifactIdentity(input.alternate)] : []),
      ]),
    );
    return mapVersionNameConflict(this.authorized(actor, async (manager, owner) => {
      await this.store.lockVersions(manager, owner);
      const previous = await this.store.receipt(
        manager,
        owner,
        input.request_key,
      );
      if (previous) {
        if (previous.request_hash !== hash)
          cvGenerationError('idempotency_conflict');
        return this.replayVerifiedSave(manager, owner, previous.version_id, input);
      }

      const [primary, alternate] = await this.verifiedLocales(manager, owner, input);
      const { draft, pdf, locale } = primary;

      const existing = await this.store.versionByArtifact(manager, owner, pdf.id);
      const id = existing?.id ?? randomUUID();
      let version: NodiaCvSavedVersionDto;
      if (existing) {
        if (
          (input.name !== undefined && existing.name !== input.name) ||
          existing.source_artifact_id !== pdf.id ||
          existing.alternate_artifact_id !== (alternate?.pdf.id ?? null)
        )
          cvGenerationError('version_already_saved');
        version = await this.replayVerifiedSave(manager, owner, id, input);
      } else {
        if (alternate && await this.store.versionByArtifact(manager, owner, alternate.pdf.id))
          cvGenerationError('version_already_saved');
        if (input.name !== undefined)
          await this.assertVersionNameAvailable(manager, owner, input.name);
        await this.store.insertVersion(manager, draft, pdf, {
          id,
          name: input.name,
          profileName: draft.profile_snapshot.profile_name,
          analysis: locale.analysis,
          snapshot: locale.snapshot,
          alternateArtifactId: alternate?.pdf.id,
        });
        if (alternate)
          await this.store.putLocale(manager, owner, id, alternate.locale, alternate.pdf, false);
        version = {
          ...await this.version(manager, owner, id),
          ...(alternate ? { alternate_sha256: alternate.pdf.sha256 } : {}),
        };
      }
      await this.store.addReceipt(manager, owner, input.request_key, id, hash);
      return version;
    }));
  }

  duplicate(actor: ActorReference, id: string, requestKey: string) {
    const hash = sha256(JSON.stringify(['duplicate-version', id.toLowerCase()]));
    return this.authorized(actor, async (manager, owner) => {
      await this.store.lockVersions(manager, owner);
      const replay = await this.versionReceipt(manager, owner, requestKey, hash);
      if (replay) return replay;
      await this.savedSource(manager, owner, id, undefined, true);
      const copyId = randomUUID();
      await this.store.duplicate(manager, owner, id, copyId);
      await this.store.addReceipt(manager, owner, requestKey, copyId, hash);
      return this.version(manager, owner, copyId);
    });
  }

  content(actor: ActorReference, id: string, language?: CvPdfLanguage) {
    return this.authorized(actor, async (manager, owner) => {
      const source = await this.savedSource(manager, owner, id);
      const locale = cvSavedLocale(source, language);
      return {
        language: locale.snapshot.language,
        markdown: locale.markdown ?? cvDocumentMarkdown(cvLocalizedVersionDocument(locale, 'classic')),
      };
    });
  }

  async updateMarkdown(actor: ActorReference, id: string, input: UpdateNodiaCvVersionMarkdownDto) {
    const markdown = normalizeCvVersionMarkdown(input.markdown);
    const source = await this.authorized(actor, (manager, owner) =>
      this.savedSource(manager, owner, id, input.content_revision),
    );
    const locale = cvSavedLocale(source, input.language);
    const edited = { ...locale, markdown };
    const pdf = await this.renderLocale(edited, source.template);
    return this.authorized(actor, async (manager, owner) => {
      await this.savedSource(manager, owner, id, source.content_revision, true);
      await this.store.putLocale(manager, owner, id, edited, pdf, source.language === input.language);
      await this.store.advanceContent(manager, owner, id);
      return this.version(manager, owner, id, input.language);
    });
  }

  replace(actor: ActorReference, id: string, input: ReplaceNodiaCvVersionDto) {
    const hash = sha256(JSON.stringify([
      'replace-version', id.toLowerCase(), input.content_revision, artifactIdentity(input),
      ...(input.alternate ? [artifactIdentity(input.alternate)] : []),
    ]));
    return this.authorized(actor, async (manager, owner) => {
      await this.store.lockVersions(manager, owner);
      const replay = await this.versionReceipt(manager, owner, input.request_key, hash);
      if (replay) return replay;
      const source = await this.savedSource(manager, owner, id, input.content_revision, true);
      if (source.kind === 'profile') cvGenerationError('version_not_offer');
      const locales = await this.verifiedLocales(manager, owner, input);
      for (const verified of locales) {
        if (!verified) continue;
        const { draft, pdf, locale } = verified;
        const saved = cvSavedLocale(source, draft.language);
        if (
          draft.source_version?.id !== source.id || pdf.template !== source.template ||
          saved.snapshot.profile_id !== locale.snapshot.profile_id ||
          saved.snapshot.offer_sha256 !== locale.snapshot.offer_sha256
        ) cvGenerationError('version_source_mismatch');
        await this.store.putLocale(manager, owner, id, locale, pdf, source.language === draft.language);
      }
      await this.store.advanceContent(manager, owner, id);
      await this.store.addReceipt(manager, owner, input.request_key, id, hash);
      return this.version(manager, owner, id);
    });
  }

  async sync(actor: ActorReference, id: string, revision: number) {
    const { source, profile } = await this.authorized(actor, async (manager, owner) => {
      const source = await this.savedSource(manager, owner, id, revision);
      if (source.kind !== 'profile') cvGenerationError('version_not_general');
      const row = await this.profiles.find(manager, source.snapshot.profile_id, owner);
      if (!row) cvGenerationError('profile_not_found', 404);
      return { source, profile: profileDetail(row) };
    });
    const languages = cvProfileLanguages(profile);
    const primary = languages.includes(source.language) ? source.language : languages[0];
    const prepared: { locale: CvVersionLocale; pdf: RenderedPdf }[] = [];
    // The renderer admits one isolated worker at a time. A partial render never
    // reaches storage, and the profile revision is fenced again after rendering.
    for (const language of languages) {
      const selected = cvProfileForLanguage(profile, language);
      if (!selected) cvGenerationError('profile_not_found', 404);
      const { draft, review } = prepareCvProfileDraft(selected, language);
      const locale: CvVersionLocale = {
        snapshot: {
          ...snapshotCvPdfSource({ language, profile: selected, draft, review, profileOnly: true }),
          profile_id: profile.id,
          profile_revision: profile.revision,
          review_revision: 1,
          kind: 'profile',
        },
        analysis: null,
        markdown: null,
      };
      const pdf = await this.renderLocale(locale, source.template);
      prepared.push({ locale, pdf });
    }
    return this.authorized(actor, async (manager, owner) => {
      await this.savedSource(manager, owner, id, revision, true);
      const current = await this.profiles.find(manager, profile.id, owner, 'read');
      if (!current) cvGenerationError('profile_not_found', 404);
      if (current.revision !== profile.revision) cvGenerationError('stale_profile');
      if (languages.length === 1) await this.store.removeAlternate(manager, owner, id);
      for (const { locale, pdf } of prepared) {
        await this.store.putLocale(manager, owner, id, locale, pdf, locale.snapshot.language === primary);
      }
      await this.store.advanceContent(manager, owner, id, profile.profile_name);
      return this.version(manager, owner, id);
    });
  }

  setPublication(actor: ActorReference, id: string, input: NodiaCvVersionPublicationDto) {
    return this.authorized(actor, async (manager, owner) => {
      await this.savedSource(manager, owner, id, input.content_revision, true);
      await this.store.setPublication(manager, owner, id, input.published, randomUUID());
      return this.version(manager, owner, id);
    });
  }

  remove(actor: ActorReference, id: string) {
    return protectNodiaCvDelete(
      this.deletionJournal,
      () => this.authorized(actor, async (manager, owner) => {
        const intent = await this.store.versionDeletionIntent(manager, owner, id);
        if (!intent) cvGenerationError('version_not_found', 404);
        return { resource: { kind: 'cv_version', version_id: intent.id }, now: intent.now };
      }),
      () => this.authorized(actor, async (manager, owner) => {
        await this.store.lockVersions(manager, owner);
        if (!(await this.store.deleteVersion(manager, owner, id)))
          cvGenerationError('version_not_found', 404);
      }),
    );
  }

  private authorized<T>(actor: ActorReference, work: OwnerTransaction<T>) {
    return this.scope.transaction(async (manager) => {
      const current = await this.scope.authorize(manager, actor);
      return work(manager, current.actorId);
    });
  }

  private async draft(
    manager: EntityManager,
    owner: string,
    id: string,
    revision?: number,
  ): Promise<CurrentDraft> {
    const row = await this.generations.status(manager, owner, { id }, true);
    if (!row || row.qualification)
      cvGenerationError('generation_not_found', 404);
    const profileId = requireLiveCvGeneration(row);
    if (
      row.state !== 'ready' ||
      !row.profile_snapshot ||
      !row.draft ||
      !row.review ||
      row.review_revision === null
    )
      cvGenerationError('draft_not_ready');
    if (revision !== undefined && row.review_revision !== revision)
      cvGenerationError('stale_draft');
    const draft = {
      ...row,
      profile_id: profileId,
      profile_snapshot: row.profile_snapshot,
      draft: row.draft,
      review: row.review,
      review_revision: row.review_revision,
    };
    if (isCvProfileDraft(row)) return { ...draft, kind: 'profile', offer_text: null };
    if (row.offer_text === null) cvGenerationError('draft_not_ready');
    return { ...draft, kind: 'offer', offer_text: row.offer_text };
  }

  private render(draft: CurrentDraft, template: CvPdfTemplate) {
    const key = JSON.stringify([
      draft.owner_user_id,
      draft.id,
      draft.review_revision,
      template,
      CV_PDF_RENDERER,
    ]);
    const existing = this.renders.get(key);
    if (existing) return existing;
    const work = this.renderer
      .render(sourceOf(draft), template)
      .then((pdf) => {
        if (pdf.renderer !== CV_PDF_RENDERER)
          cvGenerationError('pdf_integrity_failed', 500);
        assertPdfIntegrity(pdf);
        return pdf;
      })
      .finally(() => this.renders.delete(key));
    this.renders.set(key, work);
    return work;
  }

  private async version(
    manager: EntityManager,
    owner: string,
    id: string,
    language?: CvPdfLanguage,
  ) {
    const detail = await this.store.detail(manager, owner, id, language);
    if (!detail) cvGenerationError('version_not_found', 404);
    return detail;
  }

  private async savedSource(
    manager: EntityManager,
    owner: string,
    id: string,
    revision?: number,
    lock = false,
  ) {
    const source = await this.store.versionSource(manager, owner, id, lock);
    if (!source) cvGenerationError('version_not_found', 404);
    if (revision !== undefined && source.content_revision !== revision)
      cvGenerationError('stale_version');
    return source;
  }

  private async replayVerifiedSave(
    manager: EntityManager,
    owner: string,
    id: string,
    input: SaveNodiaCvVersionDto,
  ): Promise<NodiaCvSavedVersionDto> {
    // Locale updates lock this same row before changing either PDF.
    await this.savedSource(manager, owner, id, undefined, true);
    const version = await this.version(manager, owner, id);
    const alternateLanguage = version.available_languages.find(language => language !== version.language);
    if (version.sha256 !== input.sha256 || Boolean(alternateLanguage) !== Boolean(input.alternate))
      cvGenerationError('stale_version');

    if (!input.alternate || !alternateLanguage) return version;
    const alternate = await this.version(manager, owner, id, alternateLanguage);
    if (alternate.sha256 !== input.alternate.sha256) cvGenerationError('stale_version');
    return { ...version, alternate_sha256: alternate.sha256 };
  }

  private async versionReceipt(manager: EntityManager, owner: string, key: string, hash: string) {
    const previous = await this.store.receipt(manager, owner, key);
    if (!previous) return undefined;
    if (previous.request_hash !== hash) cvGenerationError('idempotency_conflict');
    return this.version(manager, owner, previous.version_id);
  }

  private async verifiedLocale(manager: EntityManager, owner: string, input: NodiaCvVerifiedVersionSourceDto) {
    const draft = await this.draft(manager, owner, input.generation_id, input.revision);
    const pdf = await this.store.draftPdf(manager, draft, input.artifact_id);
    if (!pdf || pdf.sha256 !== input.sha256 || pdf.language !== draft.language)
      cvGenerationError('pdf_stale');
    assertPdfIntegrity(pdf);
    return { draft, pdf, locale: archivedLocale(draft, pdf.renderer) };
  }

  private async verifiedLocales(
    manager: EntityManager,
    owner: string,
    input: NodiaCvVerifiedVersionSourceDto & { alternate?: NodiaCvVerifiedVersionSourceDto },
  ): Promise<[VerifiedLocale, VerifiedLocale?]> {
    const primary = await this.verifiedLocale(manager, owner, input);
    if (!input.alternate) return [primary];
    const alternate = await this.verifiedLocale(manager, owner, input.alternate);
    assertPairedLocales(primary, alternate);
    return [primary, alternate];
  }

  private async renderLocale(locale: CvVersionLocale, template: CvPdfTemplate) {
    const pdf = locale.markdown
      ? await this.renderer.renderDocument(cvLocalizedVersionDocument(locale, template), template)
      : await this.renderer.renderSnapshot(locale.snapshot, template, locale.snapshot.kind === 'profile');
    if (pdf.renderer !== CV_PDF_RENDERER)
      cvGenerationError('pdf_integrity_failed', 500);
    assertPdfIntegrity(pdf);
    return pdf;
  }

  private async assertVersionNameAvailable(
    manager: EntityManager,
    owner: string,
    name: string,
    except?: string,
  ) {
    if (await this.store.nameExists(manager, owner, name, except))
      cvGenerationError('version_name_conflict');
  }
}
