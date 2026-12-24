import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { createTable } from "../../../modules/editor/domain/commands";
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
  expect(text).toHaveFocus();
  expect(apply).not.toHaveBeenCalled();

  await user.clear(text);
  await user.type(text, "Table items {{ id int }");
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  expect(await screen.findByRole("heading", { name: formats.review_summary })).toHaveFocus();
  expect(apply).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: formats.continue }));
  expect(apply).toHaveBeenCalledWith(document);
});

it("keeps the user's focus when they move to another control during analysis", async () => {
  const user = userEvent.setup();
  const translations = await testTranslations();
  const document = createEmptyDiagram({ id: "incoming", name: "Incoming", database: "generic" });
  let resolveAnalysis!: (result: Awaited<ReturnType<typeof readImport>>) => void;
  const analysis = new Promise<Awaited<ReturnType<typeof readImport>>>((resolve) => { resolveAnalysis = resolve; });
  vi.mocked(readImport).mockReset().mockReturnValueOnce(analysis);
  render(<I18nextProvider i18n={translations}><ImportDialog onClose={vi.fn()} onApply={vi.fn()} /></I18nextProvider>);

  await user.click(screen.getByText(formats.source_text));
  const text = screen.getByRole("textbox", { name: formats.paste_text });
  fireEvent.change(text, { target: { value: "{}" } });
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  expect(screen.getByRole("status")).toHaveTextContent(formats.analyzing);
  await user.click(text);
  resolveAnalysis({ ok: true, document, warnings: [] });
  expect(await screen.findByRole("heading", { name: formats.review_summary })).toBeInTheDocument();
  expect(text).toHaveFocus();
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

it("keeps the named replacement confirmation available after a rejected import", async () => {
  const user = userEvent.setup();
  const translations = await testTranslations();
  const existing = createEmptyDiagram({ id: "target", name: "Existing schema", database: "generic" });
  const target = { ...existing, content: { ...existing.content, tables: [createTable("old", "old_table", { x: 0, y: 0 })] } };
  const imported = createEmptyDiagram({ id: "source", name: "Imported schema", database: "generic" });
  const source = { ...imported, content: { ...imported.content, tables: [createTable("new", "new_table", { x: 0, y: 0 })] } };
  vi.mocked(readImport).mockReset().mockResolvedValueOnce({ ok: true, document: source, warnings: [] });
  const apply = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<I18nextProvider i18n={translations}><ImportDialog document={target} onClose={vi.fn()} onApply={apply} /></I18nextProvider>);

  await user.click(screen.getByText(formats.source_text));
  fireEvent.change(screen.getByRole("textbox", { name: formats.paste_text }), { target: { value: "Table new_table {}" } });
  await user.click(screen.getByRole("button", { name: formats.review_import }));
  await user.click(await screen.findByRole("radio", { name: formats.replace }));
  await user.click(screen.getByRole("button", { name: formats.apply_import }));
  const confirmation = screen.getByRole("dialog", { name: formats.confirm_replace });
  expect(confirmation).toHaveAccessibleDescription(expect.stringContaining(target.name));
  expect(within(confirmation).getByRole("button", { name: library.cancel })).toHaveFocus();
  const replace = within(confirmation).getByRole("button", { name: formats.replace });
  expect(replace).toHaveAttribute("type", "button");
  await user.click(replace);
  expect(within(confirmation).getByRole("alert")).toHaveTextContent(formats.import_apply_error);
  expect(replace).toHaveFocus();
  const rejected = apply.mock.calls[0]?.[0];
  expect(rejected.content.tables[0].name).toBe("new_table");
  await user.click(replace);
  expect(apply).toHaveBeenCalledTimes(2);
  expect(apply.mock.calls[1]?.[0]).toBe(rejected);
});
