import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../config/httpFeedback";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange, refreshDemoQueries } from "../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../demo/demoStorage";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import i18n from "../../../translate";
import { readTeacherData } from "./services";
import {
  demoCardPage, demoDecks, demoFlashcardImageKey, demoSets, executeDemoFlashcard, readDemoFlashcards, readDemoFlashcardImage,
  type FlashcardWrite,
} from "./demoFlashcards";
import type { ZodType } from "zod";
import type { FlashcardImportBatch } from "./flashcardImport";
import {
  flashcardDecksSchema, flashcardPageSchema, flashcardSetsSchema,
  type Flashcard, type FlashcardDeckFields, type FlashcardDraft, type FlashcardPage, type FlashcardUpdate,
} from "./flashcards";
import {
  createFlashcard, createFlashcardDeck, createFlashcardSet, deleteFlashcard, deleteFlashcardCollection, flashcardDecksPath, flashcardSetsPath,
  flashcardsPath, importFlashcards, readFlashcardImage, recordFlashcardReview, updateFlashcard, updateFlashcardDeck,
} from "./flashcardServices";

const imageKey = "flashcards/image";
export const FlashcardDemoContext = createContext(false);
const demoKey = ["demo", "teacher-flashcards"] as const;
type DemoLibrary = Awaited<ReturnType<typeof readDemoFlashcards>>;
const notifiedDemoErrors = new WeakSet<object>();

function notifyDemoFlashcardError(error: unknown) {
  const key = demoStorageErrorKey(error);
  if (!key) return;
  if (error && typeof error === "object") {
    if (notifiedDemoErrors.has(error)) return;
    notifiedDemoErrors.add(error);
  }
  sileo.error({ title: i18n.t(key) });
}

function useFlashcardQuery<T>(path: string, schema: ZodType<T>, params: Record<string, unknown> | undefined,
  enabled: boolean, readLocal: (library: DemoLibrary) => T) {
  const demo = useContext(FlashcardDemoContext);
  const user = useAuthStore(state => state.user?.id);
  const session = useAuthStore(state => state.sessionVersion);
  const authenticated = useAuthStore(state => state.sessionStatus === "authenticated");
  const select = useCallback((data: unknown) => demo ? readLocal(data as DemoLibrary) : schema.parse(data), [demo, readLocal, schema]);
  const query = useQuery({
    queryKey: demo ? [...demoKey, "library"] : ["teacher", user, session, path, params],
    queryFn: ({ signal }) => demo ? readDemoFlashcards(signal) : readTeacherData(path, signal, params),
    select,
    enabled: enabled && (demo || Boolean(user && authenticated)),
    networkMode: demo ? "always" : undefined,
    meta: demo ? { errorNotification: "handled-locally" } : undefined,
    refetchOnReconnect: demo ? false : undefined,
    retry: false,
  });
  useEffect(() => {
    if (query.error) (demo ? notifyDemoFlashcardError : notifyHttpError)(query.error);
  }, [demo, query.error]);
  return query;
}

export const useFlashcardDecks = (enabled = true) => useFlashcardQuery(flashcardDecksPath, flashcardDecksSchema, undefined, enabled, demoDecks);

export const useFlashcardSets = (enabled = true) => useFlashcardQuery(flashcardSetsPath, flashcardSetsSchema, undefined, enabled, demoSets);

export function useFlashcards(deckId: string, page: number, enabled = true) {
  const readLocal = useCallback((library: DemoLibrary) => demoCardPage(library, deckId, page), [deckId, page]);
  return useFlashcardQuery(flashcardsPath, flashcardPageSchema, { deck_id: deckId, page }, Boolean(deckId && enabled), readLocal);
}

export function useFlashcardImage(card: Flashcard | undefined, enabled = true) {
  const demo = useContext(FlashcardDemoContext);
  const user = useAuthStore(state => state.user?.id);
  const session = useAuthStore(state => state.sessionVersion);
  const active = useAuthStore(hasActiveSession);
  const id = card?.id;
  const localId = demo ? demoFlashcardImageKey(card) : undefined;
  const [preview, setPreview] = useState<{ blob: Blob; url: string }>();
  const query = useQuery<string | Blob>({
    queryKey: demo ? [...demoKey, "image", localId] : ["teacher", user, session, imageKey, id, card?.revision],
    queryFn: ({ signal }) => {
      if (demo) {
        if (!localId) throw new DemoStorageError("invalid");
        return readDemoFlashcardImage(localId, signal);
      }
      if (!id) throw new Error("flashcard_identity_missing");
      return readFlashcardImage(id, signal);
    },
    enabled: enabled && (demo ? Boolean(localId) : Boolean(user && active && id && card?.image)),
    networkMode: demo ? "always" : undefined,
    meta: demo ? { errorNotification: "handled-locally" } : undefined,
    refetchOnReconnect: demo ? false : undefined,
    staleTime: 300_000,
    gcTime: 60_000,
    retry: false,
  });
  const blob = demo && enabled && !query.isError && query.data instanceof Blob ? query.data : undefined;
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const show = window.setTimeout(() => setPreview({ blob, url }), 0);
    return () => { window.clearTimeout(show); URL.revokeObjectURL(url); };
  }, [blob]);
  useEffect(() => { if (query.error) (demo ? notifyDemoFlashcardError : notifyHttpError)(query.error); }, [demo, query.error]);
  const src = demo ? blob && preview?.blob === blob ? preview.url : null : typeof query.data === "string" ? query.data : null;
  return { src, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch };
}

