import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import SelectMultipleInput from "../../../../../src/components/inputs/SelectMultipleInput";

describe("SelectMultipleInput", () => {
  const options = ["Admin", "User", "Manager", "SuperAdmin"];

  it("names the list and search, exposes selected options and restores search focus after clearing", async () => {
    const change = vi.fn();
    const user = userEvent.setup();
    render(<SelectMultipleInput label="Roles" options={options} value={["Admin"]} onChange={change} />);
    const trigger = screen.getByRole("button", { name: "Roles" });
    await user.click(trigger);
    const search = screen.getByRole("textbox", { name: "Buscar..." });
    expect(screen.getByRole("listbox", { name: "Roles" })).toHaveAttribute("id", trigger.getAttribute("aria-controls"));
    const selected = screen.getByRole("option", { name: "Admin", selected: true });
    expect(selected.querySelector("input")).toBeNull();
    await user.type(search, "no matching role");
    expect(screen.getByRole("status")).toHaveTextContent("No se encontraron resultados");
    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(search).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "Admin", selected: true })).toHaveFocus();
    await user.keyboard("{ArrowDown} ");
    expect(change).toHaveBeenCalledWith(["Admin", "User"]);
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
  });

  it("removes a selected chip by keyboard without opening the select", async () => {
    const change = vi.fn();
    const user = userEvent.setup();
    render(<SelectMultipleInput label="Roles" options={options} value={["Admin"]} onChange={change} error helperText="Selecciona otro rol" />);
    const trigger = screen.getByRole("button", { name: "Roles" });
    expect(trigger).toHaveAccessibleDescription("Admin Selecciona otro rol");
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.tab();
    const chip = screen.getByRole("button", { name: "Quitar selección: Admin" });
    expect(chip).toHaveFocus();
    expect(trigger).not.toContainElement(chip);
    await user.keyboard("{Enter}");
    expect(change).toHaveBeenCalledExactlyOnceWith([]);
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("uses selected-only labels without removing selections outside the loaded page", async () => {
    const change = vi.fn(); const user = userEvent.setup();
    render(<SelectMultipleInput label="Categories" options={[{ value: "1", label: "Loaded one" }, { value: "2", label: "Loaded two" }]} selectedOptions={[{ value: "99", label: "Outside page" }]} value={["1", "2", "99"]} onChange={change} onSearchChange={vi.fn()} />);
    expect(screen.getByText("Outside page")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Categories" }));
    await user.click(screen.getByRole("checkbox", { name: /Deseleccionar.*cargados|Deselect loaded/ }));
    expect(change).toHaveBeenCalledWith(["99"]);
  });

  it("renders label, placeholder and required indicator", () => {
    render(
      <SelectMultipleInput
        label="Roles"
        required
        options={options}
        value={[]}
        onChange={vi.fn()}
        placeholder="Select roles..."
      />
    );

    expect(screen.getByText("Roles")).toBeInTheDocument();
    expect(screen.getByText("*")).toBeInTheDocument();
    expect(screen.getByText("Select roles...")).toBeInTheDocument();
  });

  it("opens popover with options on click, allows selecting and filtering", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={["Admin"]}
        onChange={handleChange}
      />
    );

    expect(screen.getByText("Admin")).toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    expect(screen.getByText("User")).toBeInTheDocument();
    expect(screen.getByText("Manager")).toBeInTheDocument();

    // Type to search inside popover
    const searchInput = screen.getByPlaceholderText(/Buscar|Search/i);
    await user.type(searchInput, "Man");

    expect(screen.getByText("Manager")).toBeInTheDocument();
    expect(screen.queryByText("User")).not.toBeInTheDocument();

    // Clear search button should appear and restore all options
    const clearBtn = screen.getByLabelText("Limpiar búsqueda");
    expect(clearBtn).toBeInTheDocument();
    await user.click(clearBtn);

    expect(screen.getByText("User")).toBeInTheDocument();
    expect(screen.getByText("Manager")).toBeInTheDocument();

    // Toggle option
    await user.click(screen.getByText("Manager"));
    expect(handleChange).toHaveBeenCalledWith(["Admin", "Manager"]);
  });

  it("releases the pointer for the next action when Escape closes the popover", async () => {
    const save = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <SelectMultipleInput label="Categorías" options={options} value={["Admin"]} onChange={vi.fn()} />
        <button type="button" onClick={save}>Guardar</button>
      </>,
    );

    const trigger = screen.getByRole("button", { name: "Categorías" });
    await user.click(trigger);
    const popover = screen.getByRole("listbox").closest(".MuiPopover-root");
    expect(popover).toBeInTheDocument();
    expect(popover).not.toHaveStyle({ pointerEvents: "none" });

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(popover).toBeInTheDocument();
    expect(popover).toHaveStyle({ pointerEvents: "none" });
    expect(trigger).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(save).toHaveBeenCalledOnce();
  });

  it("renders select-all checkbox when options >= 2 and selects all options on click", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={[]}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: /seleccionar todo|select all/i,
    });
    expect(selectAllCheckbox).toBeInTheDocument();
    expect(selectAllCheckbox).not.toBeChecked();

    await user.click(selectAllCheckbox);
    expect(handleChange).toHaveBeenCalledWith(options);
  });

  it("deselects all options when clicked while all options are selected", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={options}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    const deselectAllCheckbox = screen.getByRole("checkbox", {
      name: /deseleccionar todo|deselect all/i,
    });
    expect(deselectAllCheckbox).toBeInTheDocument();
    expect(deselectAllCheckbox).toBeChecked();

    await user.click(deselectAllCheckbox);
    expect(handleChange).toHaveBeenCalledWith([]);
  });

  it("shows indeterminate state when only some options are selected and selects all on click", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={["Admin", "User"]}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: /seleccionar todo|select all/i,
    });
    expect(selectAllCheckbox).toHaveAttribute("data-indeterminate", "true");

    await user.click(selectAllCheckbox);
    expect(handleChange).toHaveBeenCalledWith(options);
  });

  it("does not render select-all checkbox when options length is less than 2", async () => {
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Single Role"
        options={["Admin"]}
        value={[]}
        onChange={vi.fn()}
      />
    );

    const trigger = screen.getByRole("button", { name: /Single Role/i });
    await user.click(trigger);

    expect(
      screen.queryByRole("checkbox", {
        name: /seleccionar todo|select all|deseleccionar todo|deselect all/i,
      })
    ).not.toBeInTheDocument();
  });

  it("selects and deselects only filtered options when search term is active", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={["Admin"]}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    // Search for "Admin" and "SuperAdmin"
    const searchInput = screen.getByPlaceholderText(/Buscar|Search/i);
    await user.type(searchInput, "Admin");

    // Filtered options are ["Admin", "SuperAdmin"]. "Admin" is selected, "SuperAdmin" is not.
    // Indeterminate select-all checkbox:
    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: /seleccionar todo|select all/i,
    });
    expect(selectAllCheckbox).toHaveAttribute("data-indeterminate", "true");

    // Click select all -> selects SuperAdmin as well while preserving existing
    await user.click(selectAllCheckbox);
    expect(handleChange).toHaveBeenCalledWith(["Admin", "SuperAdmin"]);
  });

  it("deselects only filtered options when search is active and all filtered options are selected", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <SelectMultipleInput
        label="Roles"
        options={options}
        value={["Admin", "SuperAdmin", "User"]}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /Roles/i });
    await user.click(trigger);

    const searchInput = screen.getByPlaceholderText(/Buscar|Search/i);
    await user.type(searchInput, "Admin");

    const deselectCheckbox = screen.getByRole("checkbox", {
      name: /deseleccionar todo|deselect all/i,
    });
    expect(deselectCheckbox).toBeChecked();

    await user.click(deselectCheckbox);
    expect(handleChange).toHaveBeenCalledWith(["User"]);
  });
  it("keeps selected values outside remote results when selecting the loaded page", async () => {
    const user = userEvent.setup(), change = vi.fn(), search = vi.fn(), load = vi.fn();
    render(<SelectMultipleInput label="Remote" options={[{ value: "new", label: "New result" }, { value: "other", label: "Other result" }]} value={["previous"]} onChange={change} onSearchChange={search} hasMore onLoadMore={load} />);
    await user.click(screen.getByRole("button", { name: "Remote" }));
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar resultados cargados" }));
    expect(change).toHaveBeenCalledWith(["previous", "new", "other"]);
    await user.click(screen.getByRole("button", { name: "Cargar más" })); expect(load).toHaveBeenCalledOnce();
    await user.type(screen.getByPlaceholderText("Buscar..."), "rare"); expect(search).toHaveBeenLastCalledWith("rare");
  });
});
