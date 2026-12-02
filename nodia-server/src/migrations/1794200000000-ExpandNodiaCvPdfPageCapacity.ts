import type { MigrationInterface, QueryRunner } from 'typeorm';

function replacePageCountConstraints(maximum: 4 | 12): string {
  return `
    ALTER TABLE nodia_cv_draft_pdfs
      DROP CONSTRAINT nodia_cv_draft_pdfs_page_count_check,
      ADD CONSTRAINT nodia_cv_draft_pdfs_page_count_check CHECK (page_count BETWEEN 1 AND ${maximum});
    ALTER TABLE nodia_cv_version_pdfs
      DROP CONSTRAINT nodia_cv_version_pdfs_page_count_check,
      ADD CONSTRAINT nodia_cv_version_pdfs_page_count_check CHECK (page_count BETWEEN 1 AND ${maximum});
  `;
}

export class ExpandNodiaCvPdfPageCapacity1794200000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(replacePageCountConstraints(12));
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE nodia_cv_draft_pdfs, nodia_cv_version_pdfs IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS (SELECT 1 FROM nodia_cv_draft_pdfs WHERE page_count > 4)
          OR EXISTS (SELECT 1 FROM nodia_cv_version_pdfs WHERE page_count > 4) THEN
          RAISE EXCEPTION 'Preserve Nodia CV PDFs with more than four pages before reverting';
        END IF;
      END $guard$;
      ${replacePageCountConstraints(4)}
    `);
  }
}
