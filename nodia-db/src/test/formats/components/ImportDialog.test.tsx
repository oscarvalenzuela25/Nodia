import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { readImport } from "../../../modules/formats/application/readImport";
import ImportDialog from "../../../modules/formats/components/ImportDialog";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import editor from "../../../translate/en/editor.json";
import formats from "../../../translate/en/formats.json";
import library from "../../../translate/en/library.json";
import workspace from "../../../translate/en/workspace.json";

vi.mock("../../../modules/formats/application/readImport", () => ({ readImport: vi.fn() }));

async function testTranslations() {
  const translations = createInstance();
  await translations.init({
    lng: "en", resources: { en: { editor, formats, library, workspace } },
    ns: ["editor", "formats", "library", "workspace"], interpolation: { escapeValue: false },
  });
  return translations;
}

it("keeps pasted DBML for correction and requires a review before opening the destination form", async () => {
  const user = userEvent.setup();
  const translations = await testTranslations();
  const document = createEmptyDiagram({ id: "incoming", name: "Incoming", database: "generic", lastModified: "2026-12-15" });
  const apply = vi.fn(() => true);
  vi.mocked(readImport).mockReset()
    .mockResolvedValueOnce({ ok: false, problem: { code: "syntax", line: 2, column: 3 } })
    .mockResolvedValueOnce({ ok: true, document, warnings: [] });
  render(<I18nextProvider i18n={translations}><ImportDialog onClose={vi.fn()} onApply={apply} /></I18nextProvider>);

  await user.click(screen.getByText("DBML"));
  await user.click(screen.getByText(formats.source_text));
  const text = screen.getByRole("textbox", { name: formats.paste_text });
  await user.type(text, "Table invalid");
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  expect(await screen.findByRole("status")).toHaveTextContent(formats.import_error.syntax);
  expect(text).toHaveValue("Table invalid");
  expect(apply).not.toHaveBeenCalled();

  await user.clear(text);
  await user.type(text, "Table items {{ id int }");
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  expect(await screen.findByRole("heading", { name: formats.review_summary })).toBeInTheDocument();
  expect(apply).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: formats.continue }));
  expect(apply).toHaveBeenCalledWith(document);
});

it("uses the selected file's SQL format without losing the source when a review fails", async () => {
  const user = userEvent.setup();
  const translations = await testTranslations();
  vi.mocked(readImport).mockReset()
    .mockResolvedValueOnce({ ok: false, problem: { code: "file" } });
  render(<I18nextProvider i18n={translations}><ImportDialog onClose={vi.fn()} onApply={vi.fn()} /></I18nextProvider>);
  const file = new File(["CREATE TABLE log (id INT);"], "log.sql", { type: "text/plain" });

  fireEvent.change(screen.getByLabelText(formats.select_file), { target: { files: [file] } });
  expect(screen.getByRole("radio", { name: "SQL DDL" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  expect(await screen.findByRole("status")).toHaveTextContent(formats.import_error.file);
  expect(screen.getByText(file.name)).toBeInTheDocument();
  expect(readImport).toHaveBeenCalledWith("sql", { file }, "postgresql", "generic", formats.untitled_import, expect.any(AbortSignal));
});
