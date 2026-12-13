import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type {
  NodiaCvPreparedPdfDto,
  NodiaCvVersionAnalysisDto,
  NodiaCvVersionDetailDto,
  NodiaCvVersionSummaryDto,
} from './dto/nodia-cv-pdf-version.dto.js';
import type {
  CvPdfTemplate,
  NodiaCvPdfRenderer,
} from './pdf/nodia-cv-pdf-renderer.service.js';
import type { CvPdfLanguage, CvPdfResult } from './pdf/nodia-cv-pdf-contract.js';
import type { CvSavedDraftSource, CvVersionLocale } from './policies/nodia-cv-version-draft.js';
import type { CvGenerationRow } from './types/nodia-cv-generation.types.js';

type CvPdfArtifact = Omit<NodiaCvPreparedPdfDto, 'expires_at'>;
type RenderedPdf = Awaited<ReturnType<NodiaCvPdfRenderer['render']>>;
type DraftIdentity = Pick<
  CvGenerationRow,
  'id' | 'owner_user_id' | 'language'
> & {
  review_revision: number;
};
type PreparedIdentity = { template: CvPdfTemplate; renderer: string };
type CvDraftPdfBytes = CvPdfArtifact & { bytes: Buffer };
type CvSavedPdfBytes = {
  bytes: Buffer;
  sha256: string;
  version_number: number;
  language: CvPdfLanguage;
};
type CvVersionRow<T> = Omit<T, 'kind'> & { kind: 'profile' | null };
type CvVersionSummaryJson = CvVersionRow<Omit<NodiaCvVersionSummaryDto,
  'created_at' | 'synced_at' | 'published_at'>> & {
  created_at: string;
  synced_at: string | null;
  published_at: string | null;
};
type CvPublishedSource = Pick<NodiaCvVersionSummaryDto,
  'available_languages' | 'template' | 'content_revision'> & {
  owner_user_id: string;
  snapshot: CvVersionLocale['snapshot'] | null;
  markdown: string | null;
};

const selection = `id,generation_id,review_revision AS revision,template,language,
  format,renderer,sha256,page_count,extracted_text,missing_contact`;
const alternateJoin = `LEFT JOIN nodia_cv_version_alternates a
  ON a.version_id=v.id AND a.owner_user_id=v.owner_user_id`;
const summary = `v.id,v.version_number,v.name,v.profile_name,v.vacancy_title,v.vacancy_company,
  v.template,v.created_at,v.content_revision,v.synced_at,v.published_at,v.public_slug,
  array_remove(ARRAY[v.language,a.language],NULL) AS available_languages`;
const kindProjection = `CASE WHEN v.snapshot->>'kind'='profile' THEN 'profile' END AS kind`;
const diagnostic =
  'format,renderer,sha256,page_count,extracted_text,missing_contact';
const alternateProjection = `CASE WHEN a.version_id IS NOT NULL THEN
  jsonb_build_object('snapshot',a.snapshot,'analysis',a.analysis,'markdown',a.markdown)
  END AS alternate`;
const selectedLanguage = 'COALESCE($3::text,v.language)';
const matchesLanguage = '($3::text IS NULL OR $3=v.language OR $3=a.language)';
const localizedDiagnostics = diagnostic.split(',').map((field) =>
  'CASE WHEN $3=a.language THEN a.' + field + ' ELSE p.' + field + ' END AS ' + field
).join(',');
const updatePdf = [...diagnostic.split(','), 'bytes'].map((field) =>
  field + '=EXCLUDED.' + field,
).join(',');

function versionFields<T extends { kind: 'profile' | null }>(
  { kind, ...fields }: T,
): Omit<T, 'kind'> & { kind?: 'profile' } {
  return kind ? { ...fields, kind } : fields;
}

function diagnosticValues(pdf: CvPdfResult) {
  return [pdf.renderer, pdf.sha256, pdf.page_count, pdf.extracted_text, pdf.missing_contact, pdf.bytes];
}

@Injectable()
export class NodiaCvPdfVersionsStore {
  async prepared(
    manager: EntityManager,
    draft: DraftIdentity,
    input: PreparedIdentity,
  ) {
    const [row] = await manager.query<CvPdfArtifact[]>(
      `SELECT ${selection} FROM nodia_cv_draft_pdfs
       WHERE generation_id=$1 AND owner_user_id=$2 AND review_revision=$3 AND template=$4 AND renderer=$5`,
      [
        draft.id,
        draft.owner_user_id,
        draft.review_revision,
        input.template,
        input.renderer,
      ],
    );
    return row;
  }

