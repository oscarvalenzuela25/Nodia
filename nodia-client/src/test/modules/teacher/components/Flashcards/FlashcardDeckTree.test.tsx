import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { FlashcardDeckTree } from "../../../../../modules/teacher/components/Flashcards/FlashcardDeckTree";
import { unassignedDeckGroup } from "../../../../../modules/teacher/infrastructure/flashcardLibrary";
import type { FlashcardDeck, FlashcardSet } from "../../../../../modules/teacher/infrastructure/flashcards";
import i18n from "../../../../../translate";

const studySet: FlashcardSet = { id: "set", title: "Inglés en 30 días", deck_count: 31 };
const general: FlashcardDeck = { id: "general", title: "General", card_count: 1 };
const groups = Array.from({ length: studySet.deck_count }, (_, index): FlashcardDeck => ({
  id: "deck-" + (index + 1),
  title: "Día " + String(index + 1).padStart(2, "0"),
  set_id: studySet.id,
  card_count: 0,
}));
const sets = [studySet];
const decksBySet = new Map([[studySet.id, groups]]);
const categoryOptions = new Map([["vocabulario", "Vocabulario"]]);
const noop = () => {};

function TreeProbe({ onSelectDeck = noop, onDeleteDeck = noop, onSelectSet = noop, selectedDeckId, setsUnavailable = false }: {
  onSelectDeck?: (deck: FlashcardDeck) => void;
  onDeleteDeck?: (deck: FlashcardDeck) => void;
  onSelectSet?: (id: string) => void;
  selectedDeckId?: string;
  setsUnavailable?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const availableSets = setsUnavailable ? [] : sets;
  return <FlashcardDeckTree sets={availableSets} decksBySet={decksBySet} generalDeck={general} setOptions={availableSets} categoryOptions={categoryOptions}
    setFilter="" categoryFilter="" expandedSetIds={new Set(open ? [studySet.id] : [])} selectedDeckId={selectedDeckId}
    busy={false} setsUnavailable={setsUnavailable} onSetFilter={noop} onCategoryFilter={noop} onToggleSet={() => setOpen(value => !value)} onSelectSet={onSelectSet}
    onSelectDeck={onSelectDeck} onDeleteSet={noop} onDeleteDeck={onDeleteDeck} />;
}

it("selects an entire Set row with the keyboard and keeps expand and delete independent", async () => {
  const user = userEvent.setup();
  const onSelectSet = vi.fn();
  const onToggleSet = vi.fn();
  const onDeleteSet = vi.fn();
  const loose = { id: "loose", title: "Frases sueltas", card_count: 0, set_id: null };
  render(<FlashcardDeckTree sets={sets} decksBySet={new Map([...decksBySet, [unassignedDeckGroup, [loose]]])}
    generalDeck={general} setOptions={sets} categoryOptions={categoryOptions} setFilter="" categoryFilter=""
    selectedSetId={studySet.id} expandedSetIds={new Set([unassignedDeckGroup])} busy={false}
    onSetFilter={noop} onCategoryFilter={noop} onToggleSet={onToggleSet} onSelectSet={onSelectSet}
    onSelectDeck={noop} onDeleteSet={onDeleteSet} onDeleteDeck={noop} />);

  const expand = screen.getByRole("button", { name: "Desplegar " + studySet.title });
  const select = screen.getByRole("button", { name: new RegExp("^" + studySet.title) });
  const remove = screen.getByRole("button", { name: "Eliminar set " + studySet.title });
  expect(select).toHaveAttribute("aria-pressed", "true");
  expect(expand.parentElement).toBe(select.parentElement);
  expect(remove.parentElement).toBe(select.parentElement);
  await user.click(expand);
  await user.click(remove);
  expect(onToggleSet).toHaveBeenCalledExactlyOnceWith(studySet.id);
  expect(onDeleteSet).toHaveBeenCalledExactlyOnceWith(studySet);
  expect(onSelectSet).not.toHaveBeenCalled();

  select.focus();
  await user.keyboard(" ");
  expect(onSelectSet).toHaveBeenCalledExactlyOnceWith(studySet.id);
  expect(within(screen.getByRole("list", { name: "Mazos sin set" })).getByText(loose.title)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Eliminar set Mazos sin set" })).not.toBeInTheDocument();
});

it("previews four decks and the selected one, opening the full collection independently of deck actions", async () => {
  const user = userEvent.setup();
  const selectDeck = vi.fn();
  const deleteDeck = vi.fn();
  const selectSet = vi.fn();
  const { rerender } = render(<TreeProbe onSelectDeck={selectDeck} onDeleteDeck={deleteDeck} onSelectSet={selectSet} />);
  const branch = screen.getByRole("list", { name: studySet.title });
  expect(within(branch).getAllByRole("listitem")).toHaveLength(4);
  expect(within(branch).getByText("Día 04")).toBeVisible();
  expect(screen.queryByText("Día 31")).not.toBeInTheDocument();
  expect(within(branch).queryByText(i18n.t("teacher:flashcards.general"))).not.toBeInTheDocument();
  const generalRow = screen.getByText(i18n.t("teacher:flashcards.general")).closest("li");
  expect(generalRow).not.toBeNull();
  expect(within(generalRow!).getAllByRole("button")).toHaveLength(1);

  await user.click(screen.getByRole("button", { name: /^Ver los 31 mazos/ }));
  expect(selectSet).toHaveBeenCalledExactlyOnceWith(studySet.id);
  expect(selectDeck).not.toHaveBeenCalled();
  rerender(<TreeProbe onSelectDeck={selectDeck} onDeleteDeck={deleteDeck} onSelectSet={selectSet} selectedDeckId={groups[30].id} />);
  expect(within(branch).getByText("Día 31")).toBeVisible();
  expect(within(branch).getAllByRole("listitem")).toHaveLength(5);
  expect(within(branch).getByRole("button", { name: /^Día 31/ })).toHaveAttribute("aria-pressed", "true");
  const deckRow = within(screen.getByText("Día 31").closest("li")!);
  await user.click(deckRow.getByRole("button", { name: i18n.t("teacher:flashcard_sets.delete_deck_label", { title: "Día 31" }) }));
  expect(deleteDeck).toHaveBeenCalledWith(groups[30]);
  expect(selectDeck).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: i18n.t("teacher:flashcard_sets.collapse", { title: studySet.title }) }));
  expect(screen.queryByText("Día 31")).not.toBeInTheDocument();
});

