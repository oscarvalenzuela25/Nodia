import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DbmlPanel, { type DbmlPanelProps } from "../../../modules/editor/components/DbmlPanel";
import en from "../../../modules/editor/dbml/locales/en.json";
import { parseDbml } from "../../../modules/editor/dbml/parseDbml";
import { reconcileDbml } from "../../../modules/editor/dbml/reconcileDbml";
import type { DbmlParseResult } from "../../../modules/editor/dbml/types";
import { createEmptyDiagram } from "../../../modules/library/domain/document";

const queued = vi.hoisted(() => ({
  jobs: [] as Array<{
    source: string;
    cancel: ReturnType<typeof vi.fn>;
    resolve: (value: DbmlParseResult | undefined) => void;
  }>,
}));

vi.mock("../../../modules/editor/dbml/parseJob", () => ({
  startDbmlParse: (source: string) => {
    let resolve: (value: DbmlParseResult | undefined) => void = () => undefined;
    const result = new Promise<DbmlParseResult | undefined>((finish) => { resolve = finish; });
    const cancel = vi.fn();
    queued.jobs.push({ source, cancel, resolve });
    return { cancel, result };
  },
}));

const language = createInstance();
await language.init({ lng: "en", resources: { en: { dbml: en } }, defaultNS: "dbml", ns: ["dbml"] });
const docA = createEmptyDiagram({ id: "a", name: "A", database: "generic" });
const docB = createEmptyDiagram({ id: "b", name: "B", database: "generic" });

function Panel(props: DbmlPanelProps) {
  return <I18nextProvider i18n={language}><DbmlPanel {...props} /></I18nextProvider>;
}

const validSource = "Table accounts {\n  id int [primary key]\n}";

