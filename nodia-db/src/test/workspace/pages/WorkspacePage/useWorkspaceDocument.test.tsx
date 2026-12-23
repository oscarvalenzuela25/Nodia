import { act, fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState } from "react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEmptyDiagram, type DiagramDocument } from "../../../../modules/library/domain/document";
import { DiagramStorageError, type SavedDocument } from "../../../../modules/library/domain/storage";
import { useWorkspaceDocument } from "../../../../modules/workspace/pages/WorkspacePage/useWorkspaceDocument";
import WorkspaceWriteAlert from "../../../../modules/workspace/pages/WorkspacePage/WorkspaceWriteAlert";
import library from "../../../../translate/en/library.json";

const { open, save, permission, errorToast, successToast } = vi.hoisted(() => ({
  open: vi.fn<() => Promise<SavedDocument>>(),
  save: vi.fn<(resource: unknown, folder: unknown, document: DiagramDocument, revision: string) => Promise<SavedDocument>>(),
  permission: vi.fn<(mode: "readwrite") => Promise<PermissionState>>(),
  errorToast: vi.fn(),
  successToast: vi.fn(),
}));

vi.mock("../../../../modules/library/application/documents", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../modules/library/application/documents")>();
  const folder = { requestPermission: permission };
  return {
    ...actual,
    openDocument: open,
    saveDocument: save,
    useFolder: () => ({ folder, ready: true }),
    readAutosave: () => true,
  };
});

vi.mock("sileo", () => ({ sileo: { error: errorToast, success: successToast } }));

function Fixture({ inlineFeedback }: { inlineFeedback: boolean }) {
  const hasInlineWriteFeedback = useCallback(() => inlineFeedback, [inlineFeedback]);
  const storage = useWorkspaceDocument("file", false, hasInlineWriteFeedback);
  const [creating, setCreating] = useState(false);
  const current = storage.opened;
  if (!current) return null;

  return (
    <>
      <p>{storage.dirty ? "Draft pending" : "Draft saved"}</p>
      <button type="button" onClick={() => {
        storage.replaceDiagram(current.diagram, { ...current.diagram, database: "postgresql" });
      }}>Edit schema</button>
      <button type="button" onClick={() => storage.changeName("Renamed draft")}>Rename draft</button>
      <button type="button" onClick={() => { void storage.flush(); }}>Save now</button>
      <button type="button" onClick={() => storage.changeAutosave(false)}>Turn off automatic saving</button>
      <button type="button" onClick={() => {
        void storage.flushBeforeLeave({ requestWritePermission: true }).then((saved) => setCreating(saved));
      }}>Create another diagram</button>
      {creating && <p>Creation ready</p>}
      {inlineFeedback && <WorkspaceWriteAlert
        error={storage.writeNotice}
        folder
        busy={storage.busy}
        onDismiss={storage.dismissWriteNotice}
        onSave={() => { void storage.flush(); }}
        onDownload={() => undefined}
        onReload={() => undefined}
      />}
    </>
  );
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.useRealTimers());

async function renderFileWorkspace(inlineFeedback = true) {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { library } }, ns: ["library"], defaultNS: "library" });
  const router = createMemoryRouter([{
    path: "/diagrams/file/sample.json",
    element: <Fixture inlineFeedback={inlineFeedback} />,
  }], {
    initialEntries: ["/diagrams/file/sample.json"],
  });
  render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /></I18nextProvider>);
  await screen.findByText("Draft saved");
}

it("keeps a rejected folder write pending until a manual retry is authorized", async () => {
  const document = createEmptyDiagram({ id: "diagram", name: "Read-only file", database: "generic" });
  open.mockResolvedValue({ document, revision: "1" });
  save.mockRejectedValueOnce(new DiagramStorageError("permission"))
    .mockImplementationOnce(async (_resource, _folder, next) => ({ document: next, revision: "2" }));
  permission.mockResolvedValueOnce("denied").mockResolvedValueOnce("granted");
  await renderFileWorkspace();
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole("button", { name: "Edit schema" }));
  await act(() => vi.advanceTimersByTimeAsync(650));
  expect(save).toHaveBeenCalledTimes(1);
  expect(permission).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Your changes are still in the editor.");
  expect(errorToast).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Dismiss save notice" }));
  fireEvent.click(screen.getByRole("button", { name: "Rename draft" }));
  await act(() => vi.advanceTimersByTimeAsync(650));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByText("Draft pending")).toBeInTheDocument();
  expect(save).toHaveBeenCalledTimes(1);

  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save now" })); });
  expect(permission).toHaveBeenCalledWith("readwrite");
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alert")).toBeInTheDocument();

  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Allow access and save" })); });
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({ source: "folder" }),
    expect.anything(),
    expect.objectContaining({ name: "Renamed draft", database: "postgresql" }),
    "1",
  );
  expect(screen.getByText("Draft saved")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(successToast).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: library.saved }));
});

it("notifies once of a quiet write failure when inline feedback is unavailable", async () => {
  const document = createEmptyDiagram({ id: "diagram", name: "Folder draft", database: "generic" });
  open.mockResolvedValue({ document, revision: "1" });
  save.mockRejectedValueOnce(new DiagramStorageError("permission"));
  await renderFileWorkspace(false);
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole("button", { name: "Edit schema" }));
  await act(() => vi.advanceTimersByTimeAsync(650));

  expect(screen.getByText("Draft pending")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(permission).not.toHaveBeenCalled();
  expect(errorToast).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: library.file_write_permission }));
});

it("requires the active folder draft to save before creation even with automatic saving off", async () => {
  const document = createEmptyDiagram({ id: "diagram", name: "Folder draft", database: "generic" });
  open.mockResolvedValue({ document, revision: "1" });
  permission.mockResolvedValueOnce("denied").mockResolvedValueOnce("granted");
  save.mockImplementation(async (_resource, _folder, next) => ({ document: next, revision: "2" }));
  await renderFileWorkspace();

  fireEvent.click(screen.getByRole("button", { name: "Turn off automatic saving" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit schema" }));
  const create = screen.getByRole("button", { name: "Create another diagram" });

  await act(async () => { fireEvent.click(create); });
  expect(permission).toHaveBeenLastCalledWith("readwrite");
  expect(save).not.toHaveBeenCalled();
  expect(screen.queryByText("Creation ready")).not.toBeInTheDocument();
  expect(screen.getByText("Draft pending")).toBeInTheDocument();

  await act(async () => { fireEvent.click(create); });
  expect(save).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ source: "folder" }),
    expect.anything(),
    expect.objectContaining({ id: "diagram", database: "postgresql" }),
    "1",
  );
  expect(screen.getByText("Draft saved")).toBeInTheDocument();
  expect(screen.getByText("Creation ready")).toBeInTheDocument();
});
