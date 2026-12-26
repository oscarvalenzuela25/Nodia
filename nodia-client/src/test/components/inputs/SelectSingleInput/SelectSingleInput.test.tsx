import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import SelectSingleInput from "../../../../../src/components/inputs/SelectSingleInput";

describe("SelectSingleInput", () => {
  it("keeps a help action outside the label and preserves the selector name", async () => {
    const help = vi.fn();
    render(<SelectSingleInput label="Proveedor" labelAdornment={<button type="button" onClick={help}>Ayuda del selector</button>} options={[]} value={null} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Proveedor" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Ayuda del selector" }));
    expect(help).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Ayuda del selector" }).closest("label")).toBeNull();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
  const options = [
    { value: "users", label: "Módulo de Usuarios" },
    { value: "roles", label: "Módulo de Roles" },
    { value: "settings", label: "Módulo de Configuración" },
  ];

  it("renders label, placeholder and open popover on click", async () => {
    const user = userEvent.setup();
    render(
      <SelectSingleInput
        label="Módulo"
        options={options}
        value={null}
        onChange={vi.fn()}
        placeholder="Seleccionar módulo..."
      />
    );

    expect(screen.getByText("Módulo")).toBeInTheDocument();
    expect(screen.getByText("Seleccionar módulo...")).toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: /Módulo/i });
    await user.click(trigger);

    expect(screen.getByText("Módulo de Usuarios")).toBeInTheDocument();
    expect(screen.getByText("Módulo de Roles")).toBeInTheDocument();
    expect(screen.getByText("Módulo de Configuración")).toBeInTheDocument();
  });

  it("allows filtering and selecting an option", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectSingleInput
        label="Módulo"
        options={options}
        value={null}
        onChange={handleChange}
        searchPlaceholder="Buscar módulo..."
      />
    );

    const trigger = screen.getByRole("button", { name: /Módulo/i });
    await user.click(trigger);

    const searchInput = screen.getByPlaceholderText("Buscar módulo...");
    await user.type(searchInput, "Roles");

    expect(screen.getByText("Módulo de Roles")).toBeInTheDocument();
    expect(screen.queryByText("Módulo de Usuarios")).not.toBeInTheDocument();

    await user.click(screen.getByText("Módulo de Roles"));

    expect(handleChange).toHaveBeenCalledWith("roles");
  });

  it("can open on the selected option and still lets the user focus search", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectSingleInput
        label="Módulo"
        options={options}
        value="roles"
        onChange={onChange}
        searchPlaceholder="Buscar módulo..."
        autoFocusSearch={false}
      />
    );
    const trigger = screen.getByRole("button", { name: "Módulo" });
    trigger.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("option", { name: "Módulo de Roles" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("settings");
    expect(trigger).toHaveFocus();

    await user.keyboard("{Enter}");
    await user.click(screen.getByPlaceholderText("Buscar módulo..."));
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("releases pointer input as soon as an option closes the popover", async () => {
    const user = userEvent.setup();
    const apply = vi.fn();
    render(
      <>
        <SelectSingleInput label="Estado del pedido" options={["Cerrado"]} value={null} searchable={false} onChange={vi.fn()} />
        <button type="button" onClick={apply}>Aplicar filtros</button>
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Estado del pedido" }));
    const popover = screen.getByRole("listbox").closest(".MuiPopover-root");
    expect(popover).toBeInTheDocument();
    expect(popover).not.toHaveStyle({ pointerEvents: "none" });

    fireEvent.click(screen.getByRole("option", { name: "Cerrado" }));

    expect(popover).toBeInTheDocument();
    expect(popover).toHaveStyle({ pointerEvents: "none" });
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(apply).toHaveBeenCalledOnce();
  });

  it("displays selected value and allows clearing", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectSingleInput
        label="Módulo"
        options={options}
        value="settings"
        onChange={handleChange}
        clearable={true}
      />
    );

    expect(screen.getByText("Módulo de Configuración")).toBeInTheDocument();

    const clearButton = screen.getByRole("button", {
      name: /Limpiar selección/i,
    });
    await user.click(clearButton);

    expect(handleChange).toHaveBeenCalledWith(null);
  });

  it("returns keyboard focus to the selector when the clear button disappears", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const props = { label: "Módulo", options, onChange };
    const { rerender } = render(<SelectSingleInput {...props} value="settings" />);
    const trigger = screen.getByRole("button", { name: "Módulo" });

    await user.tab();
    expect(trigger).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Limpiar selección" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(onChange).toHaveBeenCalledWith(null);
    rerender(<SelectSingleInput {...props} value={null} />);
    expect(screen.queryByRole("button", { name: "Limpiar selección" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
