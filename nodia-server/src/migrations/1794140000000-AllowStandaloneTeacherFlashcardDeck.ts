import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowStandaloneTeacherFlashcardDeck1794140000000
  implements MigrationInterface
{
  name = 'AllowStandaloneTeacherFlashcardDeck1794140000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      'ALTER TABLE teacher_flashcard_decks ALTER COLUMN set_id DROP NOT NULL',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      'ALTER TABLE teacher_flashcard_decks ALTER COLUMN set_id SET NOT NULL',
    );
  }
}