it("keeps known decks navigable while Set metadata is unavailable", async () => {
  const user = userEvent.setup();
  const selectDeck = vi.fn();
  const selectSet = vi.fn();
  render(<TreeProbe onSelectDeck={selectDeck} onSelectSet={selectSet} selectedDeckId={groups[10].id} setsUnavailable />);
  expect(screen.getByRole("button", { name: i18n.t("teacher:flashcard_sets.set_filter") })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: i18n.t("teacher:flashcard_sets.category_filter") })).toHaveAttribute("aria-disabled", "false");
  expect(screen.getByRole("list", { name: i18n.t("teacher:flashcards.decks") })).toContainElement(screen.getByText("Día 11"));
  await user.click(screen.getByText("Día 11"));
  expect(selectDeck).toHaveBeenCalledWith(groups[10]);
  await user.click(screen.getByRole("button", { name: /^Ver los 31 mazos/ }));
  expect(selectSet).toHaveBeenCalledExactlyOnceWith(studySet.id);
});

it("closes the mobile explorer after browsing a deck and restores the toggle's focus", async () => {
  const user = userEvent.setup();
  const selectDeck = vi.fn();
  const media = vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: query.includes("max-width"), media: query, onchange: null, addListener: noop, removeListener: noop,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: () => false,
  }));
  try {
    render(<TreeProbe onSelectDeck={selectDeck} />);
    const toggle = screen.getByRole("button", { name: i18n.t("teacher:flashcard_sets.tree") });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByText("Día 01"));
    expect(selectDeck).toHaveBeenCalledWith(groups[0]);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  } finally {
    media.mockRestore();
  }
});
