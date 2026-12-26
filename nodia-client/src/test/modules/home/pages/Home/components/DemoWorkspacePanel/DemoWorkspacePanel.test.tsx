import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import useDemoWorkspace from "../../../../../../../demo/useDemoWorkspace";
import DemoWorkspacePanel from "../../../../../../../modules/home/pages/Home/components/DemoWorkspacePanel";

vi.mock("../../../../../../../demo/useDemoWorkspace", () => ({ default: vi.fn() }));

function setup() {
  const workspace = {
    workspace: { shortcutKey: "nodia_teacher", revision: "first" },
    loading: false,
    refreshing: false,
    saving: false,
    resetting: false,
    readError: undefined,
    writeError: undefined,
    resetError: undefined,
    reload: vi.fn(),
    saveShortcut: vi.fn().mockResolvedValue(false),
    reset: vi.fn().mockResolvedValue(false),
  };
  vi.mocked(useDemoWorkspace).mockReturnValue(workspace);
  const panel = <MemoryRouter><DemoWorkspacePanel /></MemoryRouter>;
  return { workspace, ...render(panel), panel };
}

async function selectCv(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Sección del acceso rápido" }));
  await user.click(screen.getByRole("option", { name: "Nodia CV" }));
}

it("preserves the selected destination across a revision conflict and saves it only on explicit retry", async () => {
  const user = userEvent.setup();
  const { workspace, rerender, panel } = setup();
  await selectCv(user);
  expect(screen.getByRole("link", { name: "Abrir Nodia Teacher" })).toHaveAttribute("href", "/nodia-teacher");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(workspace.saveShortcut).toHaveBeenCalledWith("nodia_cv", "first");
  expect(screen.getByRole("button", { name: "Sección del acceso rápido" })).toHaveFocus();

  vi.mocked(useDemoWorkspace).mockReturnValue({ ...workspace, writeError: "conflict" });
  rerender(<MemoryRouter><DemoWorkspacePanel /></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Guardar sobre la versión actual" })).toBeDisabled();

  vi.mocked(useDemoWorkspace).mockReturnValue({
    ...workspace,
    workspace: { shortcutKey: "business", revision: "second" },
    writeError: "conflict",
  });
  rerender(panel);
  expect(screen.getByRole("link", { name: "Abrir Negocios" })).toHaveAttribute("href", "/business");
  expect(screen.getByRole("button", { name: "Sección del acceso rápido" })).toHaveTextContent("Nodia CV");
  expect(workspace.saveShortcut).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Guardar sobre la versión actual" }));
  expect(workspace.saveShortcut).toHaveBeenLastCalledWith("nodia_cv", "second");

  await user.click(screen.getByRole("button", { name: "Descartar cambio" }));
  await selectCv(user);
  expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Guardar sobre la versión actual" })).not.toBeInTheDocument();
});

it("returns focus to the selector after discarding a stale draft", async () => {
  const user = userEvent.setup();
  const { workspace, rerender } = setup();
  await selectCv(user);

  vi.mocked(useDemoWorkspace).mockReturnValue({
    ...workspace,
    workspace: { shortcutKey: "business", revision: "second" },
  });
  rerender(<MemoryRouter><DemoWorkspacePanel /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Descartar cambio" }));

  const selector = screen.getByRole("button", { name: "Sección del acceso rápido" });
  expect(selector).toHaveFocus();
  expect(selector).toHaveTextContent("Negocios");
  expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  expect(workspace.saveShortcut).not.toHaveBeenCalled();
});

it("keeps focus in the shortcut controls when a retry removes the read error", async () => {
  const user = userEvent.setup();
  const { workspace, rerender, panel } = setup();
  vi.mocked(useDemoWorkspace).mockReturnValue({ ...workspace, workspace: undefined, readError: "unavailable" });
  rerender(<MemoryRouter><DemoWorkspacePanel /></MemoryRouter>);

  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(workspace.reload).toHaveBeenCalledOnce();

  vi.mocked(useDemoWorkspace).mockReturnValue(workspace);
  rerender(panel);
  expect(screen.getByRole("button", { name: "Sección del acceso rápido" })).toHaveFocus();
  expect(screen.getByRole("link", { name: "Abrir Nodia Teacher" })).toBeVisible();
});

it("confirms reset from its safe action and preserves the dialog and draft if the reset fails", async () => {
  const user = userEvent.setup();
  const { workspace, rerender, panel } = setup();
  await selectCv(user);
  const trigger = screen.getByRole("button", { name: "Restablecer demo" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "¿Restablecer la demo?" });
  const cancel = within(dialog).getByRole("button", { name: "Cancelar" });
  expect(cancel).toHaveFocus();
  await user.click(cancel);
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  expect(workspace.reset).not.toHaveBeenCalled();

  await user.click(trigger);
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Restablecer demo" }));
  expect(workspace.reset).toHaveBeenCalledOnce();
  vi.mocked(useDemoWorkspace).mockReturnValue({ ...workspace, resetError: "quota" });
  rerender(<MemoryRouter><DemoWorkspacePanel /></MemoryRouter>);
  const failedDialog = screen.getByRole("dialog", { name: "¿Restablecer la demo?" });
  expect(within(failedDialog).getByRole("alert")).toHaveTextContent(/espacio suficiente/);
  await user.click(within(failedDialog).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(failedDialog).not.toBeInTheDocument());
  rerender(panel);
  expect(screen.getByRole("button", { name: "Sección del acceso rápido" })).toHaveTextContent("Nodia CV");
});
