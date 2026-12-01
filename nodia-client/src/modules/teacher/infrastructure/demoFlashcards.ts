import { z } from "zod";
import { DemoStorageError, readDemoRecord, writeDemoAggregate } from "../../../demo/demoStorage";
import {
  flashcardCategoryLimit, flashcardDeckSchema, flashcardDeckTitleLimit, flashcardGeneralDeck,
  flashcardImageByteLimit, flashcardPageSize, flashcardSchema, flashcardSetSchema, flashcardSourceLabelLimit, flashcardTextLimit,
  type Flashcard, type FlashcardDeck, type FlashcardDeckFields, type FlashcardDraft, type FlashcardImageWrite,
  type FlashcardPage, type FlashcardSet, type FlashcardUpdate,
} from "./flashcards";
import {
  fitsFlashcardImportRequest, flashcardCollectionTitleKey, flashcardImportBatchSchema,
  flashcardImportReceiptSchema, flashcardSetImportReceiptSchema, normalizeFlashcardCollectionText,
  type FlashcardImportBatch, type FlashcardImportReceipt,
} from "./flashcardImport";

const libraryStore = "teacherFlashcards";
const imageStore = "teacherFlashcardImages";
const textSchema = (limit: number) => z.string().trim().min(1).max(limit)
  .refine(text => !text.includes("\0") && !/[\uD800-\uDFFF]/u.test(text));
const localSource = z.strictObject({ label: textSchema(flashcardSourceLabelLimit) });
const storedCard = flashcardSchema.extend({
  question: textSchema(flashcardTextLimit), answer: textSchema(flashcardTextLimit),
  revision: z.number().int().min(1).max(2_147_483_647), source: localSource.nullable(), imageKey: z.uuid().nullable(),
});
const receiptHash = z.string().regex(/^[a-f0-9]{64}$/);
const librarySchema = z.object({
  version: z.literal(1),
  decks: z.array(flashcardDeckSchema.omit({ card_count: true }).refine(deck => deck.id !== flashcardGeneralDeck)),
  sets: z.array(flashcardSetSchema.omit({ deck_count: true })),
  cards: z.array(storedCard),
  created: z.record(z.uuid(), z.object({ id: z.uuid(), hash: receiptHash })),
  imports: z.record(z.uuid(), z.object({ hash: receiptHash, receipt: z.union([flashcardImportReceiptSchema, flashcardSetImportReceiptSchema]) })),
  reviews: z.record(z.uuid(), z.object({ id: z.uuid(), remembered: z.boolean(), reviewedAt: z.iso.datetime() })),
});

type Library = z.infer<typeof librarySchema>;
type StoredCard = z.infer<typeof storedCard>;
type Deck = Library["decks"][number];
type SetEntry = Library["sets"][number];

export type FlashcardWrite =
  | { kind: "deck"; fields: FlashcardDeckFields }
  | { kind: "edit-deck"; id: string; fields: FlashcardDeckFields }
  | { kind: "set"; title: string }
  | { kind: "delete-deck" | "delete-set"; id: string }
  | { kind: "import"; batch: FlashcardImportBatch; requestKey: string }
  | { kind: "create"; draft: FlashcardDraft; requestKey: string }
  | { kind: "update"; id: string; patch: FlashcardUpdate }
  | { kind: "delete"; id: string }
  | { kind: "review"; id: string; remembered: boolean; requestKey: string };

function valid<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DemoStorageError("invalid");
  return result.data;
}

function readLibrary(value: unknown): Library {
  if (value === undefined) return { version: 1, decks: [], sets: [], cards: [], created: {}, imports: {}, reviews: {} };
  const library = valid(librarySchema, value);
  const sets = new Set(library.sets.map(set => set.id));
  const decks = new Set(library.decks.map(deck => deck.id));
  const cards = new Set(library.cards.map(card => card.id));
  const imageKeys = library.cards.flatMap(card => card.imageKey ? [card.imageKey] : []);
  if (sets.size !== library.sets.length || decks.size !== library.decks.length || cards.size !== library.cards.length ||
      new Set(imageKeys).size !== imageKeys.length ||
      new Set(library.sets.map(set => flashcardCollectionTitleKey(set.title))).size !== sets.size ||
      new Set(library.decks.map(deck => flashcardCollectionTitleKey(deck.title))).size !== decks.size ||
      library.decks.some(deck => deck.set_id && !sets.has(deck.set_id) || flashcardCollectionTitleKey(deck.title) === flashcardGeneralDeck) ||
      library.cards.some(card => Boolean(card.image) !== Boolean(card.imageKey) || card.deck_id !== flashcardGeneralDeck && !decks.has(card.deck_id)) ||
      Object.values(library.reviews).some(review => !cards.has(review.id))) throw new DemoStorageError("invalid");
  return library;
}

