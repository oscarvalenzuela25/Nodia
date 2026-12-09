import type { MigrationInterface, QueryRunner } from 'typeorm';

export class NameNodiaCvVersions1794250000000 implements MigrationInterface {
  name = 'NameNodiaCvVersions1794250000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE nodia_cv_versions ADD COLUMN name varchar(200);
      ALTER TABLE nodia_cv_versions ADD CONSTRAINT ck_nodia_cv_version_name
        CHECK (name IS NULL OR (length(name) > 0 AND name = btrim(name) AND name IS NFC NORMALIZED));
      CREATE UNIQUE INDEX uq_nodia_cv_version_owner_name
        ON nodia_cv_versions (owner_user_id, lower(name)) WHERE name IS NOT NULL;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE nodia_cv_versions IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(
      'SELECT EXISTS (SELECT 1 FROM nodia_cv_versions WHERE name IS NOT NULL) AS unsafe',
    );
    if (row?.unsafe !== false)
      throw new Error('nodiaCv:version_name_rollback_would_lose_data');
    await runner.query(`
      DROP INDEX uq_nodia_cv_version_owner_name;
      ALTER TABLE nodia_cv_versions DROP COLUMN name;
    `);
  }
}
