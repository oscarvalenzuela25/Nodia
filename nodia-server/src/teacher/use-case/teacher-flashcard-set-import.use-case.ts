import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { readFlashcardSetImport } from '../policies/teacher-flashcard-import.js';
import { hash, teacherError } from '../policies/teacher-validation.js';
import { TeacherFlashcardSetImportStore } from '../teacher-flashcard-set-import.store.js';
import { TeacherFlashcardsStore } from '../teacher-flashcards.store.js';
import { TeacherService } from '../teacher.service.js';

@Injectable()
export class TeacherFlashcardSetImportUseCase {
  constructor(
    private readonly teacher: TeacherService,
    private readonly flashcards: TeacherFlashcardsStore,
    private readonly imports: TeacherFlashcardSetImportStore,
  ) {}

  execute(
    actor: ActorReference,
    input: unknown,
    format: 'legacy' | 'bulk' = 'legacy',
  ) {
    const { requestKey, set, decks, cardCount } = readFlashcardSetImport(
      input,
      format,
    );
    const digest = hash({ set, decks });
    return this.teacher.scope(actor, null, async ({ manager, actor }) => {
      const scope = { manager, owner: actor.actorId };
      await this.flashcards.lockCreation(scope, 'set:' + requestKey, 'import');
      const previous = await this.imports.receipt(scope, requestKey);
      if (previous) {
        if (!previous.set_id) teacherError('flashcard_set_deleted', 410);
        if (previous.request_hash !== digest)
          teacherError('idempotency_conflict');
        return {
          set: {
            id: previous.set_id,
            title: previous.set_title ?? set.title,
            deck_count: previous.deck_count ?? decks.length,
          },
          imported_count: cardCount,
        };
      }
      const target = await this.flashcards.findOrCreateSet(scope, set);
      const deckIds = await this.imports.createDecks(
        scope,
        target.id,
        decks.map((deck) => deck.definition),
      );
      for (const { definition, cards } of decks) {
        const deckId = deckIds.get(definition.normalizedTitle);
        if (!deckId) teacherError('flashcard_deck_duplicate');
        await this.flashcards.importCards(
          scope,
          deckId,
          cards.map((card) => ({
            ...card,
            request_hash: hash({ ...card, deckId, image: null }),
          })),
        );
      }
      const importedSet = {
        ...target,
        deck_count: await this.flashcards.setDeckCount(scope, target.id),
      };
      await this.imports.record(scope, requestKey, digest, importedSet);
      return { set: importedSet, imported_count: cardCount };
    });
  }
}