  async insertPrepared(
    manager: EntityManager,
    draft: DraftIdentity,
    id: string,
    template: CvPdfTemplate,
    pdf: RenderedPdf,
  ) {
    const [row] = await manager.query<CvPdfArtifact[]>(
      `INSERT INTO nodia_cv_draft_pdfs
        (id,generation_id,owner_user_id,review_revision,template,language,
         renderer,sha256,page_count,extracted_text,missing_contact,bytes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING ${selection}`,
      [
        id,
        draft.id,
        draft.owner_user_id,
        draft.review_revision,
        template,
        draft.language,
        pdf.renderer,
        pdf.sha256,
        pdf.page_count,
        pdf.extracted_text,
        pdf.missing_contact,
        pdf.bytes,
      ],
    );
    return row;
  }

  async draftPdf(manager: EntityManager, draft: DraftIdentity, id: string) {
    const [row] = await manager.query<CvDraftPdfBytes[]>(
      `SELECT ${selection},bytes FROM nodia_cv_draft_pdfs
       WHERE generation_id=$1 AND owner_user_id=$2 AND review_revision=$3 AND id=$4`,
      [draft.id, draft.owner_user_id, draft.review_revision, id],
    );
    return row;
  }

  async list(
    manager: EntityManager,
    owner: string,
    page: number,
    limit: number,
  ) {
    const [result] = await manager.query<
      { total: number; items: CvVersionSummaryJson[] }[]
    >(
      `SELECT
        (SELECT count(*)::int FROM nodia_cv_versions WHERE owner_user_id=$1) AS total,
        ARRAY(SELECT row_to_json(page) FROM (
          SELECT ${summary},v.language,${kindProjection} FROM nodia_cv_versions v
          ${alternateJoin} WHERE v.owner_user_id=$1
          ORDER BY v.version_number DESC OFFSET $2 LIMIT $3
        ) page) AS items`,
      [owner, (page - 1) * limit, limit],
    );
    return {
      items: result.items.map((item) => ({
        ...versionFields(item),
        created_at: new Date(item.created_at),
        synced_at: item.synced_at ? new Date(item.synced_at) : null,
        published_at: item.published_at ? new Date(item.published_at) : null,
      })),
      total: result.total,
      page,
      limit,
    };
  }

  async detail(manager: EntityManager, owner: string, id: string, language?: CvPdfLanguage) {
    const [row] = await manager.query<CvVersionRow<NodiaCvVersionDetailDto>[]>(
      `SELECT ${summary},${selectedLanguage} AS language,${kindProjection},${localizedDiagnostics},
         CASE WHEN $3=a.language THEN CASE WHEN a.markdown IS NULL THEN a.analysis END
              WHEN v.markdown IS NULL THEN v.analysis END AS analysis
       FROM nodia_cv_versions v
       JOIN nodia_cv_version_pdfs p ON p.version_id=v.id AND p.owner_user_id=v.owner_user_id
       ${alternateJoin}
       WHERE v.owner_user_id=$1 AND v.id=$2 AND ${matchesLanguage}`,
      [owner, id, language ?? null],
    );
    return row && versionFields(row);
  }

  async versionSource(manager: EntityManager, owner: string, id: string, lock = false) {
    const [row] = await manager.query<CvVersionRow<CvSavedDraftSource>[]>(
      `SELECT ${summary},v.language,${kindProjection},v.snapshot,v.analysis,v.markdown,${alternateProjection}
       FROM nodia_cv_versions v ${alternateJoin}
       WHERE v.owner_user_id=$1 AND v.id=$2 ${lock ? 'FOR UPDATE OF v' : ''}`,
      [owner, id],
    );
    return row && versionFields(row);
  }

  async publishedSource(manager: EntityManager, slug: string, language?: CvPdfLanguage) {
    const [row] = await manager.query<CvPublishedSource[]>(
      `SELECT v.owner_user_id::text AS owner_user_id,v.template,v.content_revision,
         array_remove(ARRAY[v.language,a.language],NULL) AS available_languages,
         CASE WHEN $2::text IS NULL OR $2=v.language THEN v.snapshot
              WHEN $2=a.language THEN a.snapshot END AS snapshot,
         CASE WHEN $2::text IS NULL OR $2=v.language THEN v.markdown
              WHEN $2=a.language THEN a.markdown END AS markdown
       FROM nodia_cv_versions v ${alternateJoin}
       WHERE v.public_slug=$1 AND v.published_at IS NOT NULL`,
      [slug, language ?? null],
    );
    return row;
  }

