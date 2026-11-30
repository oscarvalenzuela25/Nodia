import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type {
  Flashcard,
  FlashcardCollectionTitle,
  FlashcardCreate,
  FlashcardDeck,
  FlashcardDeckDefinition,
  FlashcardDeckPatch,
  FlashcardImageSide,
  FlashcardImportCard,
  FlashcardImportResult,
  FlashcardPage,
  FlashcardPatch,
  FlashcardSet,
} from './types/teacher-flashcards.types.js';

export type FlashcardScope = { manager: EntityManager; owner: string };
export const FLASHCARD_PAGE_SIZE = 12;
export const FLASHCARD_DECK_PAGE_SIZE = 50;

type FlashcardImportReceipt =
  (FlashcardImportResult & { request_hash: string }) | { request_hash: null };

const cardColumns = `c.id, COALESCE(c.deck_id::text, 'general') AS deck_id,
  c.question, c.answer, c.revision,
  CASE WHEN c.image_side IS NOT NULL THEN jsonb_build_object('side', c.image_side) END AS image,
  CASE WHEN c.source IS NULL THEN NULL
    WHEN c.source ? 'anchor' AND EXISTS (
      SELECT 1 FROM teacher_sessions s
      JOIN teacher_content_versions v ON v.session_id = s.id
        AND v.id = (c.source->'anchor'->>'content_version_id')::uuid
      WHERE s.id = (c.source->'anchor'->>'session_id')::uuid
        AND s.owner_user_id = c.owner_user_id
        AND NOT EXISTS (
          SELECT 1 FROM teacher_attempts a
          WHERE a.session_id = s.id AND a.scope = 'section_final' AND a.is_active
        )
    ) THEN jsonb_build_object('label', c.source->'label', 'anchor', c.source->'anchor')
    ELSE jsonb_build_object('label', c.source->'label')
  END AS source`;

@Injectable()
export class TeacherFlashcardsStore {
  decks({ manager, owner }: FlashcardScope): Promise<FlashcardDeck[]> {
    return manager.query(
      `WITH counts AS (
         SELECT deck_id, count(*)::int AS card_count FROM teacher_flashcards
         WHERE owner_user_id = $1 GROUP BY deck_id
       ), decks AS (
         SELECT 'general' AS id, 'General' AS title,
           NULL::varchar AS category, NULL::uuid AS set_id,
           COALESCE((SELECT card_count FROM counts WHERE deck_id IS NULL), 0) AS card_count, 0 AS ordering
         UNION ALL
         SELECT d.id::text, d.title, d.category, d.set_id, COALESCE(counts.card_count, 0), 1 AS ordering
         FROM teacher_flashcard_decks d LEFT JOIN counts ON counts.deck_id = d.id
         WHERE d.owner_user_id = $1
       )
       SELECT id, title, category, set_id, card_count FROM decks ORDER BY ordering, lower(title), id`,
      [owner],
    );
  }

  async deckPage({ manager, owner }: FlashcardScope, page: number) {
    const [result]: { data: FlashcardDeck[]; total: number }[] =
      await manager.query(
        `WITH decks AS MATERIALIZED (
           SELECT NULL::uuid AS deck_id, 'General' AS title, NULL::varchar AS category,
             NULL::uuid AS set_id, 0 AS ordering
           UNION ALL
           SELECT id, title, category, set_id, 1 AS ordering
           FROM teacher_flashcard_decks WHERE owner_user_id = $1
         ), page AS MATERIALIZED (
           SELECT * FROM decks ORDER BY ordering, lower(title), deck_id LIMIT $2 OFFSET $3
         ), projected AS (
           SELECT COALESCE(p.deck_id::text, 'general') AS id, p.title, p.category, p.set_id, p.ordering,
             CASE WHEN p.deck_id IS NULL THEN
               (SELECT count(*)::int FROM teacher_flashcards WHERE owner_user_id = $1 AND deck_id IS NULL)
             ELSE
               (SELECT count(*)::int FROM teacher_flashcards WHERE owner_user_id = $1 AND deck_id = p.deck_id)
             END AS card_count
           FROM page p
         )
         SELECT COALESCE(jsonb_agg(to_jsonb(projected) - 'ordering'
           ORDER BY ordering, lower(title), id), '[]'::jsonb) AS data,
           (SELECT count(*)::int FROM decks) AS total
         FROM projected`,
        [
          owner,
          FLASHCARD_DECK_PAGE_SIZE,
          (page - 1) * FLASHCARD_DECK_PAGE_SIZE,
        ],
      );
    return {
      data: result.data,
      meta: {
        page,
        total: result.total,
        total_pages: Math.ceil(result.total / FLASHCARD_DECK_PAGE_SIZE),
      },
    };
  }

