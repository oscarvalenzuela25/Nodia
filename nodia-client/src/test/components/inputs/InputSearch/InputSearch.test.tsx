import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import InputSearch from "../../../../../src/components/inputs/InputSearch";

describe("InputSearch", () => {
  it("focuses once when initially enabled and leaves focus on another control after refetch", async () => {
    const user = userEvent.setup();
    const view = (disabled: boolean) => <>
      <InputSearch value="" onChange={vi.fn()} autoFocus disabled={disabled} />
      <button type="button">Otro control</button>
    </>;
    const { rerender } = render(view(true));
    const search = screen.getByRole("textbox");
    expect(search).toBeDisabled();
    rerender(view(false));
    expect(search).toHaveFocus();

    rerender(view(true));
    const other = screen.getByRole("button", { name: "Otro control" });
    await user.click(other);
    rerender(view(false));
    expect(other).toHaveFocus();
  });

  it("keeps typing, clear and focus working with the search icon at the end", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<InputSearch value="" onChange={change} searchIconPosition="end" debounceMs={0} />);
    const search = screen.getByRole("textbox");
    await user.type(search, "OCR");
    expect(change).toHaveBeenLastCalledWith("OCR");
    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(change).toHaveBeenLastCalledWith("");
    expect(search).toHaveValue("");
    await waitFor(() => expect(search).toHaveFocus());
  });
  it("disables clearing along with the search input while fetching, preserving the draft", async () => {
    const change = vi.fn();
    render(<InputSearch value="Reservas" onChange={change} disabled />);
    const clear = screen.getByRole("button", { name: "Limpiar búsqueda" });
    expect(clear).toBeDisabled();
    await userEvent.tab();
    expect(clear).not.toHaveFocus();
    expect(screen.getByRole("textbox")).toHaveValue("Reservas");
    expect(change).not.toHaveBeenCalled();
  });
  it("provides an accessible translated search name and permits a specific label", () => {
    const view = render(<InputSearch value="" onChange={vi.fn()} placeholder="Buscar sección" />);
    expect(screen.getByRole("textbox", { name: "Buscar sección" })).toBeInTheDocument();
    view.rerender(<InputSearch value="" onChange={vi.fn()} placeholder="Buscar sección" ariaLabel="Secciones" />);
    expect(screen.getByRole("textbox", { name: "Secciones" })).toBeInTheDocument();
  });
  it("renders with placeholder and value", () => {
    render(
      <InputSearch
        value="Juan"
        onChange={vi.fn()}
        placeholder="Buscar..."
      />
    );

    const input = screen.getByPlaceholderText("Buscar...");
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue("Juan");
  });

  it("displays typing immediately and waits 650 ms after the latest edit", () => {
    vi.useFakeTimers();
    try {
      const handleChange = vi.fn();
      render(<InputSearch value="" onChange={handleChange} />);
      const input = screen.getByRole("textbox");

      fireEvent.change(input, { target: { value: "pa" } });
      expect(input).toHaveValue("pa");
      vi.advanceTimersByTime(600);
      expect(handleChange).not.toHaveBeenCalled();

      fireEvent.change(input, { target: { value: "pan" } });
      expect(input).toHaveValue("pan");
      vi.advanceTimersByTime(649);
      expect(handleChange).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(handleChange).toHaveBeenCalledExactlyOnceWith("pan");
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels a pending search when its controlled value is replaced", () => {
    vi.useFakeTimers();
    try {
      const handleChange = vi.fn();
      const { rerender } = render(<InputSearch value="café" onChange={handleChange} />);
      const input = screen.getByRole("textbox");

      fireEvent.change(input, { target: { value: "pan" } });
      rerender(<InputSearch value="leche" onChange={handleChange} />);
      vi.advanceTimersByTime(650);

      expect(input).toHaveValue("leche");
      expect(handleChange).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("triggers onChange immediately when debounceMs is 0", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <InputSearch
        value=""
        onChange={handleChange}
        placeholder="Buscar..."
        debounceMs={0}
      />
    );

    const input = screen.getByPlaceholderText("Buscar...");
    await user.type(input, "a");

    expect(handleChange).toHaveBeenCalledWith("a");
  });

  it("shows clear button when value is present and clears value immediately on click", async () => {
    const handleChange = vi.fn();
    const handleClear = vi.fn();
    const user = userEvent.setup();

    render(
      <InputSearch
        value="test"
        onChange={handleChange}
        onClear={handleClear}
        placeholder="Buscar..."
      />
    );

    const clearButton = screen.getByLabelText("Limpiar búsqueda");
    expect(clearButton).toBeInTheDocument();

    await user.click(clearButton);
    expect(handleChange).toHaveBeenCalledWith("");
    expect(handleClear).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      const input = screen.getByPlaceholderText("Buscar...");
      expect(input).toHaveFocus();
    });
  });

  it("retains focus on input after search is executed via debounce", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <InputSearch
        value=""
        onChange={handleChange}
        placeholder="Buscar..."
        debounceMs={50}
      />
    );

    const input = screen.getByPlaceholderText("Buscar...");
    await user.type(input, "admin");

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledWith("admin");
    });

    expect(input).toHaveFocus();
  });

  it("restores focus when temporarily disabled and then re-enabled", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <InputSearch
        value=""
        onChange={vi.fn()}
        placeholder="Buscar..."
        disabled={false}
      />
    );

    const input = screen.getByPlaceholderText("Buscar...");
    await user.click(input);
    expect(input).toHaveFocus();

    // Temporarily disabled (e.g. during a mutation)
    rerender(
      <InputSearch
        value=""
        onChange={vi.fn()}
        placeholder="Buscar..."
        disabled={true}
      />
    );

    // Re-enabled
    rerender(
      <InputSearch
        value=""
        onChange={vi.fn()}
        placeholder="Buscar..."
        disabled={false}
      />
    );

    await waitFor(() => {
      expect(input).toHaveFocus();
    });
  });

  it("renders with fullWidth by default to fill container width", () => {
    const { container } = render(
      <InputSearch
        value=""
        onChange={vi.fn()}
        placeholder="Buscar..."
      />
    );

    expect(container.querySelector(".MuiFormControl-fullWidth")).toBeInTheDocument();
  });

  it("allows disabling fullWidth when fullWidth={false}", () => {
    const { container } = render(
      <InputSearch
        value=""
        onChange={vi.fn()}
        placeholder="Buscar..."
        fullWidth={false}
      />
    );

    expect(container.querySelector(".MuiFormControl-fullWidth")).not.toBeInTheDocument();
  });
});