export async function readDemoFlashcards(signal: AbortSignal) {
  return readLibrary(await readDemoRecord(libraryStore, "current", signal));
}

const generalDeck: Deck = { id: flashcardGeneralDeck, title: "General", category: null, set_id: null };
const deckCount = (library: Library, deck: Deck): FlashcardDeck =>
  ({ ...deck, card_count: library.cards.filter(card => card.deck_id === deck.id).length });
const setCount = (library: Library, set: SetEntry): FlashcardSet =>
  ({ ...set, deck_count: library.decks.filter(deck => deck.set_id === set.id).length });

export function demoDecks(library: Library): FlashcardDeck[] {
  const counts = new Map<string, number>();
  for (const { deck_id } of library.cards) counts.set(deck_id, (counts.get(deck_id) ?? 0) + 1);
  return [generalDeck, ...library.decks].map(deck => ({ ...deck, card_count: counts.get(deck.id) ?? 0 }));
}

export function demoSets(library: Library): FlashcardSet[] {
  const counts = new Map<string, number>();
  for (const { set_id } of library.decks) if (set_id) counts.set(set_id, (counts.get(set_id) ?? 0) + 1);
  return library.sets.map(set => ({ ...set, deck_count: counts.get(set.id) ?? 0 }))
    .sort((a, b) => flashcardCollectionTitleKey(a.title).localeCompare(flashcardCollectionTitleKey(b.title)) || a.id.localeCompare(b.id));
}

export function demoCardPage(library: Library, deckId: string, page: number): FlashcardPage {
  const matching = library.cards.filter(card => card.deck_id === deckId);
  const offset = (page - 1) * flashcardPageSize;
  return { data: matching.slice(offset, offset + flashcardPageSize), meta: { page, total: matching.length, total_pages: Math.ceil(matching.length / flashcardPageSize) } };
}

export function demoFlashcardImageKey(card: Flashcard | undefined): string | undefined {
  if (card?.image && "imageKey" in card && typeof card.imageKey === "string") return card.imageKey;
}

export async function readDemoFlashcardImage(id: string, signal: AbortSignal): Promise<Blob> {
  const blob = await readDemoRecord(imageStore, id, signal);
  if (!(blob instanceof Blob) || blob.type !== "image/webp" || !blob.size || blob.size > flashcardImageByteLimit) throw new DemoStorageError("invalid");
  return blob;
}

function findDeck(library: Library, id: string): Deck {
  if (id === flashcardGeneralDeck) return generalDeck;
  const deck = library.decks.find(candidate => candidate.id === id);
  if (!deck) throw new DemoStorageError("conflict");
  return deck;
}

function findCard(library: Library, id: string): StoredCard {
  const card = library.cards.find(candidate => candidate.id === id);
  if (!card) throw new DemoStorageError("conflict");
  return card;
}

function collectionText(value: string, max: number): string {
  const text = textSchema(max);
  return valid(text, normalizeFlashcardCollectionText(valid(text, value)));
}

function collectionTitle(value: string): string {
  const title = collectionText(value, flashcardDeckTitleLimit);
  valid(textSchema(160), flashcardCollectionTitleKey(title));
  return title;
}

function makeSet(library: Library, title: string, allowExisting: boolean): SetEntry {
  const normalized = collectionTitle(title);
  const existing = library.sets.find(set => flashcardCollectionTitleKey(set.title) === flashcardCollectionTitleKey(normalized));
  if (existing) {
    if (allowExisting) return existing;
    throw new DemoStorageError("conflict");
  }
  const set = { id: crypto.randomUUID(), title: normalized };
  library.sets.push(set);
  return set;
}