  async createDeck(
    { manager, owner }: FlashcardScope,
    { title, normalizedTitle, category }: FlashcardDeckDefinition,
    setId: string | null,
  ): Promise<FlashcardDeck | undefined> {
    const [deck]: FlashcardDeck[] = await manager.query(
      `INSERT INTO teacher_flashcard_decks (owner_user_id, title, normalized_title, category, set_id)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (owner_user_id, normalized_title) DO NOTHING
       RETURNING id, title, category, set_id, 0 AS card_count`,
      [owner, title, normalizedTitle, category, setId],
    );
    return deck;
  }

  async patchDeck(
    { manager, owner }: FlashcardScope,
    deckId: string,
    patch: FlashcardDeckPatch,
  ): Promise<FlashcardDeck | undefined> {
    const [deck]: FlashcardDeck[] = await manager.query(
      `WITH updated AS (
         UPDATE teacher_flashcard_decks
         SET title = COALESCE($3, title), normalized_title = COALESCE($4, normalized_title),
           category = CASE WHEN $5 THEN $6::varchar ELSE category END,
           set_id = CASE WHEN $7 THEN $8::uuid ELSE set_id END
         WHERE owner_user_id = $1 AND id = $2
         RETURNING id, title, category, set_id
       )
       SELECT updated.*, (SELECT count(*)::int FROM teacher_flashcards
         WHERE owner_user_id = $1 AND deck_id = $2) AS card_count
       FROM updated`,
      [
        owner,
        deckId,
        patch.title ?? null,
        patch.normalizedTitle ?? null,
        patch.category !== undefined,
        patch.category ?? null,
        patch.setId !== undefined,
        patch.setId ?? null,
      ],
    );
    return deck;
  }

  async deleteDeck(scope: FlashcardScope, deckId: string) {
    return this.removeDecks(scope, [deckId]);
  }

  private async removeDecks(scope: FlashcardScope, deckIds: readonly string[]) {
    const { manager, owner } = scope;
    await this.removeCards(scope, 'deck_id', deckIds);
    // Preserve the import key in the same transaction to prevent replay into General
    // or recreating the deleted destination after a response is lost.
    await manager.query(
      `UPDATE teacher_flashcard_import_requests SET deck_id = NULL, request_hash = NULL
       WHERE owner_user_id = $1 AND deck_id = ANY($2::uuid[])`,
      [owner, deckIds],
    );
    await manager.query(
      'DELETE FROM teacher_flashcard_decks WHERE owner_user_id = $1 AND id = ANY($2::uuid[])',
      [owner, deckIds],
    );
  }

  async lockDeck(
    { manager, owner }: FlashcardScope,
    deckId: string,
    mode: 'update' | 'key-share',
  ) {
    const [row]: { id: string }[] = await manager.query(
      `SELECT id FROM teacher_flashcard_decks WHERE owner_user_id = $1 AND id = $2
       FOR ${mode === 'update' ? 'UPDATE' : 'KEY SHARE'}`,
      [owner, deckId],
    );
    return Boolean(row);
  }

  sets({ manager, owner }: FlashcardScope): Promise<FlashcardSet[]> {
    return manager.query(
      `SELECT s.id, s.title, count(d.id)::int AS deck_count
       FROM teacher_flashcard_sets s LEFT JOIN teacher_flashcard_decks d
         ON d.owner_user_id = s.owner_user_id AND d.set_id = s.id
       WHERE s.owner_user_id = $1
       GROUP BY s.id ORDER BY lower(s.title), s.id`,
      [owner],
    );
  }

  async createSet(
    { manager, owner }: FlashcardScope,
    { title, normalizedTitle }: FlashcardCollectionTitle,
  ): Promise<FlashcardSet | undefined> {
    const [set]: FlashcardSet[] = await manager.query(
      `INSERT INTO teacher_flashcard_sets (owner_user_id, title, normalized_title)
       VALUES ($1, $2, $3) ON CONFLICT (owner_user_id, normalized_title) DO NOTHING
       RETURNING id, title, 0 AS deck_count`,
      [owner, title, normalizedTitle],
    );
    return set;
  }

