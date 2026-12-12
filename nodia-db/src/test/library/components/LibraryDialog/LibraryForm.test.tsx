import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import LibraryForm, { type LibraryFields } from "../../../../modules/library/components/LibraryDialog/LibraryForm";
import type { StorageErrorCode } from "../../../../modules/library/domain/storage";
import library from "../../../../translate/en/library.json";

it("keeps the name and destination available after a failed write", async () => {
  const translations = createInstance();
  await translations.init({
    lng: "en", resources: { en: { library } }, ns: ["library"],
    interpolation: { escapeValue: false },
  });
  const saved = vi.fn<(fields: LibraryFields) => void>();
  const user = userEvent.setup();

  function CreateForm() {
    const [error, setError] = useState<StorageErrorCode | null>(null);
    return (
      <LibraryForm
        mode="create" initial={{ name: "", database: "generic", destination: "browser", filename: "" }}
        folderAvailable={false} busy={false} error={error} warning={null} onCancel={vi.fn()}
        onSave={async (fields) => { saved(fields); setError("quota"); }}
      />
    );
  }

  render(<I18nextProvider i18n={translations}><CreateForm /></I18nextProvider>);
  const name = screen.getByRole("textbox", { name: library.name });
  await user.type(name, "Field journal");
  await user.click(screen.getByRole("button", { name: library.create }));
  expect(await screen.findByRole("alert")).toHaveTextContent(library.errors.quota);
  expect(name).toHaveValue("Field journal");
  expect(screen.getByRole("combobox", { name: library.destination })).toHaveTextContent(library.browser);
  await user.click(screen.getByRole("button", { name: library.create }));
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  expect(saved.mock.calls[1]).toEqual(saved.mock.calls[0]);
});
