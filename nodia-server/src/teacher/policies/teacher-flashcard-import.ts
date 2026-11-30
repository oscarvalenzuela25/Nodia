import {
  FLASHCARD_IMPORT_MAX_BYTES,
  FLASHCARD_IMPORT_MAX_CARDS,
  type FlashcardDeckDefinition,
  type FlashcardImportCard,
} from '../types/teacher-flashcards.types.js';
import {
  flashcardBulkImportMaxBytes,
  flashcardBulkImportMaxCardsPerDeck,
  flashcardBulkImportMaxDecks,
} from '../teacher-flashcard-bulk-import.contract.js';
import {
  flashcardCollectionTitle,
  flashcardDeckDefinition,
  flashcardDeckId,
  flashcardSetId,
  readFlashcardSource,
} from './teacher-flashcards.js';
import {
  object,
  requireUuid,
  teacherError,
  text,
} from './teacher-validation.js';

type Destination =
  | { kind: 'existing'; deckId: string | null }
  | { kind: 'new'; deck: FlashcardDeckDefinition; setId?: string };

function readDestination(
  raw: unknown,
  allowSetAssignment: boolean,
): Destination {
  const input = object(raw, ['kind', 'deck_id', 'title', 'category', 'set_id']);
  if (input.kind === 'existing') {
    object(input, ['kind', 'deck_id']);
    return { kind: 'existing', deckId: flashcardDeckId(input.deck_id) };
  }
  if (input.kind === 'new') {
    object(input, ['kind', 'title', 'category', 'set_id']);
    if (!allowSetAssignment && input.set_id !== undefined)
      teacherError('invalid_input', 400);
    return {
      kind: 'new',
      deck: flashcardDeckDefinition(input.title, input.category),
      ...(input.set_id !== undefined && {
        setId: flashcardSetId(input.set_id),
      }),
    };
  }
  teacherError('invalid_input', 400);
}

function readCard(raw: unknown): FlashcardImportCard {
  const input = object(raw, ['question', 'answer', 'source']);
  return {
    question: text(input.question, 1, 2000),
    answer: text(input.answer, 1, 2000),
    source:
      input.source === undefined
        ? null
        : readFlashcardSource({ label: input.source }),
  };
}

export function readFlashcardImportContent(
  rawDestination: unknown,
  rawCards: unknown,
  allowSetAssignment = false,
) {
  const destination = readDestination(rawDestination, allowSetAssignment);
  if (
    !Array.isArray(rawCards) ||
    !rawCards.length ||
    rawCards.length > FLASHCARD_IMPORT_MAX_CARDS
  )
    teacherError('invalid_input', 400);
  const cards = rawCards.map(readCard);
  return { destination, cards };
}

export function readFlashcardImport(raw: unknown) {
  const input = object(raw, ['request_key', 'destination', 'cards']);
  const requestKey = requireUuid(input.request_key).toLowerCase();
  const { destination, cards } = readFlashcardImportContent(
    input.destination,
    input.cards,
    true,
  );
  if (Buffer.byteLength(JSON.stringify(input)) > FLASHCARD_IMPORT_MAX_BYTES)
    teacherError('flashcard_import_too_large', 413);
  return { requestKey, destination, cards };
}

export function readFlashcardSetImport(
  raw: unknown,
  format: 'legacy' | 'bulk' = 'legacy',
) {
  const input = object(raw, ['request_key', 'set', 'decks']);
  const requestKey = requireUuid(input.request_key).toLowerCase();
  const bulk = format === 'bulk';
  if (
    !bulk &&
    Buffer.byteLength(JSON.stringify(input)) > FLASHCARD_IMPORT_MAX_BYTES
  )
    teacherError('flashcard_import_too_large', 413);
  const set = flashcardCollectionTitle(object(input.set, ['title']).title);
  if (
    !Array.isArray(input.decks) ||
    !input.decks.length ||
    input.decks.length > flashcardBulkImportMaxDecks
  )
    teacherError('invalid_input', 400);
  const maxCards = bulk
    ? flashcardBulkImportMaxCardsPerDeck
    : FLASHCARD_IMPORT_MAX_CARDS;
  let cardCount = 0;
  const titles = new Set<string>();
  const decks = input.decks.map((rawDeck) => {
    const deck = object(rawDeck, ['title', 'category', 'cards']);
    const definition = flashcardDeckDefinition(deck.title, deck.category);
    if (titles.has(definition.normalizedTitle))
      teacherError('flashcard_deck_duplicate');
    titles.add(definition.normalizedTitle);
    if (
      !Array.isArray(deck.cards) ||
      !deck.cards.length ||
      deck.cards.length > maxCards
    )
      teacherError('invalid_input', 400);
    cardCount += deck.cards.length;
    if (!bulk && cardCount > FLASHCARD_IMPORT_MAX_CARDS)
      teacherError('invalid_input', 400);
    return { definition, cards: deck.cards.map(readCard) };
  });
  // All requests acquire unique deck titles in the same order.
  decks.sort((a, b) =>
    a.definition.normalizedTitle < b.definition.normalizedTitle ? -1 : 1,
  );
  if (
    bulk &&
    Buffer.byteLength(JSON.stringify(input)) > flashcardBulkImportMaxBytes
  )
    teacherError('flashcard_import_too_large', 413);
  return { requestKey, set, decks, cardCount };
}
