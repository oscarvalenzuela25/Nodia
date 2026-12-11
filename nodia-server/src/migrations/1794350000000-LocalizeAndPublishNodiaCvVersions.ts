import type { MigrationInterface, QueryRunner } from 'typeorm';

export class LocalizeAndPublishNodiaCvVersions1794350000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(
      `
      ALTER TABLE nodia_cv_versions
        ADD COLUMN content_revision integer NOT NULL DEFAULT 1 CHECK (content_revision > 0),
        ADD COLUMN markdown text CHECK (octet_length(markdown) BETWEEN 1 AND 96000),
        ADD COLUMN synced_at timestamptz,
        ADD COLUMN public_slug uuid UNIQUE,
        ADD COLUMN published_at timestamptz,
        ADD COLUMN alternate_artifact_id uuid,
        ADD CONSTRAINT ck_nodia_cv_publication_slug CHECK (
          published_at IS NULL OR public_slug IS NOT NULL
        ),
        ADD CONSTRAINT ck_nodia_cv_distinct_artifacts CHECK (
          alternate_artifact_id IS DISTINCT FROM source_artifact_id
        );

      CREATE UNIQUE INDEX uq_nodia_cv_version_alternate_artifact
        ON nodia_cv_versions(owner_user_id, alternate_artifact_id)
        WHERE alternate_artifact_id IS NOT NULL;

      CREATE TABLE nodia_cv_version_alternates (
        version_id uuid PRIMARY KEY,
        owner_user_id bigint NOT NULL,
        language text NOT NULL CHECK (language IN ('es','en')),
        snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object' AND
          snapshot->>'language'=language AND octet_length(snapshot::text)<=262144),
        analysis jsonb CHECK (jsonb_typeof(analysis)='object' AND octet_length(analysis::text)<=262144),
        markdown text CHECK (octet_length(markdown) BETWEEN 1 AND 96000),
        format text NOT NULL CHECK (format = 'a4'),
        renderer varchar(120) NOT NULL CHECK (length(renderer) > 0),
        sha256 char(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
        page_count integer NOT NULL CHECK (page_count BETWEEN 1 AND 12),
        extracted_text text NOT NULL CHECK (octet_length(extracted_text) BETWEEN 1 AND 100000),
        missing_contact boolean NOT NULL,
        bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 262144),
        FOREIGN KEY (version_id, owner_user_id)
          REFERENCES nodia_cv_versions(id, owner_user_id) ON DELETE CASCADE
      );
      `,
    );
  }

  async down(runner: QueryRunner) {
    await runner.query(
      `
      LOCK TABLE nodia_cv_versions, nodia_cv_version_alternates IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT 1 FROM nodia_cv_version_alternates)
          OR EXISTS(SELECT 1 FROM nodia_cv_versions WHERE public_slug IS NOT NULL
            OR markdown IS NOT NULL OR synced_at IS NOT NULL OR content_revision <> 1
            OR alternate_artifact_id IS NOT NULL) THEN
          RAISE EXCEPTION 'Preserve localized Nodia CV content and publication addresses before reverting';
        END IF;
      END $guard$;
      DROP TABLE nodia_cv_version_alternates;
      DROP INDEX uq_nodia_cv_version_alternate_artifact;
      ALTER TABLE nodia_cv_versions
        DROP CONSTRAINT ck_nodia_cv_publication_slug,
        DROP CONSTRAINT ck_nodia_cv_distinct_artifacts,
        DROP COLUMN alternate_artifact_id,
        DROP COLUMN published_at,
        DROP COLUMN public_slug,
        DROP COLUMN synced_at,
        DROP COLUMN markdown,
        DROP COLUMN content_revision;
      `,
    );
  }
}