  async hasVersion(manager: EntityManager, owner: string, id: string) {
    const [row] = await manager.query<{ exists: boolean }[]>(
      'SELECT EXISTS (SELECT 1 FROM nodia_cv_versions WHERE owner_user_id=$1 AND id=$2)',
      [owner, id],
    );
    return row?.exists === true;
  }

  async versionPdf(manager: EntityManager, owner: string, id: string, language?: CvPdfLanguage) {
    return this.readPdf(manager, 'v.owner_user_id=$1 AND v.id=$2', [owner, id], language);
  }

  async publishedPdf(manager: EntityManager, slug: string, revision: number, language?: CvPdfLanguage) {
    return this.readPdf(
      manager, 'v.public_slug=$1 AND v.content_revision=$2 AND v.published_at IS NOT NULL',
      [slug, revision], language,
    );
  }

  private async readPdf(
    manager: EntityManager,
    scope: string,
    identity: [string, string | number],
    language?: CvPdfLanguage,
  ) {
    const [row] = await manager.query<CvSavedPdfBytes[]>(
      `SELECT CASE WHEN $3=a.language THEN a.bytes ELSE p.bytes END AS bytes,
         CASE WHEN $3=a.language THEN a.sha256 ELSE p.sha256 END AS sha256,
         ${selectedLanguage} AS language,v.version_number
       FROM nodia_cv_versions v JOIN nodia_cv_version_pdfs p
         ON p.version_id=v.id AND p.owner_user_id=v.owner_user_id
       ${alternateJoin}
       WHERE ${scope} AND ${matchesLanguage}`,
      [...identity, language ?? null],
    );
    return row;
  }

  async lockVersions(manager: EntityManager, owner: string) {
    await manager.query(
      `INSERT INTO nodia_cv_version_counters(owner_user_id) VALUES ($1)
       ON CONFLICT DO NOTHING`,
      [owner],
    );
    await manager.query(
      'SELECT last_number FROM nodia_cv_version_counters WHERE owner_user_id=$1 FOR UPDATE',
      [owner],
    );
  }

  async nextNumber(manager: EntityManager, owner: string) {
    const [row] = await manager.query<{ last_number: number }[]>(
      'SELECT last_number FROM nodia_cv_version_counters WHERE owner_user_id=$1',
      [owner],
    );
    return (row?.last_number ?? 0) + 1;
  }

  async nameExists(manager: EntityManager, owner: string, name: string, except?: string) {
    // Older entries derive their labels in the client's UI language.
    const title = `COALESCE(NULLIF(v.vacancy_title, ''), v.profile_name)`;
    const isGeneral = `v.snapshot->>'kind'='profile'`;
    const [row] = await manager.query<{ exists: boolean }[]>(
      `SELECT EXISTS (
        SELECT 1 FROM nodia_cv_versions v
        WHERE v.owner_user_id=$1 AND v.id IS DISTINCT FROM $3::uuid AND (
          lower(v.name)=lower($2::text)
          OR (v.name IS NULL AND lower($2::text) IN (
            lower(normalize('Versión ' || v.version_number || ' · ' || CASE WHEN ${isGeneral} THEN 'CV general' ELSE ${title} END)),
            lower(normalize('Version ' || v.version_number || ' · ' || CASE WHEN ${isGeneral} THEN 'General CV' ELSE ${title} END))
          ))
        )
      )`,
      [owner, name, except ?? null],
    );
    return row?.exists === true;
  }

  async renameVersion(manager: EntityManager, owner: string, id: string, name: string) {
    const [row] = await manager.query<CvVersionRow<NodiaCvVersionSummaryDto>[]>(
      `WITH renamed AS (
        UPDATE nodia_cv_versions v SET name=$3
        WHERE v.owner_user_id=$1 AND v.id=$2
        RETURNING v.*
      ) SELECT ${summary},v.language,${kindProjection} FROM renamed v ${alternateJoin}`,
      [owner, id, name],
    );
    return row && versionFields(row);
  }

