import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import FlashcardDeckDrawer from "../../../../../modules/teacher/components/Flashcards/FlashcardDeckDrawer";

const set = { id: "450e45c5-b22e-463a-abf3-fc13bac10fae", title: "Inglés", deck_count: 0 };

it("creates a manual deck without a Set and keeps the same optional destination for JSON", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue(undefined);
  const importJson = vi.fn();
  render(<FlashcardDeckDrawer kind="new-deck" sets={[set]} busy={false} onClose={vi.fn()}
    onSave={save} onImportJson={importJson} />);

  await user.type(screen.getByRole("textbox", { name: /Nombre del mazo/ }), "Día 1");
  await user.click(screen.getByRole("button", { name: "Crear mazo" }));
  expect(save).toHaveBeenCalledExactlyOnceWith({ title: "Día 1", category: null, set_id: null });
  await user.click(screen.getByRole("button", { name: "Crear desde JSON" }));
  expect(importJson).toHaveBeenCalledExactlyOnceWith(undefined);

  await user.click(screen.getByRole("button", { name: "Set (opcional)" }));
  await user.click(screen.getByRole("option", { name: "Inglés" }));
  await user.click(screen.getByRole("button", { name: "Crear desde JSON" }));
  expect(importJson).toHaveBeenLastCalledWith(set.id);
});

it("can assign an existing loose deck and later remove its assignment", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue(undefined);
  render(<FlashcardDeckDrawer kind="edit-deck" initial={{ title: "Día 1", set_id: null }} sets={[set]}
    busy={false} onClose={vi.fn()} onSave={save} />);

  const chooseSet = screen.getByRole("button", { name: "Set (opcional)" });
  await user.click(chooseSet);
  await user.click(screen.getByRole("option", { name: "Inglés" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(save).toHaveBeenCalledExactlyOnceWith({ title: "Día 1", category: null, set_id: set.id });

  await user.click(chooseSet);
  await user.click(screen.getByRole("option", { name: "Sin set" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(save).toHaveBeenLastCalledWith({ title: "Día 1", category: null, set_id: null });
});
