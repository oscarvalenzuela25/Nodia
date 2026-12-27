import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import BusinessModal from "../../../../../../../modules/business/pages/Business/components/BusinessModal";
import type { BusinessEntity } from "../../../../../../../modules/business/infrastructure/types";

describe("BusinessModal optional description", () => {
  it("creates with only a name and no empty translation records", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<BusinessModal open onClose={vi.fn()} onSubmit={onSubmit} />);
    const save = screen.getByRole("button", { name: "Guardar" });
    expect(save).toBeDisabled();
    const name = screen.getByLabelText(/Nombre del negocio/);
    const description = screen.getByLabelText("Descripción");
    const activity = screen.getByRole("switch", { name: "Activo" });
    expect(name.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(description.compareDocumentPosition(activity) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.type(name, "  Nuevo negocio  ");
    await user.click(save);
    expect(onSubmit).toHaveBeenCalledWith({ name: "Nuevo negocio", is_active: true, translates: [] });
  });

  it("uses one description in both UI languages without a translation editor", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<BusinessModal open onClose={vi.fn()} onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText(/Nombre del negocio/), "Negocio");
    await user.type(screen.getByLabelText("Descripción"), "Descripción opcional");
    expect(screen.queryByRole("button", { name: /traducir/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ translates: [{ key: "description", es: "Descripción opcional", en: "Descripción opcional" }] }));
  });

  it("sends empty translations when clearing an existing description", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const initialData: BusinessEntity = {
      id: "biz-1", name: "Negocio", owner_id: "42", is_active: true,
      has_description: true, created_at: "2026-10-05", updated_at: "2026-10-05",
      translates: [{ key: "description", es: "Descripción anterior", en: "" }],
    };
    render(<BusinessModal open initialData={initialData} onClose={vi.fn()} onSubmit={onSubmit} />);
    await user.clear(screen.getByLabelText("Descripción"));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ id: "biz-1", translates: [{ key: "description", es: "", en: "" }] }));
  });

  it("keeps activity out of the list editor and preserves the original value", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<BusinessModal
      open
      editActivity={false}
      initialData={{ id: "biz-1", is_active: false, name: "Negocio", translates: [] }}
      onClose={vi.fn()}
      onSubmit={onSubmit}
    />);

    expect(screen.queryByRole("switch", { name: "Activo" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ id: "biz-1", is_active: false }));
  });

  it("blocks dismissal and duplicate submission while saving and returns keyboard focus for a retry", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    const result = new Promise<void>((resolve) => { finish = resolve; });
    const onSubmit = vi.fn(() => result);
    const onClose = vi.fn();
    render(<BusinessModal open onClose={onClose} onSubmit={onSubmit} />);

    const name = screen.getByRole("textbox", { name: /Nombre del negocio/ });
    const save = screen.getByRole("button", { name: "Guardar" });
    await user.type(name, "Negocio de prueba");
    save.focus();
    await user.keyboard("{Enter}");

    expect(save).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    const dialog = screen.getByRole("dialog");
    dialog.focus();
    await user.keyboard("{Escape}");
    const form = name.closest("form");
    if (!form) throw new Error("Expected business editor form");
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(save).toHaveFocus());
    expect(name).toHaveValue("Negocio de prueba");
  });
});