  async receipt(manager: EntityManager, owner: string, key: string) {
    const [row] = await manager.query<
      { version_id: string; request_hash: string }[]
    >(
      'SELECT version_id,request_hash FROM nodia_cv_version_save_receipts WHERE owner_user_id=$1 AND request_key=$2',
      [owner, key],
    );
    return row;
  }

  async addReceipt(
    manager: EntityManager,
    owner: string,
    key: string,
    id: string,
    hash: string,
  ) {
    await manager.query(
      `INSERT INTO nodia_cv_version_save_receipts (owner_user_id,request_key,version_id,request_hash)
       VALUES ($1,$2,$3,$4)`,
      [owner, key, id, hash],
    );
  }

  async versionByArtifact(
    manager: EntityManager,
    owner: string,
    artifact: string,
  ) {
    const [row] = await manager.query<{
      id: string;
      name: string | null;
      source_artifact_id: string;
      alternate_artifact_id: string | null;
    }[]>(
      `SELECT id,name,source_artifact_id,alternate_artifact_id FROM nodia_cv_versions
       WHERE owner_user_id=$1 AND (source_artifact_id=$2 OR alternate_artifact_id=$2)`,
      [owner, artifact],
    );
    return row;
  }

  async insertVersion(
    manager: EntityManager,
    draft: DraftIdentity &
      Pick<CvGenerationRow, 'vacancy_title' | 'vacancy_company'>,
    pdf: CvPdfArtifact,
    version: {
      id: string;
      name?: string;
      profileName: string;
      snapshot: unknown;
      analysis: NodiaCvVersionAnalysisDto | null;
      alternateArtifactId?: string;
    },
  ) {
    await manager.query(
      `WITH next AS (
        UPDATE nodia_cv_version_counters SET last_number=last_number+1 WHERE owner_user_id=$2
        RETURNING last_number
      )
      INSERT INTO nodia_cv_versions
        (id,owner_user_id,version_number,source_artifact_id,profile_name,
         vacancy_title,vacancy_company,language,template,snapshot,analysis,name,alternate_artifact_id,synced_at)
      SELECT $1,$2,next.last_number,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,
             CASE WHEN ($9::jsonb)->>'kind'='profile' THEN clock_timestamp() END FROM next`,
      [
        version.id,
        draft.owner_user_id,
        pdf.id,
        version.profileName,
        draft.vacancy_title,
        draft.vacancy_company,
        draft.language,
        pdf.template,
        JSON.stringify(version.snapshot),
        version.analysis ? JSON.stringify(version.analysis) : null,
        version.name ?? null,
        version.alternateArtifactId ?? null,
      ],
    );
    await manager.query(
      `INSERT INTO nodia_cv_version_pdfs (version_id,owner_user_id,${diagnostic},bytes)
       SELECT $1,$2,${diagnostic},bytes FROM nodia_cv_draft_pdfs
       WHERE id=$3 AND generation_id=$4 AND owner_user_id=$2 AND review_revision=$5`,
      [
        version.id,
        draft.owner_user_id,
        pdf.id,
        draft.id,
        draft.review_revision,
      ],
    );
  }

  async putLocale(
    manager: EntityManager,
    owner: string,
    id: string,
    locale: CvVersionLocale,
    pdf: CvPdfResult,
    primary: boolean,
  ) {
    const snapshot = JSON.stringify(locale.snapshot);
    const analysis = locale.analysis ? JSON.stringify(locale.analysis) : null;
    if (primary) {
      await manager.query(
        `UPDATE nodia_cv_versions SET language=$3,snapshot=$4::jsonb,analysis=$5::jsonb,markdown=$6
         WHERE owner_user_id=$1 AND id=$2`,
        [owner, id, locale.snapshot.language, snapshot, analysis, locale.markdown],
      );
      await manager.query(
        `INSERT INTO nodia_cv_version_pdfs (owner_user_id,version_id,${diagnostic},bytes)
         VALUES ($1,$2,'a4',$3,$4,$5,$6,$7,$8)
         ON CONFLICT (version_id) DO UPDATE SET ${updatePdf}`,
        [owner, id, ...diagnosticValues(pdf)],
      );
      return;
    }

    await manager.query(
      `INSERT INTO nodia_cv_version_alternates
        (owner_user_id,version_id,language,snapshot,analysis,markdown,${diagnostic},bytes)
       VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,'a4',$7,$8,$9,$10,$11,$12)
       ON CONFLICT (version_id) DO UPDATE SET language=EXCLUDED.language,
         snapshot=EXCLUDED.snapshot,analysis=EXCLUDED.analysis,markdown=EXCLUDED.markdown,${updatePdf}`,
      [owner, id, locale.snapshot.language, snapshot, analysis, locale.markdown, ...diagnosticValues(pdf)],
    );
  }

