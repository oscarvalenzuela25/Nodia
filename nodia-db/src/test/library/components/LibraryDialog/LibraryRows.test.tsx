import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import LibraryRows, { type LibraryRow } from "../../../../modules/library/components/LibraryDialog/LibraryRows";
import library from "../../../../translate/en/library.json";

const translations = createInstance();
await translations.init({
  lng: "en", resources: { en: { library } }, ns: ["library"], interpolation: { escapeValue: false },
});

const row: LibraryRow = {
  location: { source: "folder", filename: "Field notes.json" },
  summary: {
    id: "field-notes", kind: "diagram", name: "Field notes", database: "postgresql",
    lastModified: null, revision: "1",
  },
};

function setup(busy = false) {
  const onOpen = vi.fn();
  const onAction = vi.fn();
  const onBubble = vi.fn();
  render(
    <I18nextProvider i18n={translations}>
      <div onClick={onBubble}>
        <LibraryRows rows={[row]} currentPath="/diagrams/file/Field%20notes.json"
          busy={busy} onOpen={onOpen} onAction={onAction} />
      </div>
    </I18nextProvider>,
  );
  return { onOpen, onAction, onBubble };
}

it("opens the selected document from its native card button and keeps the menu independent", async () => {
  const { onOpen, onAction, onBubble } = setup();
  const user = userEvent.setup();
  const open = screen.getByRole("button", { name: "Open Field notes", current: "page" });
  const actions = screen.getByRole("button", { name: "Actions for Field notes" });
  vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 100, 44, 44));

  await user.tab();
  expect(open).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(onOpen).toHaveBeenCalledExactlyOnceWith(row.location);
  onOpen.mockClear();
  onBubble.mockClear();

  expect(fireEvent.click(actions)).toBe(false);
  expect(onOpen).not.toHaveBeenCalled();
  expect(onBubble).not.toHaveBeenCalled();
  expect(actions).toHaveAttribute("aria-expanded", "true");
  await user.click(screen.getByRole("menuitem", { name: library.rename }));
  expect(onAction).toHaveBeenCalledExactlyOnceWith("rename", row, actions);
  expect(onOpen).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

  actions.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menu")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(actions).toHaveFocus());
});

it("disables both card actions while the library is busy", async () => {
  const { onOpen, onAction } = setup(true);
  const user = userEvent.setup();
  const open = screen.getByRole("button", { name: "Open Field notes" });
  const actions = screen.getByRole("button", { name: "Actions for Field notes" });
  expect(open).toBeDisabled();
  expect(actions).toBeDisabled();
  await user.tab();
  expect(open).not.toHaveFocus();
  expect(actions).not.toHaveFocus();
  fireEvent.click(open);
  fireEvent.click(actions);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(onOpen).not.toHaveBeenCalled();
  expect(onAction).not.toHaveBeenCalled();
});
