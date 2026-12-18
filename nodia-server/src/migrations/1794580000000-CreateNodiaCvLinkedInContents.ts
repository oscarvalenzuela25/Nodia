import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNodiaCvLinkedInContents1794580000000 implements MigrationInterface {
  name = 'CreateNodiaCvLinkedInContents1794580000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE nodia_cv_linkedin_contents (
        profile_id uuid PRIMARY KEY REFERENCES nodia_cv_profiles(id) ON DELETE CASCADE,
        revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
        schema_version smallint NOT NULL DEFAULT 1 CHECK (schema_version > 0),
        variants jsonb NOT NULL CHECK (
          jsonb_typeof(variants) = 'object'
            AND variants ?| ARRAY['es', 'en']
            AND variants - ARRAY['es', 'en'] = '{}'::jsonb
        ),
        updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE nodia_cv_linkedin_contents IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM nodia_cv_linkedin_contents) THEN
          RAISE EXCEPTION 'Preserve Nodia CV LinkedIn content before reverting';
        END IF;
      END $$;
      DROP TABLE nodia_cv_linkedin_contents;
    `);
  }
}