  async removeAlternate(manager: EntityManager, owner: string, id: string) {
    await manager.query(
      'DELETE FROM nodia_cv_version_alternates WHERE owner_user_id=$1 AND version_id=$2',
      [owner, id],
    );
  }

  async advanceContent(manager: EntityManager, owner: string, id: string, profileName?: string) {
    await manager.query(
      `UPDATE nodia_cv_versions SET content_revision=content_revision+1,
         profile_name=COALESCE($3::text, profile_name),
         synced_at=CASE WHEN $3::text IS NOT NULL THEN clock_timestamp() ELSE synced_at END
       WHERE owner_user_id=$1 AND id=$2`,
      [owner, id, profileName ?? null],
    );
  }

  async setPublication(
    manager: EntityManager,
    owner: string,
    id: string,
    published: boolean,
    slug: string,
  ) {
    await manager.query(
      `UPDATE nodia_cv_versions
       SET public_slug=CASE WHEN $3 THEN coalesce(public_slug,$4::uuid) ELSE public_slug END,
           published_at=CASE WHEN $3 THEN coalesce(published_at,clock_timestamp()) END
       WHERE owner_user_id=$1 AND id=$2`,
      [owner, id, published, slug],
    );
  }

  async isPublishedRevision(manager: EntityManager, slug: string, revision: number) {
    const [row] = await manager.query<{ exists: boolean }[]>(
      `SELECT EXISTS (SELECT 1 FROM nodia_cv_versions
        WHERE public_slug=$1 AND content_revision=$2 AND published_at IS NOT NULL)`,
      [slug, revision],
    );
    return row?.exists === true;
  }

  async duplicate(manager: EntityManager, owner: string, from: string, id: string) {
    await manager.query(
      `WITH next AS (
        UPDATE nodia_cv_version_counters SET last_number=last_number+1 WHERE owner_user_id=$2
        RETURNING last_number
      )
      INSERT INTO nodia_cv_versions
        (id,owner_user_id,version_number,source_artifact_id,profile_name,vacancy_title,vacancy_company,
         language,template,snapshot,analysis,markdown,synced_at)
      SELECT $1,$2,next.last_number,$1,v.profile_name,v.vacancy_title,v.vacancy_company,
         v.language,v.template,v.snapshot,v.analysis,v.markdown,v.synced_at
      FROM next,nodia_cv_versions v WHERE v.owner_user_id=$2 AND v.id=$3`,
      [id, owner, from],
    );
    await manager.query(
      `INSERT INTO nodia_cv_version_pdfs (version_id,owner_user_id,${diagnostic},bytes)
       SELECT $1,$2,${diagnostic},bytes FROM nodia_cv_version_pdfs
       WHERE owner_user_id=$2 AND version_id=$3`,
      [id, owner, from],
    );
    await manager.query(
      `INSERT INTO nodia_cv_version_alternates
        (version_id,owner_user_id,language,snapshot,analysis,markdown,${diagnostic},bytes)
       SELECT $1,$2,language,snapshot,analysis,markdown,${diagnostic},bytes FROM nodia_cv_version_alternates
       WHERE owner_user_id=$2 AND version_id=$3`,
      [id, owner, from],
    );
  }

  async versionDeletionIntent(manager: EntityManager, owner: string, id: string) {
    const [row] = await manager.query<{ id: string; now: Date }[]>(
      'SELECT id,clock_timestamp() AS now FROM nodia_cv_versions WHERE owner_user_id=$1 AND id=$2',
      [owner, id],
    );
    return row;
  }

  async deleteVersion(manager: EntityManager, owner: string, id: string) {
    const [row] = await manager.query<{ id: string }[]>(
      `WITH deleted AS (DELETE FROM nodia_cv_versions WHERE owner_user_id=$1 AND id=$2 RETURNING id)
       SELECT id FROM deleted`,
      [owner, id],
    );
    return Boolean(row);
  }
}