describe("DBML draft and revision isolation", () => {
  beforeEach(() => { queued.jobs.length = 0; });
  afterEach(() => { cleanup(); });

  it("mirrors the exact draft and copies it without applying changes", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn(() => true);
    render(<Panel document={docA} draftKey="copy" onApply={onApply} onClose={vi.fn()} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    const source = 'Table "accounts" { // nodia:table:42\n\n  id bigint [pk]\n}';
    fireEvent.change(editor, { target: { value: source } });
    await user.click(screen.getByRole("button", { name: "Copy DBML" }));

    expect(screen.getByText("bigint")).toHaveAttribute("data-token", "type");
    expect(screen.getByText("bigint").closest("[aria-hidden=true]")).not.toBeNull();
    expect(screen.getByText("4")).toBeVisible();
    expect(await navigator.clipboard.readText()).toBe(source);
    expect(editor).toHaveValue(source);
    expect(onApply).not.toHaveBeenCalled();
  });

  it("keeps invalid text and presents a precise jump without publishing the draft", async () => {
    const onApply = vi.fn(() => true);
    render(<Panel document={docA} draftKey="invalid" onApply={onApply} onClose={vi.fn()} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    const text = "Table accounts {\n  id int [not a setting]\n}";
    fireEvent.change(editor, { target: { value: text } });
    fireEvent.click(screen.getByRole("button", { name: "Apply DBML" }));
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve(parseDbml(text)));
    expect(editor).toHaveValue(text);
    expect(editor).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: /Line 2, column \d+/ })).toBeVisible();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("discards work when the document changes and retains its draft for reopening", async () => {
    const onApply = vi.fn(() => true);
    const onClose = vi.fn();
    const { rerender } = render(<Panel document={docA} draftKey="old" onApply={onApply} onClose={onClose} />);
    fireEvent.change(screen.getByRole("textbox", { name: "DBML code" }), { target: { value: validSource } });
    fireEvent.click(screen.getByRole("button", { name: "Apply DBML" }));
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    const pending = queued.jobs[0];
    rerender(<Panel document={docB} draftKey="other" onApply={onApply} onClose={onClose} />);
    expect(pending.cancel).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve(parseDbml(validSource)));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "DBML code" })).toHaveValue("");
    rerender(<Panel document={docA} draftKey="old" onApply={onApply} onClose={onClose} />);
    expect(screen.getByRole("textbox", { name: "DBML code" })).toHaveValue(validSource);
  });

  it("keeps the draft while requiring reload confirmation if its engine changes", () => {
    const onApply = vi.fn(() => true);
    const onClose = vi.fn();
    const { rerender } = render(<Panel document={docA} draftKey="engine" onApply={onApply} onClose={onClose} />);
    fireEvent.change(screen.getByRole("textbox", { name: "DBML code" }), { target: { value: validSource } });
    rerender(<Panel document={{ ...docA, database: "postgresql" }} draftKey="engine" onApply={onApply} onClose={onClose} />);
    expect(screen.getByRole("textbox", { name: "DBML code" })).toHaveValue(validSource);
    expect(screen.getByRole("button", { name: "Apply DBML" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Load current DBML" }));
    expect(screen.getByText("Loading current DBML will replace this draft.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Keep draft" }));
    expect(screen.getByRole("textbox", { name: "DBML code" })).toHaveValue(validSource);
    expect(onApply).not.toHaveBeenCalled();
  });

  it("retries a failed worker without losing the draft or applying it by surprise", async () => {
    const onApply = vi.fn(() => true);
    render(<Panel document={docA} draftKey="retry" onApply={onApply} onClose={vi.fn()} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    fireEvent.change(editor, { target: { value: validSource } });
    fireEvent.click(screen.getByRole("button", { name: "Apply DBML" }));
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve({
      ok: false, problems: [{ code: "worker", offset: 0, line: 1, column: 1 }],
    }));
    expect(editor).toHaveValue(validSource);
    fireEvent.click(screen.getByRole("button", { name: "Retry validation" }));
    expect(editor).toHaveFocus();
    await waitFor(() => expect(queued.jobs).toHaveLength(2));
    await act(async () => queued.jobs[1].resolve(parseDbml(validSource)));
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply DBML" }));
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("pauses DBML mutation behind navigation and preserves the draft on return", async () => {
    const onApply = vi.fn(() => true);
    const props = { document: docA, draftKey: "navigation", onApply, onClose: vi.fn() };
    const { rerender } = render(<Panel {...props} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    fireEvent.change(editor, { target: { value: validSource } });
    fireEvent.blur(editor);
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    rerender(<Panel {...props} readOnly />);
    expect(queued.jobs[0].cancel).toHaveBeenCalledTimes(1);
    await act(async () => queued.jobs[0].resolve(parseDbml(validSource)));
    expect(onApply).not.toHaveBeenCalled();
    expect(editor).toHaveAttribute("readonly");
    expect(editor).toHaveValue(validSource);
    rerender(<Panel {...props} />);
    expect(editor).not.toHaveAttribute("readonly");
    expect(editor).toHaveValue(validSource);
  });

  it("applies a valid text only once when blurring and clicking Apply without requesting a save", async () => {
    const onApply = vi.fn(() => true);
    const onSave = vi.fn();
    render(<Panel document={docA} draftKey="once" onApply={onApply} onClose={vi.fn()} onSave={onSave} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    const apply = screen.getByRole("button", { name: "Apply DBML" });
    fireEvent.change(editor, { target: { value: validSource } });
    fireEvent.blur(editor, { relatedTarget: apply });
    fireEvent.click(apply);
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve(parseDbml(validSource)));
    expect(onApply).toHaveBeenCalledExactlyOnceWith(docA, expect.objectContaining({
      content: expect.objectContaining({ tables: [expect.objectContaining({ name: "accounts" })] }),
    }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("leaves a draft intact when moving to appearance controls and applies it when moving to document metadata", async () => {
    const onApply = vi.fn(() => true);
    render(<>
      <header><button>Change theme</button></header>
      <main>
        <header><input aria-label="Document name" /></header>
        <Panel document={docA} draftKey="appearance-blur" onApply={onApply} onClose={vi.fn()} />
      </main>
    </>);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    fireEvent.change(editor, { target: { value: validSource } });
    fireEvent.blur(editor, { relatedTarget: screen.getByRole("button", { name: "Change theme" }) });
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve(parseDbml(validSource)));
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.blur(editor, { relatedTarget: screen.getByRole("textbox", { name: "Document name" }) });
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("saves within the keyboard gesture when there is no DBML draft", () => {
    const onApply = vi.fn(() => true);
    const onSave = vi.fn();
    render(<Panel document={docA} draftKey="save-clean" onApply={onApply} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.keyDown(screen.getByRole("textbox", { name: "DBML code" }), { key: "s", metaKey: true });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
    expect(queued.jobs).toHaveLength(0);
  });

  it("saves the document only after applying a validated keyboard edit", async () => {
    const onApply = vi.fn(() => true);
    const onSave = vi.fn();
    render(<Panel document={docA} draftKey="save-edit" onApply={onApply} onClose={vi.fn()} onSave={onSave} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    fireEvent.change(editor, { target: { value: validSource } });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
    expect(onSave).not.toHaveBeenCalled();
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve(parseDbml(validSource)));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledBefore(onSave);
  });

  it("keeps the keyboard save intention through a removal confirmation", async () => {
    const parsed = parseDbml(validSource);
    if (!parsed.ok) throw new Error("Invalid DBML fixture");
    const reviewed = reconcileDbml(docA, parsed.projection);
    if (!reviewed.ok) throw new Error("Invalid diagram fixture");
    const onApply = vi.fn(() => true);
    const onSave = vi.fn();
    render(<Panel document={reviewed.document} draftKey="save-remove" onApply={onApply} onClose={vi.fn()} onSave={onSave} />);
    const editor = screen.getByRole("textbox", { name: "DBML code" });
    fireEvent.change(editor, { target: { value: "" } });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
    await waitFor(() => expect(queued.jobs).toHaveLength(1));
    await act(async () => queued.jobs[0].resolve(parseDbml("")));
    expect(onApply).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm changes" }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledBefore(onSave);
  });
});