  async findOrCreateSet(
    { manager, owner }: FlashcardScope,
    { title, normalizedTitle }: FlashcardCollectionTitle,
  ): Promise<Pick<FlashcardSet, 'id' | 'title'>> {
    // Use the conflicting row in the same statement and keep its title and lock.
    const [set]: Pick<FlashcardSet, 'id' | 'title'>[] = await manager.query(
      `INSERT INTO teacher_flashcard_sets AS existing (owner_user_id, title, normalized_title)
       VALUES ($1, $2, $3) ON CONFLICT (owner_user_id, normalized_title)
       DO UPDATE SET title = existing.title RETURNING id, title`,
      [owner, title, normalizedTitle],
    );
    return set;
  }

  async setDeckCount({ manager, owner }: FlashcardScope, setId: string) {
    const [result]: { count: number }[] = await manager.query(
      `SELECT count(*)::int AS count FROM teacher_flashcard_decks
       WHERE owner_user_id = $1 AND set_id = $2`,
      [owner, setId],
    );
    return result.count;
  }

  async lockSet(
    { manager, owner }: FlashcardScope,
    setId: string,
    mode: 'update' | 'key-share' = 'key-share',
  ) {
    const [row]: { id: string }[] = await manager.query(
      `SELECT id FROM teacher_flashcard_sets WHERE owner_user_id = $1 AND id = $2
       FOR ${mode === 'update' ? 'UPDATE' : 'KEY SHARE'}`,
      [owner, setId],
    );
    return Boolean(row);
  }

  async deleteSet(scope: FlashcardScope, setId: string) {
    const { manager, owner } = scope;
    if (!(await this.lockSet(scope, setId, 'update'))) return false;
    // Block writes into this set, then drain writes into its decks before cleanup.
    const decks: { id: string }[] = await manager.query(
      `SELECT id FROM teacher_flashcard_decks WHERE owner_user_id = $1 AND set_id = $2
       ORDER BY id FOR UPDATE`,
      [owner, setId],
    );
    if (decks.length)
      await this.removeDecks(
        scope,
        decks.map((deck) => deck.id),
      );
    await manager.query(
      'DELETE FROM teacher_flashcard_sets WHERE owner_user_id = $1 AND id = $2',
      [owner, setId],
    );
    return true;
  }

  async hasDeck({ manager, owner }: FlashcardScope, deckId: string) {
    const [result]: { found: boolean }[] = await manager.query(
      'SELECT EXISTS (SELECT 1 FROM teacher_flashcard_decks WHERE owner_user_id = $1 AND id = $2) AS found',
      [owner, deckId],
    );
    return result.found;
  }

  async deck(
    { manager, owner }: FlashcardScope,
    deckId: string | null,
  ): Promise<FlashcardDeck | undefined> {
    const [result]: FlashcardDeck[] = await manager.query(
      `SELECT COALESCE(d.id::text, 'general') AS id, COALESCE(d.title, 'General') AS title,
         d.category, d.set_id, (SELECT count(*)::int FROM teacher_flashcards
           WHERE owner_user_id = $1 AND deck_id IS NOT DISTINCT FROM $2::uuid) AS card_count
       FROM (SELECT $2::uuid AS id) requested
       LEFT JOIN teacher_flashcard_decks d ON d.owner_user_id = $1 AND d.id = requested.id
       WHERE requested.id IS NULL OR d.id IS NOT NULL`,
      [owner, deckId],
    );
    return result;
  }

  async importReceipt(
    { manager, owner }: FlashcardScope,
    key: string,
  ): Promise<FlashcardImportReceipt | undefined> {
    const [receipt]: FlashcardImportReceipt[] = await manager.query(
      `SELECT r.request_hash, r.imported_count, CASE WHEN r.request_hash IS NOT NULL THEN jsonb_build_object(
           'id', COALESCE(r.deck_id::text, 'general'), 'title', COALESCE(d.title, 'General'),
           'category', d.category, 'set_id', d.set_id, 'card_count', r.card_count
         ) END AS deck
         FROM teacher_flashcard_import_requests r LEFT JOIN teacher_flashcard_decks d
           ON d.owner_user_id = r.owner_user_id AND d.id = r.deck_id
         WHERE r.owner_user_id = $1 AND r.request_key = $2`,
      [owner, key],
    );
    return receipt;
  }

