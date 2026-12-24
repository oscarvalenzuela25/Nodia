import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import LibraryForm, { type LibraryFields } from "../../../../modules/library/components/LibraryDialog/LibraryForm";
import type { StorageErrorCode } from "../../../../modules/library/domain/storage";
import library from "../../../../translate/en/library.json";
import workspace from "../../../../translate/en/workspace.json";

async function testTranslations() {
  const translations = createInstance();
  await translations.init({
    lng: "en", resources: { en: { library, workspace } }, ns: ["library", "workspace"],
    interpolation: { escapeValue: false },
  });
  return translations;
}

it("shows distinct offline artwork beside the named engine options", async () => {
  const translations = await testTranslations();
  render(<I18nextProvider i18n={translations}>
    <LibraryForm mode="create" initial={{ name: "", database: "generic", destination: "browser", filename: "" }}
      busy={false} error={null} warning={null} onCancel={vi.fn()} onSave={vi.fn()} />
  </I18nextProvider>);

  const engines = ["PostgreSQL", "MySQL", "SQLite", "MariaDB", "SQL Server"];
  const sources = engines.map((name) => {
    const mark = screen.getByRole("radio", { name }).closest("label")?.querySelector("img");
    expect(mark).toHaveAttribute("alt", "");
    expect(mark).toHaveAttribute("src", expect.stringMatching(/^data:image\/svg\+xml/));
    return mark?.getAttribute("src");
  });
  expect(new Set(sources).size).toBe(engines.length);
});

it("keeps an unavailable destination explained and skips it with the radio keys", async () => {
  const translations = await testTranslations();
  const user = userEvent.setup();
  render(<I18nextProvider i18n={translations}>
    <LibraryForm mode="create" initial={{ name: "Field journal", database: "generic", destination: "browser", filename: "" }}
      busy={false} error={null} warning={null} onCancel={vi.fn()} onSave={vi.fn()} />
  </I18nextProvider>);

  const browser = screen.getByRole("radio", { name: library.browser_storage });
  const local = screen.getByRole("radio", { name: library.local_file });
  expect(local).toBeDisabled();
  expect(local).toHaveAccessibleDescription(library.folder_unavailable);
  await user.click(screen.getByText(library.local_file));
  expect(browser).toBeChecked();

  await user.click(screen.getByText(library.browser_storage));
  await user.keyboard("{ArrowDown}");
  expect(browser).toHaveFocus();
  expect(browser).toBeChecked();
  expect(local).not.toBeChecked();
});

it("dismisses the close hint before closing the creation dialog", async () => {
  const translations = await testTranslations();
  const cancel = vi.fn();
  const user = userEvent.setup();
  render(<I18nextProvider i18n={translations}>
    <LibraryForm mode="create" initial={{ name: "", database: "generic", destination: "browser", filename: "" }}
      busy={false} error={null} warning={null} onCancel={cancel} onSave={vi.fn()} />
  </I18nextProvider>);

  const close = screen.getByRole("button", { name: "Close dialog" });
  Object.defineProperty(close, "getBoundingClientRect", { value: () => new DOMRect(16, 16, 44, 44) });
  await user.tab({ shift: true });
  expect(close).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Close dialog");

  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  expect(cancel).not.toHaveBeenCalled();
  expect(close).toHaveFocus();

  const name = screen.getByRole("textbox", { name: "Name" });
  await user.tab();
  expect(name).toHaveFocus();
  await user.hover(close);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Close dialog");

  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  expect(cancel).not.toHaveBeenCalled();
  expect(name).toHaveFocus();

  await user.keyboard("{Escape}");
  expect(cancel).toHaveBeenCalledOnce();
});