async function execute(intent: FlashcardWrite) {
  switch (intent.kind) {
    case "deck": return { kind: intent.kind, data: await createFlashcardDeck(intent.fields) } as const;
    case "edit-deck": return { kind: intent.kind, data: await updateFlashcardDeck(intent.id, intent.fields) } as const;
    case "set": return { kind: intent.kind, data: await createFlashcardSet(intent.title) } as const;
    case "delete-deck":
    case "delete-set":
      await deleteFlashcardCollection(intent.kind === "delete-deck" ? "decks" : "sets", intent.id);
      return { kind: intent.kind, id: intent.id } as const;
    case "import": return { kind: intent.kind, data: await importFlashcards(intent.batch, intent.requestKey) } as const;
    case "create": return { kind: intent.kind, data: await createFlashcard(intent.draft, intent.requestKey) } as const;
    case "update": return { kind: intent.kind, data: await updateFlashcard(intent.id, intent.patch) } as const;
    case "delete":
      await deleteFlashcard(intent.id);
      return { kind: intent.kind } as const;
    case "review":
      await recordFlashcardReview(intent.id, intent.remembered, intent.requestKey);
      return { kind: intent.kind } as const;
  }
}

const successKey = {
  deck: "teacher:flashcards.deck_created",
  "edit-deck": "teacher:flashcard_sets.deck_saved",
  set: "teacher:flashcard_sets.set_created",
  "delete-deck": "teacher:flashcard_sets.deck_deleted",
  "delete-set": "teacher:flashcard_sets.set_deleted",
  import: "teacher:flashcard_import.saved",
  create: "teacher:flashcards.saved",
  update: "teacher:flashcards.saved",
  delete: "teacher:flashcards.deleted",
  review: "teacher:flashcards.review_saved",
} as const;