function putDeck(library: Library, fields: FlashcardDeckFields, existing?: Deck): FlashcardDeck {
  const title = collectionTitle(fields.title);
  const key = flashcardCollectionTitleKey(title);
  if (key === flashcardGeneralDeck || library.decks.some(deck => deck.id !== existing?.id && flashcardCollectionTitleKey(deck.title) === key))
    throw new DemoStorageError("conflict");
  const setId = fields.set_id === undefined ? existing?.set_id ?? null : fields.set_id;
  if (setId && !library.sets.some(set => set.id === setId)) throw new DemoStorageError("conflict");
  const category = fields.category === undefined ? existing?.category ?? null
    : fields.category === null ? null : collectionText(fields.category, flashcardCategoryLimit);
  const deck = { id: existing?.id ?? crypto.randomUUID(), title, category, set_id: setId };
  library.decks = [...library.decks.filter(item => item.id !== deck.id), deck];
  return deckCount(library, deck);
}

function decodedImage(image: FlashcardImageWrite | null | undefined): Blob | undefined {
  if (!image) return undefined;
  if (image.data.length > 4 * Math.ceil(flashcardImageByteLimit / 3)) throw new DemoStorageError("invalid");
  try {
    const decoded = atob(image.data);
    if (decoded.length > flashcardImageByteLimit || !decoded.startsWith("RIFF") || decoded.slice(8, 12) !== "WEBP")
      throw new DemoStorageError("invalid");
    const bytes = Uint8Array.from(decoded, char => char.charCodeAt(0));
    return new Blob([bytes], { type: "image/webp" });
  } catch {
    throw new DemoStorageError("invalid");
  }
}

function makeCard(library: Library, draft: FlashcardDraft | FlashcardUpdate, images: IDBObjectStore,
  blob: Blob | undefined, existing?: StoredCard): StoredCard {
  const deckId = findDeck(library, draft.deck_id ?? existing?.deck_id ?? flashcardGeneralDeck).id;
  if (existing && (draft as FlashcardUpdate).revision !== existing.revision) throw new DemoStorageError("conflict");
  const currentSide = "image_side" in draft && draft.image_side !== undefined ? draft.image_side : existing?.image?.side;
  const side = draft.image === undefined ? currentSide : draft.image?.side;
  const imageKey = blob ? crypto.randomUUID() : draft.image === null ? null : existing?.imageKey ?? null;
  const card = valid(storedCard, {
    id: existing?.id ?? crypto.randomUUID(), deck_id: deckId,
    question: draft.question ?? existing?.question, answer: draft.answer ?? existing?.answer,
    source: draft.source === undefined ? existing?.source ?? null : draft.source,
    revision: (existing?.revision ?? 0) + 1, image: imageKey && side ? { side } : null, imageKey,
  });
  if (Boolean(card.image) !== Boolean(card.imageKey)) throw new DemoStorageError("invalid");
  if (blob && imageKey) images.put(blob, imageKey);
  if (existing?.imageKey && existing.imageKey !== imageKey) images.delete(existing.imageKey);
  return card;
}

function removeCards(library: Library, images: IDBObjectStore, removing: ReadonlySet<string>): void {
  for (const card of library.cards) if (removing.has(card.id) && card.imageKey) images.delete(card.imageKey);
  library.cards = library.cards.filter(card => !removing.has(card.id));
  library.reviews = Object.fromEntries(Object.entries(library.reviews).filter(([, review]) => !removing.has(review.id)));
  // Creation/import receipts are retained so deleting their destination never makes a replay create it again.
}

function removeDecks(library: Library, images: IDBObjectStore, decks: ReadonlySet<string>): void {
  removeCards(library, images, new Set(library.cards.filter(card => decks.has(card.deck_id)).map(card => card.id)));
  library.decks = library.decks.filter(deck => !decks.has(deck.id));
}

function saveImport(library: Library, batch: FlashcardImportBatch, images: IDBObjectStore): FlashcardImportReceipt {
  type CardInput = Extract<FlashcardImportBatch, { cards: unknown }>["cards"];
  const newCards: StoredCard[] = [];
  function addCards(deckId: string, cards: CardInput) {
    for (const { question, answer, source } of cards) newCards.push(makeCard(library, {
      deck_id: deckId, question, answer, source: source ? { label: source } : null,
    }, images, undefined));
  }
  if ("set" in batch) {
    const set = makeSet(library, batch.set.title, true);
    for (const { title, category, cards } of batch.decks) addCards(putDeck(library, { title, category, set_id: set.id }).id, cards);
    library.cards.unshift(...newCards);
    return { set: setCount(library, set), imported_count: newCards.length };
  }
  const { destination } = batch;
  const deck = destination.kind === "new" ? putDeck(library, destination) : findDeck(library, destination.deck_id);
  addCards(deck.id, batch.cards);
  library.cards.unshift(...newCards);
  return { deck: deckCount(library, deck), imported_count: newCards.length };
}