it("keeps the name, database engine and destination available after a failed write", async () => {
  const translations = await testTranslations();
  const saved = vi.fn<(fields: LibraryFields) => void>();
  const user = userEvent.setup();

  function CreateForm() {
    const [error, setError] = useState<StorageErrorCode | null>(null);
    return (
      <LibraryForm
        mode="create" initial={{ name: "", database: "generic", destination: "browser", filename: "" }}
        busy={false} error={error} warning={null} onCancel={vi.fn()}
        onSave={async (fields) => { saved(fields); setError("quota"); }}
      />
    );
  }

  render(<I18nextProvider i18n={translations}><CreateForm /></I18nextProvider>);
  expect(screen.getByRole("dialog", { name: library.new_diagram_title })).toBeInTheDocument();
  const name = screen.getByRole("textbox", { name: library.name });
  await user.type(name, "Field journal");
  await user.click(screen.getByText("PostgreSQL"));
  await user.click(screen.getByRole("button", { name: library.create }));
  expect(await screen.findByRole("alert")).toHaveTextContent(library.errors.quota);
  expect(name).toHaveValue("Field journal");
  expect(screen.getByRole("radio", { name: library.browser_storage })).toBeChecked();
  expect(screen.getByRole("radio", { name: "PostgreSQL" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: library.create }));
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  expect(saved.mock.calls[1]).toEqual(saved.mock.calls[0]);
});

it("connects the selected folder before creating a local JSON without losing form input", async () => {
  const translations = await testTranslations();
  const user = userEvent.setup();
  const saved = vi.fn();

  function CreateForm() {
    const [folderName, setFolderName] = useState<string>();
    return (
      <LibraryForm mode="create" initial={{ name: "", database: "generic", destination: "browser", filename: "" }}
        folderName={folderName} folderReady onConnectFolder={() => setFolderName((current) => current ? "Destination" : "Schemas")}
        busy={false} error={null} warning={null} onCancel={vi.fn()}
        onSave={async (fields) => { saved(fields); }} />
    );
  }

  render(<I18nextProvider i18n={translations}><CreateForm /></I18nextProvider>);
  await user.type(screen.getByRole("textbox", { name: library.name }), "Local schema");
  await user.click(screen.getByText(library.local_file));
  const create = screen.getByRole("button", { name: library.create });
  expect(create).toBeDisabled();
  await user.click(screen.getByRole("button", { name: library.connect_folder }));
  expect(screen.getByRole("radio", { name: library.local_file })).toBeChecked();
  const filename = screen.getByRole("textbox", { name: library.filename });
  expect(filename).toHaveValue("Local schema.json");
  await user.clear(filename);
  await user.type(filename, "local.json");
  await user.click(screen.getByRole("button", { name: library.change_folder }));
  expect(screen.getByText("Connected folder · Destination")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: library.name })).toHaveValue("Local schema");
  expect(filename).toHaveValue("local.json");
  await user.click(create);
  await waitFor(() => expect(saved).toHaveBeenCalledWith({
    name: "Local schema", database: "generic", destination: "folder", filename: "local.json",
  }));
});

it("updates the suggested filename until it is overridden and restores it when cleared", async () => {
  const translations = await testTranslations();
  const user = userEvent.setup();
  const saved = vi.fn();

  render(<I18nextProvider i18n={translations}>
    <LibraryForm mode="create" initial={{ name: "", database: "generic", destination: "folder", filename: "" }}
      folderName="Schemas" busy={false} error={null} warning={null} onCancel={vi.fn()}
      onSave={async (fields) => { saved(fields); }} />
  </I18nextProvider>);

  const name = screen.getByRole("textbox", { name: library.name });
  const filename = screen.getByRole("textbox", { name: library.filename });
  expect(filename).toHaveValue("");
  await user.type(name, "Fábrica / 2026.JSON");
  expect(filename).toHaveValue("Fábrica - 2026.json");

  await user.clear(filename);
  await user.type(filename, "custom.json");
  await user.click(screen.getByText(library.browser_storage));
  await user.clear(name);
  await user.type(name, "NUL");
  await user.click(screen.getByText(library.local_file));
  expect(screen.getByRole("textbox", { name: library.filename })).toHaveValue("custom.json");

  const restoredFilename = screen.getByRole("textbox", { name: library.filename });
  await user.clear(restoredFilename);
  await user.tab();
  expect(restoredFilename).toHaveValue("_NUL.json");

  await user.clear(name);
  await user.type(name, "Warehouse");
  expect(restoredFilename).toHaveValue("Warehouse.json");
  await user.click(screen.getByRole("button", { name: library.create }));
  await waitFor(() => expect(saved).toHaveBeenCalledWith({
    name: "Warehouse", database: "generic", destination: "folder", filename: "",
  }));
});
