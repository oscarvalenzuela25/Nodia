import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoCardPage, demoDecks, demoSets, executeDemoFlashcard, readDemoFlashcards } from "../../../../modules/teacher/infrastructure/demoFlashcards";

const storage = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock("../../../../demo/demoStorage", async importOriginal => {
  const actual = await importOriginal<typeof import("../../../../demo/demoStorage")>();
  return {
    ...actual,
    readDemoRecord: () => Promise.resolve(storage.current),
    writeDemoAggregate: async (_store: string, apply: (current: unknown, transaction: unknown) => { data: unknown; result: unknown }) => {
      const { data, result } = apply(storage.current, { objectStore: () => ({ delete: vi.fn(), put: vi.fn() }) });
      storage.current = data;
      return result;
    },
  };
});

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  storage.current = undefined;
});
afterEach(() => vi.unstubAllGlobals());

const library = () => readDemoFlashcards(new AbortController().signal);

describe("demo flashcard library rules", () => {
  it("keeps General outside Sets and only cascades a Set's own cards and review marks", async () => {
    const set = await executeDemoFlashcard({ kind: "set", title: "School" });
    const loose = await executeDemoFlashcard({ kind: "deck", fields: { title: "Independent" } });
    if (set.kind !== "set" || loose.kind !== "deck") throw new Error("Missing fixtures");
    const deck = await executeDemoFlashcard({ kind: "deck", fields: { title: "Math", set_id: set.data.id } });
    if (deck.kind !== "deck") throw new Error("Missing deck");
    const create = { kind: "create", requestKey: crypto.randomUUID(), draft: { question: "Q", answer: "A", deck_id: deck.data.id } } as const;
    const card = await executeDemoFlashcard(create);
    if (card.kind !== "create") throw new Error("Missing card");
    const review = { kind: "review", id: card.data.id, remembered: true, requestKey: crypto.randomUUID() } as const;
    await executeDemoFlashcard(review);
    await executeDemoFlashcard(review);
    let snapshot = await library();
    expect(Object.keys(snapshot.reviews)).toEqual([review.requestKey]);
    expect(demoSets(snapshot)).toMatchObject([{ id: set.data.id, deck_count: 1 }]);
    expect(demoDecks(snapshot)).toMatchObject([{ id: "general", card_count: 0 }, { id: loose.data.id }, { id: deck.data.id, card_count: 1 }]);

    await executeDemoFlashcard({ kind: "delete-set", id: set.data.id });
    await expect(executeDemoFlashcard(create)).rejects.toMatchObject({ code: "conflict" });
    snapshot = await library();
    expect(demoDecks(snapshot).map(item => item.id)).toEqual(["general", loose.data.id]);
    expect(snapshot.cards).toEqual([]);
    expect(snapshot.reviews).toEqual({});
  });

  it("preserves JSON order and the exact import receipt, and rejects a conflicting real destination", async () => {
    const request = {
      kind: "import",
      requestKey: crypto.randomUUID(),
      batch: { destination: { kind: "new", title: "Countries" }, cards: [
        { question: "First", answer: "A" }, { question: "Second", answer: "B" },
      ] },
    } as const;
    const intent = { ...request, batch: { ...request.batch, cards: [...request.batch.cards] } };
    const ack = await executeDemoFlashcard(intent);
    if (ack.kind !== "import" || !("deck" in ack.data)) throw new Error("Missing import receipt");
    expect(await executeDemoFlashcard(intent)).toEqual(ack);
    const stale = { ...intent, requestKey: crypto.randomUUID(), batch: { ...intent.batch, destination: { kind: "new", title: " COUNTRIES " } as const } };
    await expect(executeDemoFlashcard(stale)).rejects.toMatchObject({ code: "conflict" });
    expect(demoCardPage(await library(), ack.data.deck.id, 1).data.map(card => card.question)).toEqual(["First", "Second"]);
  });

  it("rejects stale revisions and private lesson links without changing stored data", async () => {
    const saved = await executeDemoFlashcard({ kind: "create", requestKey: crypto.randomUUID(), draft: { question: "Q", answer: "A" } });
    if (saved.kind !== "create") throw new Error("Missing fixture");
    const { id, revision } = saved.data;
    await executeDemoFlashcard({ kind: "update", id, patch: { answer: "Edited", revision } });
    await expect(executeDemoFlashcard({ kind: "update", id, patch: { answer: "Stale", revision } })).rejects.toMatchObject({ code: "conflict" });
    const anchor = { session_id: crypto.randomUUID(), content_version_id: crypto.randomUUID(), block_id: "1", selection: "Text" };
    await expect(executeDemoFlashcard({ kind: "update", id, patch: {
      revision: revision + 1, source: { label: "Private", anchor },
    } })).rejects.toMatchObject({ code: "invalid" });
    expect(demoCardPage(await library(), "general", 1).data[0]).toMatchObject({ answer: "Edited", source: null, revision: revision + 1 });
  });
});
