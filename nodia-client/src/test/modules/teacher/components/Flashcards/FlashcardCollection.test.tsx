import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import {
  FlashcardCollectionDeck, FlashcardCollectionFace, FlashcardCollectionItems, FlashcardCollectionViewToggle,
} from "../../../../../modules/teacher/components/Flashcards/FlashcardCollection";
import FlashcardRow from "../../../../../modules/teacher/components/Flashcards/FlashcardRow";

it("keeps the card openable when its image cannot decode and accepts a replacement URL", async () => {
  const user = userEvent.setup();
  const onOpen = vi.fn();
  const card = { question: "¿Dónde está la estación?", source: "Apuntes", hasImage: true, busy: false, onOpen };
  const { rerender } = render(<FlashcardCollectionFace {...card} mode="grid" imageSrc="blob:broken" />);
  const image = screen.getByAltText("");
  fireEvent.error(image);
  expect(image).not.toBeInTheDocument();
  expect(screen.getByText("Apuntes")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /¿Dónde está la estación\? Ver respuesta/ }));
  expect(onOpen).toHaveBeenCalledOnce();

  rerender(<FlashcardCollectionFace {...card} mode="list" imageSrc="blob:replacement" />);
  expect(screen.getByAltText("")).toHaveAttribute("src", "blob:replacement");
});

it("lets the card and its menu respond independently to keyboard actions", async () => {
  const user = userEvent.setup();
  const onOpen = vi.fn();
  const onEdit = vi.fn();
  const card = {
    id: "card", deck_id: "general", question: "¿Cómo saludas por la mañana?", answer: "Good morning.",
    revision: 1, image: null, source: null,
  };
  render(<QueryClientProvider client={new QueryClient()}>
    <FlashcardCollectionItems mode="grid">
      <FlashcardRow mode="grid" card={card} active={false} busy={false} onOpen={onOpen} onEdit={onEdit}
        onRegenerate={vi.fn()} onDelete={vi.fn()} />
    </FlashcardCollectionItems>
  </QueryClientProvider>);

  const open = screen.getByRole("button", { name: /saludas.*Ver respuesta/ });
  const actions = screen.getByRole("button", { name: /Acciones de la tarjeta/ });
  await user.tab();
  expect(open).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(onOpen).toHaveBeenCalledOnce();
  await user.tab();
  expect(actions).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(await screen.findByRole("menu")).toBeVisible();
  expect(onOpen).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("menuitem", { name: "Editar" }));
  await waitFor(() => expect(onEdit).toHaveBeenCalledOnce());
  expect(onOpen).toHaveBeenCalledOnce();
});

it.each(["grid", "list"] as const)("keeps choosing a deck separate from deleting it in %s view", async mode => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const onDelete = vi.fn();
  const deck = { id: "deck", title: "Frases para viajar", card_count: 0, category: "Inglés" };
  render(<FlashcardCollectionItems mode={mode}>
    <FlashcardCollectionDeck deck={deck} mode={mode} busy={false} onSelect={onSelect} onDelete={onDelete} />
  </FlashcardCollectionItems>);
  const openButton = screen.getByRole("button", { name: /^(?!Eliminar).*Frases para viajar/ });
  expect(openButton).toHaveAccessibleName(/0 tarjetas/);
  await user.click(screen.getByRole("button", { name: /Eliminar.*Frases para viajar/ }));
  expect(onDelete).toHaveBeenCalledOnce();
  expect(onSelect).not.toHaveBeenCalled();
  await user.click(openButton);
  expect(onSelect).toHaveBeenCalledOnce();
});

it("keeps one view selected when its button is pressed again", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<FlashcardCollectionViewToggle value="grid" disabled={false} onChange={onChange} />);
  const grid = screen.getByRole("button", { name: "Cuadrícula" });
  expect(grid).toHaveAttribute("aria-pressed", "true");
  await user.click(grid);
  expect(onChange).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Lista" }));
  expect(onChange).toHaveBeenCalledWith("list");
});
