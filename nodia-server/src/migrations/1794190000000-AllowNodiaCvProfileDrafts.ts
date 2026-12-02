import type { MigrationInterface, QueryRunner } from 'typeorm';

const offerSource = `(source_version-ARRAY['id','template','offer_sha256'])='{}'::jsonb
  AND source_version->>'offer_sha256' ~ '^[0-9a-f]{64}$' AND offer_text=''`;
const profileSource = `(source_version-ARRAY['id','template','kind'])='{}'::jsonb
  AND source_version->>'kind'='profile' AND offer_text IS NULL
  AND vacancy_title IS NULL AND vacancy_company IS NULL
  AND purpose_version='cv_saved_version_copy'`;

function savedCopyConstraint(includeProfile: boolean) {
  return `
    ALTER TABLE nodia_cv_generations
      DROP CONSTRAINT ck_nodia_cv_version_draft,
      ADD CONSTRAINT ck_nodia_cv_version_draft CHECK (
        (state='expired' OR purpose_version<>'cv_saved_version_copy' OR source_version IS NOT NULL)
        AND (source_version IS NULL OR coalesce((
          jsonb_typeof(source_version)='object'
          AND source_version->>'id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
          AND source_version->>'template' IN ('classic','compact','editorial','contemporary','professional')
          AND ((${offerSource})${includeProfile ? ` OR (${profileSource})` : ''})
          AND state<>'expired' AND NOT qualification AND profile_id IS NULL
          AND profile_snapshot->>'id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
          AND profile_revision IS NOT NULL
          AND ((purpose_version='cv_saved_version_copy' AND state='ready' AND selection_snapshot IS NULL)
            OR purpose_version='cv_tailoring_edit')
        ),false))
      );`;
}

export class AllowNodiaCvProfileDrafts1794190000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ${savedCopyConstraint(true)}
      ALTER TABLE nodia_cv_generations ADD CONSTRAINT ck_nodia_cv_profile_draft CHECK (
        purpose_version<>'cv_profile_draft' OR (state IN ('ready','expired') AND NOT qualification
          AND source_version IS NULL AND offer_text IS NULL AND selection_snapshot IS NULL
          AND vacancy_title IS NULL AND vacancy_company IS NULL)
      );
      ALTER TABLE nodia_cv_versions ADD CONSTRAINT ck_nodia_cv_profile_version CHECK (
        snapshot->>'kind' IS DISTINCT FROM 'profile' OR (analysis IS NULL AND NOT (snapshot ? 'offer_sha256')
          AND vacancy_title IS NULL AND vacancy_company IS NULL)
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE nodia_cv_generations, nodia_cv_versions IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT 1 FROM nodia_cv_generations WHERE (purpose_version='cv_profile_draft' AND state<>'expired')
          OR source_version->>'kind'='profile')
          OR EXISTS(SELECT 1 FROM nodia_cv_versions WHERE snapshot->>'kind'='profile') THEN
          RAISE EXCEPTION 'Preserve Nodia CV profile drafts and versions before reverting';
        END IF;
      END $guard$;
      ALTER TABLE nodia_cv_generations DROP CONSTRAINT ck_nodia_cv_profile_draft;
      ALTER TABLE nodia_cv_versions DROP CONSTRAINT ck_nodia_cv_profile_version;
      ${savedCopyConstraint(false)}
    `);
  }
}