export function useFlashcardWrites() {
  const demo = useContext(FlashcardDemoContext);
  const client = useQueryClient();
  const user = useAuthStore(state => state.user?.id);
  const session = useAuthStore(state => state.sessionVersion);
  const active = useAuthStore(hasActiveSession);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!demo) return;
    const scope = new AbortController();
    lifetime.current = scope;
    return () => { scope.abort(); lifetime.current = null; };
  }, [demo]);
  const { isPending, mutateAsync } = useMutation({
    mutationFn: async ({ intent, signal }: { intent: FlashcardWrite; signal?: AbortSignal }) => demo ? executeDemoFlashcard(intent, signal) : execute(intent),
    networkMode: demo ? "always" : undefined,
    retry: false,
  });
  const inFlight = useRef(false);
  const ownerKey = ["teacher", user, session] as const;
  const cardsKey = [...ownerKey, flashcardsPath] as const;
  const decksKey = [...ownerKey, flashcardDecksPath, undefined] as const;
  const setsKey = [...ownerKey, flashcardSetsPath, undefined] as const;

  const currentOwner = () => {
    const state = useAuthStore.getState();
    return Boolean(user && state.user?.id === user && state.sessionVersion === session && hasActiveSession(state));
  };

  const write = async (intent: FlashcardWrite) => {
    const signal = lifetime.current?.signal;
    const currentContext = () => demo ? Boolean(signal && !signal.aborted && canUseDemoData()) : currentOwner();
    if (inFlight.current || !currentContext()) return null;
    inFlight.current = true;
    try {
      const result = await mutateAsync({ intent, signal });
      if (demo) {
        await notifyDemoChange(client);
        if (!currentContext()) return null;
        sileo.success({ title: i18n.t(successKey[result.kind]) });
        return result;
      }
      if (!currentOwner()) return null;
      if (intent.kind === "delete") {
        const image = { queryKey: [...ownerKey, imageKey, intent.id] };
        await Promise.all([client.cancelQueries({ queryKey: cardsKey }), client.cancelQueries(image)]);
        if (!currentOwner()) return null;
        client.removeQueries(image);
        client.setQueriesData<FlashcardPage>({ queryKey: cardsKey }, page => {
          const current = flashcardPageSchema.safeParse(page);
          if (!current.success || !current.data.data.some(card => card.id === intent.id)) return page;
          return { ...current.data, data: current.data.data.filter(card => card.id !== intent.id) };
        });
      }
      if (result.kind === "deck" || result.kind === "edit-deck" || result.kind === "set" ||
        result.kind === "delete-deck" || result.kind === "delete-set") {
        await Promise.all([client.cancelQueries({ queryKey: decksKey }), client.cancelQueries({ queryKey: setsKey })]);
        if (!currentOwner()) return null;
        const cachedDecks = flashcardDecksSchema.safeParse(client.getQueryData(decksKey));
        const deletedDecks = result.kind === "delete-deck" ? [result.id] : result.kind === "delete-set" && cachedDecks.success
          ? cachedDecks.data.filter(deck => deck.set_id === result.id).map(deck => deck.id) : [];
        const deletedIds = new Set(deletedDecks);
        client.setQueryData(decksKey, (previous: unknown) => {
          const cached = flashcardDecksSchema.safeParse(previous);
          if (!cached.success) return previous;
          if (result.kind === "deck" || result.kind === "edit-deck") {
            return [...cached.data.filter(deck => deck.id !== result.data.id), result.data];
          }
          if (deletedIds.size) return cached.data.filter(deck => !deletedIds.has(deck.id));
          return previous;
        });
        client.setQueryData(setsKey, (previous: unknown) => {
          const cached = flashcardSetsSchema.safeParse(previous);
          if (!cached.success) return previous;
          if (result.kind === "set") return [...cached.data.filter(set => set.id !== result.data.id), result.data];
          if (result.kind === "delete-set") return cached.data.filter(set => set.id !== result.id);
          return previous;
        });
        for (const id of deletedDecks) {
          const queryKey = [...cardsKey, { deck_id: id }] as const;
          const matchingPages = client.getQueriesData({ queryKey });
          client.removeQueries({ queryKey });
          for (const [, value] of matchingPages) {
            const page = flashcardPageSchema.safeParse(value);
            if (!page.success) continue;
            for (const card of page.data.data) client.removeQueries({ queryKey: [...ownerKey, imageKey, card.id] });
          }
        }
        void client.invalidateQueries({ queryKey: setsKey });
      }
      if (result.kind === "import" && "set" in result.data) {
        const { set } = result.data;
        await client.cancelQueries({ queryKey: setsKey });
        if (!currentOwner()) return null;
        client.setQueryData(setsKey, (previous: unknown) => {
          const cached = flashcardSetsSchema.safeParse(previous);
          if (!cached.success || cached.data.some(item => item.id === set.id)) return previous;
          return [...cached.data, set];
        });
      }
      if (result.kind !== "review" && result.kind !== "set") void client.invalidateQueries({ queryKey: decksKey });
      if (result.kind === "import" || result.kind === "create" || result.kind === "update" || result.kind === "delete") {
        void client.invalidateQueries({ queryKey: cardsKey });
        if (result.kind === "import") void client.invalidateQueries({ queryKey: setsKey });
      }
      sileo.success({ title: i18n.t(successKey[result.kind]) });
      return result;
    } catch (error) {
      if (!currentContext()) return null;
      if (demo) {
        notifyDemoFlashcardError(error);
        if (demoStorageErrorKey(error) === "core:demo_storage_errors.conflict") await refreshDemoQueries(client);
      } else notifyHttpError(error);
      throw error;
    } finally {
      inFlight.current = false;
    }
  };

  return {
    busy: isPending || (!demo && !active),
    createDeck: async (fields: FlashcardDeckFields) => {
      const result = await write({ kind: "deck", fields });
      return result?.kind === "deck" ? result.data : null;
    },
    updateDeck: async (id: string, fields: FlashcardDeckFields) => {
      const result = await write({ kind: "edit-deck", id, fields });
      return result?.kind === "edit-deck" ? result.data : null;
    },
    createSet: async (title: string) => {
      const result = await write({ kind: "set", title });
      return result?.kind === "set" ? result.data : null;
    },
    deleteDeck: async (id: string) => Boolean(await write({ kind: "delete-deck", id })),
    deleteSet: async (id: string) => Boolean(await write({ kind: "delete-set", id })),
    importCards: async (batch: FlashcardImportBatch, requestKey: string) => {
      const result = await write({ kind: "import", batch, requestKey });
      return result?.kind === "import" ? result.data : null;
    },
    createCard: async (draft: FlashcardDraft, requestKey: string) => {
      const result = await write({ kind: "create", draft, requestKey });
      return result?.kind === "create" ? result.data : null;
    },
    updateCard: async (id: string, patch: FlashcardUpdate) => {
      const result = await write({ kind: "update", id, patch });
      return result?.kind === "update" ? result.data : null;
    },
    deleteCard: async (id: string) => Boolean(await write({ kind: "delete", id })),
    rateCard: async (id: string, remembered: boolean, requestKey: string) => Boolean(await write({ kind: "review", id, remembered, requestKey })),
  };
}
