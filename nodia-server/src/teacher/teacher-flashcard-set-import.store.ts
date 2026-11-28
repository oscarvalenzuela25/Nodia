import { Injectable } from '@nestjs/common';
import type { FlashcardScope } from './teacher-flashcards.store.js';
import type {
  FlashcardDeckDefinition,
  FlashcardSet,
} from './types/teacher-flashcards.types.js';
import { teacherError } from './policies/teacher-validation.js';

@Injectable()
export class TeacherFlashcardSetImportStore {
  async createDecks(
    { manager, owner }: FlashcardScope,
    setId: string,
    decks: FlashcardDeckDefinition[],
  ) {
    const inserted: { id: string; normalized_title: string }[] =
      await manager.query(
        `INSERT INTO teacher_flashcard_decks (owner_user_id, set_id, title, normalized_title, category)
       SELECT $1, $2, title, normalized_title, category
       FROM jsonb_to_recordset($3::jsonb) AS input(title text, normalized_title text, category text)
       ORDER BY normalized_title COLLATE "C"
       ON CONFLICT (owner_user_id, normalized_title) DO NOTHING
       RETURNING id, normalized_title`,
        [
          owner,
          setId,
          JSON.stringify(
            decks.map(({ title, normalizedTitle, category }) => ({
              title,
              normalized_title: normalizedTitle,
              category,
            })),
          ),
        ],
      );
    // The surrounding transaction also rolls back the owning set on conflict.
    if (inserted.length !== decks.length)
      teacherError('flashcard_deck_duplicate');
    return new Map(inserted.map((deck) => [deck.normalized_title, deck.id]));
  }

  async receipt({ manager, owner }: FlashcardScope, key: string) {
    const [receipt]: {
      set_id: string | null;
      request_hash: string;
      set_title: string | null;
      deck_count: number | null;
    }[] = await manager.query(
      `SELECT set_id, request_hash, set_title, deck_count FROM teacher_flashcard_set_import_requests
         WHERE owner_user_id = $1 AND request_key = $2`,
      [owner, key],
    );
    return receipt;
  }

  async record(
    { manager, owner }: FlashcardScope,
    key: string,
    digest: string,
    set: FlashcardSet,
  ) {
    await manager.query(
      `INSERT INTO teacher_flashcard_set_import_requests
         (owner_user_id, request_key, request_hash, set_id, set_title, deck_count)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [owner, key, digest, set.id, set.title, set.deck_count],
    );
  }
}