async function requestDigest(value: unknown): Promise<string> {
  const json = JSON.stringify(value);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

function applyWrite(library: Library, images: IDBObjectStore, intent: FlashcardWrite, hash: string, blob?: Blob) {
  switch (intent.kind) {
    case "set": return { kind: intent.kind, data: setCount(library, makeSet(library, intent.title, false)) } as const;
    case "deck": return { kind: intent.kind, data: putDeck(library, intent.fields) } as const;
    case "edit-deck": {
      if (intent.id === flashcardGeneralDeck) throw new DemoStorageError("invalid");
      return { kind: intent.kind, data: putDeck(library, intent.fields, findDeck(library, intent.id)) } as const;
    }
    case "delete-deck": {
      if (intent.id === flashcardGeneralDeck) throw new DemoStorageError("invalid");
      findDeck(library, intent.id);
      removeDecks(library, images, new Set([intent.id]));
      return { kind: intent.kind, id: intent.id } as const;
    }
    case "delete-set": {
      if (!library.sets.some(set => set.id === intent.id)) throw new DemoStorageError("conflict");
      removeDecks(library, images, new Set(library.decks.filter(deck => deck.set_id === intent.id).map(deck => deck.id)));
      library.sets = library.sets.filter(set => set.id !== intent.id);
      return { kind: intent.kind, id: intent.id } as const;
    }
    case "create": {
      const saved = library.created[intent.requestKey];
      if (saved) {
        if (saved.hash !== hash) throw new DemoStorageError("conflict");
        return { kind: intent.kind, data: findCard(library, saved.id) } as const;
      }
      const card = makeCard(library, intent.draft, images, blob);
      library.cards.unshift(card);
      library.created[intent.requestKey] = { id: card.id, hash };
      return { kind: intent.kind, data: card } as const;
    }
    case "update": {
      const updated = makeCard(library, intent.patch, images, blob, findCard(library, intent.id));
      library.cards = library.cards.map(card => card.id === updated.id ? updated : card);
      return { kind: intent.kind, data: updated } as const;
    }
    case "delete": {
      findCard(library, intent.id);
      removeCards(library, images, new Set([intent.id]));
      return { kind: intent.kind } as const;
    }
    case "import": {
      const saved = library.imports[intent.requestKey];
      if (saved) {
        if (saved.hash !== hash) throw new DemoStorageError("conflict");
        const { receipt } = saved;
        if ("deck" in receipt) findDeck(library, receipt.deck.id);
        else if (!library.sets.some(set => set.id === receipt.set.id)) throw new DemoStorageError("conflict");
        return { kind: intent.kind, data: receipt } as const;
      }
      const receipt = saveImport(library, intent.batch, images);
      library.imports[intent.requestKey] = { hash, receipt };
      return { kind: intent.kind, data: receipt } as const;
    }
    case "review": {
      findCard(library, intent.id);
      const previous = library.reviews[intent.requestKey];
      if (previous && (previous.id !== intent.id || previous.remembered !== intent.remembered)) throw new DemoStorageError("conflict");
      if (!previous) library.reviews[intent.requestKey] = {
        id: intent.id, remembered: valid(z.boolean(), intent.remembered), reviewedAt: new Date().toISOString(),
      };
      return { kind: intent.kind } as const;
    }
  }
}

export async function executeDemoFlashcard(intent: FlashcardWrite, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if ("requestKey" in intent) valid(z.uuid(), intent.requestKey);
  const blob = intent.kind === "create" ? decodedImage(intent.draft.image) : intent.kind === "update" ? decodedImage(intent.patch.image) : undefined;
  if (intent.kind === "import") {
    const batch = valid(flashcardImportBatchSchema, intent.batch);
    if (!fitsFlashcardImportRequest(batch)) throw new DemoStorageError("invalid");
    intent = { ...intent, batch };
  }
  const hash = intent.kind === "create" ? await requestDigest(intent.draft) : intent.kind === "import" ? await requestDigest(intent.batch) : "";
  return writeDemoAggregate(libraryStore, (current, transaction) => {
    const data = readLibrary(current);
    const result = applyWrite(data, transaction.objectStore(imageStore), intent, hash, blob);
    return { data, result };
  }, signal);
}