  async recordImport(
    { manager, owner }: FlashcardScope,
    key: string,
    digest: string,
    deckId: string | null,
    result: FlashcardImportResult,
  ) {
    await manager.query(
      `INSERT INTO teacher_flashcard_import_requests
       (owner_user_id, request_key, request_hash, deck_id, card_count, imported_count)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        owner,
        key,
        digest,
        deckId,
        result.deck.card_count,
        result.imported_count,
      ],
    );
  }

  async importCards(
    { manager, owner }: FlashcardScope,
    deckId: string | null,
    cards: (FlashcardImportCard & { request_hash: string })[],
  ) {
    // All imported cards share a creation time. Assign UUIDs in list order.
    const ids = cards
      .map(() => randomUUID())
      .sort()
      .reverse();
    const rows = cards.map((card, index) => ({ ...card, id: ids[index] }));
    await manager.query(
      `WITH requested AS MATERIALIZED (
         SELECT * FROM jsonb_to_recordset($3::jsonb)
         AS entry(id uuid, question text, answer text, source jsonb, request_hash text)
       ), created AS (
         INSERT INTO teacher_flashcards (id, owner_user_id, deck_id, question, answer, source)
         SELECT id, $1, $2, question, answer, source FROM requested RETURNING id
       )
       INSERT INTO teacher_flashcard_create_requests (owner_user_id, request_key, card_id, request_hash)
       SELECT $1, gen_random_uuid(), created.id, requested.request_hash
       FROM created JOIN requested USING (id)`,
      [owner, deckId, JSON.stringify(rows)],
    );
  }

  async cards(
    { manager, owner }: FlashcardScope,
    deckId: string | null,
    page: number,
  ): Promise<FlashcardPage> {
    const [result]: { data: Flashcard[]; total: number }[] =
      await manager.query(
        `WITH page AS MATERIALIZED (
         SELECT id, owner_user_id, deck_id, question, answer, revision, image_side, source, created_at
         FROM teacher_flashcards
         WHERE owner_user_id = $1 AND deck_id IS NOT DISTINCT FROM $2::uuid
         ORDER BY created_at DESC, id DESC LIMIT $3 OFFSET $4
       ), projected AS (
         SELECT ${cardColumns}, c.created_at FROM page c
       ) SELECT COALESCE(jsonb_agg(to_jsonb(projected) - 'created_at'
         ORDER BY created_at DESC, id DESC), '[]'::jsonb) AS data,
         (SELECT count(*)::int FROM teacher_flashcards
          WHERE owner_user_id = $1 AND deck_id IS NOT DISTINCT FROM $2::uuid) AS total
       FROM projected`,
        [owner, deckId, FLASHCARD_PAGE_SIZE, (page - 1) * FLASHCARD_PAGE_SIZE],
      );
    return {
      data: result.data,
      meta: {
        page,
        total: result.total,
        total_pages: Math.ceil(result.total / FLASHCARD_PAGE_SIZE),
      },
    };
  }

  async card(
    { manager, owner }: FlashcardScope,
    id: string,
  ): Promise<Flashcard | undefined> {
    const [card]: Flashcard[] = await manager.query(
      `SELECT ${cardColumns} FROM teacher_flashcards c WHERE c.owner_user_id = $1 AND c.id = $2`,
      [owner, id],
    );
    return card;
  }

  async image(
    { manager, owner }: FlashcardScope,
    id: string,
  ): Promise<Buffer | undefined> {
    const [image]: { image_bytes: Buffer }[] = await manager.query(
      'SELECT image_bytes FROM teacher_flashcards WHERE owner_user_id = $1 AND id = $2 AND image_bytes IS NOT NULL',
      [owner, id],
    );
    return image?.image_bytes;
  }

  lockCreation(
    { manager, owner }: FlashcardScope,
    key: string,
    operation: 'create' | 'import' = 'create',
  ) {
    return manager.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`teacher-flashcard-${operation}:${owner}:${key}`],
    );
  }

  async creation({ manager, owner }: FlashcardScope, key: string) {
    const [entry]: { card_id: string; request_hash: string | null }[] =
      await manager.query(
        'SELECT card_id, request_hash FROM teacher_flashcard_create_requests WHERE owner_user_id = $1 AND request_key = $2',
        [owner, key],
      );
    return entry;
  }

  async creationKey({ manager, owner }: FlashcardScope, id: string) {
    const [entry]: { request_key: string }[] = await manager.query(
      'SELECT request_key FROM teacher_flashcard_create_requests WHERE owner_user_id = $1 AND card_id = $2',
      [owner, id],
    );
    return entry?.request_key;
  }

  async createCard(
    { manager, owner }: FlashcardScope,
    data: FlashcardCreate,
    key: string,
    digest: string,
  ) {
    const [entry]: { card_id: string }[] = await manager.query(
      `WITH created AS (
         INSERT INTO teacher_flashcards (owner_user_id, deck_id, question, answer, source, image_side, image_bytes)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
       )
       INSERT INTO teacher_flashcard_create_requests (owner_user_id, request_key, card_id, request_hash)
         SELECT $1, $8, id, $9 FROM created RETURNING card_id`,
      [
        owner,
        data.deckId,
        data.question,
        data.answer,
        data.source,
        data.image?.side ?? null,
        data.image?.bytes ?? null,
        key,
        digest,
      ],
    );
    return entry.card_id;
  }

  async lockCard({ manager, owner }: FlashcardScope, id: string) {
    const [entry]: {
      revision: number;
      image_side: FlashcardImageSide | null;
    }[] = await manager.query(
      'SELECT revision, image_side FROM teacher_flashcards WHERE owner_user_id = $1 AND id = $2 FOR NO KEY UPDATE',
      [owner, id],
    );
    return entry;
  }

  async patchCard(
    { manager, owner }: FlashcardScope,
    id: string,
    data: FlashcardPatch,
  ) {
    const changedSide =
      data.image !== undefined || data.imageSide !== undefined;
    const [row]: { id: string }[] = await manager.query(
      `WITH updated AS (
        UPDATE teacher_flashcards SET question = COALESCE($4, question), answer = COALESCE($5, answer),
          deck_id = CASE WHEN $6 THEN $7::uuid ELSE deck_id END,
          source = CASE WHEN $8 THEN $9::jsonb ELSE source END,
          image_bytes = CASE WHEN $10 THEN $11::bytea ELSE image_bytes END,
          image_side = CASE WHEN $12 THEN $13::text ELSE image_side END,
          revision = revision + 1
        WHERE owner_user_id = $1 AND id = $2 AND revision = $3 RETURNING id
       ) SELECT id FROM updated`,
      [
        owner,
        id,
        data.revision,
        data.question ?? null,
        data.answer ?? null,
        data.deckId !== undefined,
        data.deckId ?? null,
        data.source !== undefined,
        data.source ?? null,
        data.image !== undefined,
        data.image?.bytes ?? null,
        changedSide,
        data.image?.side ?? data.imageSide ?? null,
      ],
    );
    return Boolean(row);
  }

  deleteCard(scope: FlashcardScope, id: string) {
    return this.removeCards(scope, 'id', [id]);
  }

  private async removeCards(
    { manager, owner }: FlashcardScope,
    column: 'id' | 'deck_id',
    ids: readonly string[],
  ) {
    await manager.query(
      `WITH deleted AS (
        DELETE FROM teacher_flashcards WHERE owner_user_id = $1 AND ${column} = ANY($2::uuid[]) RETURNING id
       ) UPDATE teacher_flashcard_create_requests r SET request_hash = NULL
         FROM deleted WHERE r.owner_user_id = $1 AND r.card_id = deleted.id`,
      [owner, ids],
    );
  }

  async lockReviewCard({ manager, owner }: FlashcardScope, id: string) {
    const [card]: { id: string }[] = await manager.query(
      'SELECT id FROM teacher_flashcards WHERE owner_user_id = $1 AND id = $2 FOR KEY SHARE',
      [owner, id],
    );
    return Boolean(card);
  }

  async remember(
    { manager, owner }: FlashcardScope,
    cardId: string,
    requestKey: string,
    remembered: boolean,
  ) {
    const [result]: { card_id: string }[] = await manager.query(
      `INSERT INTO teacher_flashcard_reviews (owner_user_id, card_id, request_key, remembered)
       VALUES ($1, $2, $3, $4) ON CONFLICT (owner_user_id, request_key) DO NOTHING RETURNING card_id`,
      [owner, cardId, requestKey, remembered],
    );
    if (result) return true;
    const [previous]: { card_id: string; remembered: boolean }[] =
      await manager.query(
        'SELECT card_id, remembered FROM teacher_flashcard_reviews WHERE owner_user_id = $1 AND request_key = $2',
        [owner, requestKey],
      );
    return previous?.card_id === cardId && previous.remembered === remembered;
  }
}
