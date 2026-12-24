import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { prepareExport } from "../../../modules/formats/application/exportFormats";
import ExportDialog from "../../../modules/formats/components/ExportDialog";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import formats from "../../../translate/en/formats.json";
import library from "../../../translate/en/library.json";
import workspace from "../../../translate/en/workspace.json";

vi.mock(import("../../../modules/formats/application/exportFormats"), async (original) => ({
  ...await original(),
  prepareExport: vi.fn(),
}));

it("keeps the preview mounted without exposing a stale result before or during export", async () => {
  const user = userEvent.setup();
  const translations = createInstance();
  await translations.init({
    lng: "en", resources: { en: { formats, library, workspace } },
    ns: ["formats", "library", "workspace"], interpolation: { escapeValue: false },
  });
  const diagram = createEmptyDiagram({ id: "export", name: "Export schema", database: "generic" });
  const text = "{\n  \"tables\": []\n}\n";
  const output = { blob: new Blob([text], { type: "application/json" }), text, warnings: [] };
  let deliver!: (result: typeof output) => void;
  vi.mocked(prepareExport).mockReturnValueOnce(new Promise((resolve) => { deliver = resolve; }));
  render(<I18nextProvider i18n={translations}><ExportDialog document={diagram} onClose={vi.fn()} /></I18nextProvider>);

  const preview = screen.getByRole("dialog").querySelector("pre");
  const prepare = screen.getByRole("button", { name: formats.prepare_export });
  const download = { name: formats.download };
  expect(preview).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: formats.preview })).toBeNull();
  expect(screen.queryByRole("button", download)).toBeNull();

  await user.click(prepare);
  expect(prepare).toHaveFocus();
  expect(screen.queryByRole("button", download)).toBeNull();
  deliver(output);
  const region = await screen.findByRole("region", { name: formats.preview });
  expect(region.querySelector("pre")).toBe(preview);
  expect(preview?.textContent).toBe(text);
  expect(screen.getByRole("button", download)).toBeEnabled();

  await user.click(screen.getByRole("combobox", { name: formats.format }));
  await user.click(screen.getByRole("option", { name: "DBML" }));
  expect(preview).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: formats.preview })).toBeNull();
  expect(screen.queryByRole("button", download)).toBeNull();
});
