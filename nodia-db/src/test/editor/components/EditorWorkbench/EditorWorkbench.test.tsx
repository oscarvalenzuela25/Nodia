import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import canvas from "../../../../modules/editor/components/DiagramCanvas/locales/en.json";
import EditorWorkbench from "../../../../modules/editor/components/EditorWorkbench";
import { createEmptyDiagram, type DiagramDocument } from "../../../../modules/library/domain/document";
import editor from "../../../../translate/en/editor.json";
import library from "../../../../translate/en/library.json";
import workspace from "../../../../translate/en/workspace.json";

const i18n = createInstance();
await i18n.init({ lng: "en", resources: { en: { canvas, editor, library, workspace } },
  ns: ["editor", "canvas", "workspace", "library"] });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup({ presenting = false, desktop = true } = {}) {
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    matches: (desktop && media.includes("min-width")) || media.includes("prefers-reduced-motion"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const user = userEvent.setup();
  const onSave = vi.fn();
  const onDownload = vi.fn();
  const onCreate = vi.fn();
  const onChange = vi.fn<(base: DiagramDocument, next: DiagramDocument) => boolean>(() => true);
  const document = createEmptyDiagram({ id: "tools", name: "Schema", database: "postgresql" });
  render(<I18nextProvider i18n={i18n}>
    <EditorWorkbench document={document} draftKey="tools" showSidebar={!presenting} showToolbar={!presenting}
      presenting={presenting} presentation={presenting ? <button type="button">Exit presentation</button> : undefined}
      navigationModal={false} onChange={onChange} onSave={onSave}
      documentActions={{ canSave: true, busy: false, onCreate, onSaveAs: vi.fn(), onDownload, onDetails: vi.fn() }} />
  </I18nextProvider>);
  return { user, onSave, onDownload, onCreate, onChange };
}

it("toggles the structure panel from its canvas control without losing keyboard focus", async () => {
  const { user } = setup();
  const region = within(screen.getByRole("region", { name: "Diagram canvas" }));
  const toggle = region.getByRole("button", { name: "Collapse structure panel" });
  const structure = screen.getByRole("complementary", { name: "Structure" });
  expect(toggle).toHaveAttribute("aria-controls", structure.id);
  expect(within(structure).queryByRole("button", { name: editor.close })).not.toBeInTheDocument();

  toggle.focus();
  await user.keyboard("{Enter}");
  expect(region.getByRole("button", { name: "Show structure panel" })).toBe(toggle);
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("complementary", { name: "Structure" })).not.toBeInTheDocument();

  await user.keyboard(" ");
  expect(screen.getByRole("complementary", { name: "Structure" })).toBeVisible();
});

it("keeps a close action inside the mobile structure drawer", async () => {
  const { user } = setup({ desktop: false });
  const toggle = screen.getByRole("button", { name: editor.sidebar_show });
  const rect = DOMRect.fromRect({ width: 44, height: 44 });
  vi.spyOn(toggle, "getClientRects").mockReturnValue(Object.assign([rect], {
    item: (index: number) => index === 0 ? rect : null,
  }));
  await user.click(toggle);
  const drawer = screen.getByRole("dialog", { name: editor.structure.title });
  await user.click(within(drawer).getByRole("button", { name: editor.close }));
  await waitFor(() => expect(toggle).toHaveFocus());
  expect(screen.queryByRole("dialog", { name: editor.structure.title })).not.toBeInTheDocument();
});

it("keeps the navigation controls usable during presentation with the edit toolbar hidden", async () => {
  const { user, onChange } = setup({ presenting: true });
  const region = within(screen.getByRole("region", { name: canvas.canvas_label }));
  expect(region.getByRole("button", { name: "Exit presentation" })).toBeVisible();
  expect(region.getByRole("button", { name: canvas.fit_view })).toBeVisible();
  expect(region.getByRole("button", { name: canvas.zoom_in })).toBeVisible();
  expect(region.queryByRole("button", { name: editor.table_add })).not.toBeInTheDocument();
  expect(region.queryByRole("button", { name: canvas.use_curved_connectors })).not.toBeInTheDocument();
  await user.click(region.getByRole("button", { name: canvas.pan_right }));
  const [before, after] = onChange.mock.calls[0];
  expect(after.viewport.pan.x).toBeGreaterThan(before.viewport.pan.x);
  expect(after.content).toBe(before.content);
});

it("exposes diagram creation as a document action", async () => {
  const { user, onCreate } = setup();
  const commands = within(screen.getByRole("group", { name: editor.document_commands }));
  const create = commands.getByRole("button", { name: library.new_diagram_title });
  expect(create).toHaveAttribute("aria-haspopup", "dialog");

  create.focus();
  await user.keyboard("{Enter}");
  expect(onCreate).toHaveBeenCalledOnce();
});

it("adds the same starter key from Structure and the canvas toolbar", async () => {
  const { user, onChange } = setup();
  const expected = expect.objectContaining({ content: expect.objectContaining({
    tables: [expect.objectContaining({
      fields: [expect.objectContaining({ name: "id", type: "INTEGER", primary: true })],
    })],
  }) });

  const inspector = within(screen.getByRole("complementary", { name: "Structure" }));
  await user.click(inspector.getByRole("button", { name: editor.table_add }));
  expect(onChange).toHaveBeenLastCalledWith(expect.anything(), expected);
  onChange.mockClear();

  const commands = within(screen.getByRole("group", { name: editor.document_commands }));
  await user.click(commands.getByRole("button", { name: editor.table_add }));
  const dialog = within(screen.getByRole("dialog", { name: editor.table_add }));
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.anything(), expected));
});

it("names the File menu, connects descriptions to command labels, and restores its trigger focus", async () => {
  const { user, onSave, onDownload } = setup();
  const file = screen.getByRole("button", { name: "File" });
  vi.spyOn(file, "getBoundingClientRect").mockReturnValue(new DOMRect(50, 200, 48, 44));
  file.focus();
  await user.keyboard("{Enter}");

  const menu = within(screen.getByRole("menu", { name: "File" }));
  const save = menu.getByRole("menuitem", { name: "Save" });
  expect(save).toHaveFocus();
  expect(save).toHaveAttribute("aria-keyshortcuts", "Control+S Meta+S");
  const download = menu.getByRole("menuitem", { name: "Download JSON" });
  expect(download).toHaveAccessibleDescription(editor.command_download_hint);
  await user.click(download);
  expect(onDownload).toHaveBeenCalledOnce();
  await waitFor(() => expect(file).toHaveFocus());
  expect(file).toHaveAttribute("aria-expanded", "false");

  await user.keyboard("{Control>}s{/Control}");
  expect(onSave).toHaveBeenCalledOnce();
});
