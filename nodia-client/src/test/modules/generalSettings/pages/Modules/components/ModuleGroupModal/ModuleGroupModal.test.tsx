import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import ModuleGroupModal from "../../../../../../../modules/generalSettings/pages/Modules/components/ModuleGroupModal";

describe("ModuleGroupModal", () => {
  it("renders create modal with empty fields, active switch enabled, and disabled submit button", () => {
    render(
      <ModuleGroupModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Nuevo Grupo de Módulos")).toBeInTheDocument();
    expect(screen.getByText("Activo")).toBeInTheDocument();
    expect(screen.getByText("Identificador")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: "Crear Grupo" });
    expect(submitBtn).toBeDisabled();
  });

  it("enables submit button when key is entered and submits with proper translates", async () => {
    const handleSubmit = vi.fn();
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleGroupModal
        open={true}
        onClose={handleClose}
        onSubmit={handleSubmit}
      />
    );

    const submitBtn = screen.getByRole("button", { name: "Crear Grupo" });
    expect(submitBtn).toBeDisabled();

    const keyInput = screen.getByPlaceholderText(/users, roles, settings/i);
    await user.type(keyInput, "settings");

    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    expect(handleSubmit).toHaveBeenCalledWith({
      key: "settings",
      icon: null,
      isActive: true,
      nameTranslations: { es: "", en: "" },
      translates: [
        {
          key: "key",
          es: "settings",
          en: "settings",
        },
      ],
    });
    expect(handleClose).not.toHaveBeenCalled();
  });

  it("calls onClose when cancel button is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleGroupModal
        open={true}
        onClose={handleClose}
        onSubmit={vi.fn()}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    await user.click(cancelBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("renders edit modal with pre-populated data and allows updating", async () => {
    const handleSubmit = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleGroupModal
        open={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        initialData={{
          id: "grp-1",
          key: "settings",
          nameTranslations: {
            es: "Ajustes",
            en: "Settings",
          },
          isActive: false,
        }}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Actualizar Grupo de Módulos" })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("settings")).toBeInTheDocument();

    const updateBtn = screen.getByRole("button", {
      name: "Actualizar Grupo",
    });
    expect(updateBtn).toBeEnabled();

    await user.click(updateBtn);

    expect(handleSubmit).toHaveBeenCalledWith({
      id: "grp-1",
      key: "settings",
      icon: null,
      nameTranslations: {
        es: "Ajustes",
        en: "Settings",
      },
      isActive: false,
      translates: [
        {
          key: "key",
          es: "Ajustes",
          en: "Settings",
        },
      ],
    });
  });

  it("disables Cancel and Submit buttons when isSubmitting is true", () => {
    render(
      <ModuleGroupModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={true}
        initialData={{
          id: "grp-1",
          key: "settings",
          nameTranslations: { es: "", en: "" },
          isActive: true,
        }}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    const submitBtn = screen.getByRole("button", {
      name: "Actualizar Grupo",
    });

    expect(cancelBtn).toBeDisabled();
    expect(submitBtn).toBeDisabled();
  });

  it("keeps a group draft and prevents Escape or repeated submit during a pending save", async () => {
    const user = userEvent.setup();
    let finish: () => void = () => {};
    const submit = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const close = vi.fn();
    render(<ModuleGroupModal open onClose={close} onSubmit={submit} initialData={{
      id: "9007199254740993", key: "settings", isActive: true,
      nameTranslations: { es: "Ajustes", en: "Settings" },
    }} />);

    const input = screen.getByDisplayValue("Ajustes");
    await user.clear(input);
    await user.type(input, "Administración");
    const save = screen.getByRole("button", { name: "Actualizar Grupo" });
    await user.click(save);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeDisabled();
    expect(save).toBeDisabled();
    expect(close).not.toHaveBeenCalled();
    expect(submit).toHaveBeenCalledTimes(1);

    await act(async () => { finish(); });
    await waitFor(() => expect(save).toHaveFocus());
    expect(input).toHaveValue("Administración");
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ id: "9007199254740993" }));
  });
});
