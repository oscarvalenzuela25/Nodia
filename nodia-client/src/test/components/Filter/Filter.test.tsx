import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import Filter from "../../../../src/components/Filter";
import SelectMultipleInput from "../../../../src/components/inputs/SelectMultipleInput";

describe("Filter", () => {
  it("closes the select on Escape before closing the filter dialog", async () => {
    const user = userEvent.setup();
    render(
      <Filter onFilter={vi.fn()} onClear={vi.fn()}>
        <SelectMultipleInput label="Roles" options={["QA"]} value={[]} onChange={vi.fn()} />
      </Filter>,
    );
    const filter = screen.getByRole("button", { name: "Abrir filtros" });
    await user.click(filter);
    const select = screen.getByRole("button", { name: "Roles" });
    await user.click(select);
    expect(screen.getByRole("listbox", { name: "Roles" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(select).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(filter).toHaveFocus();
  });

  it("restores filter focus when an applied query reenables its trigger", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    const filter = (disabled: boolean) => (
      <Filter onFilter={apply} onClear={onClear} disabled={disabled}>Draft</Filter>
    );
    const apply = vi.fn(() => view.rerender(filter(true)));
    const view = render(filter(false));
    const trigger = screen.getByRole("button", { name: "Abrir filtros" });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Filtrar" }));
    expect(trigger).toBeDisabled();
    view.rerender(filter(false));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("blocks opening and applying while busy, and refreshes the draft on each open", async () => {
    const onOpen = vi.fn(),
      onFilter = vi.fn(),
      onClear = vi.fn();
    const view = render(
      <Filter disabled onOpen={onOpen} onFilter={onFilter} onClear={onClear}>
        <span>Draft</span>
      </Filter>,
    );
    const trigger = screen.getByRole("button", { name: /Abrir filtros/i });
    expect(trigger).toBeDisabled();
    expect(onOpen).not.toHaveBeenCalled();
    view.rerender(
      <Filter
        applyDisabled
        onOpen={onOpen}
        onFilter={onFilter}
        onClear={onClear}
      >
        <span>Draft</span>
      </Filter>,
    );
    await userEvent.click(trigger);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Filtrar" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await userEvent.click(trigger);
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onFilter).not.toHaveBeenCalled();
  });
  it("renders trigger and opens modal on click", async () => {
    const handleFilter = vi.fn();
    const handleClear = vi.fn();
    const user = userEvent.setup();

    render(
      <Filter
        onFilter={handleFilter}
        onClear={handleClear}
        activeCount={2}
        title="Custom Filter Title"
      >
        <div>Filter Content Inside</div>
      </Filter>,
    );

    const trigger = screen.getByRole("button", { name: /Abrir filtros/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    await user.click(trigger);

    expect(screen.getByText("Custom Filter Title")).toBeInTheDocument();
    expect(screen.getByText("Filter Content Inside")).toBeInTheDocument();

    // Click filter action
    const applyBtn = screen.getByRole("button", { name: /Filtrar|Filter/i });
    await user.click(applyBtn);

    expect(handleFilter).toHaveBeenCalledTimes(1);
  });

  it("calls onClear when clear button is clicked", async () => {
    const handleFilter = vi.fn();
    const handleClear = vi.fn();
    const user = userEvent.setup();

    render(
      <Filter
        onFilter={handleFilter}
        onClear={handleClear}
        title="Filter Title"
      >
        <div>Filter Content</div>
      </Filter>,
    );

    const trigger = screen.getByRole("button", { name: /Abrir filtros/i });
    await user.click(trigger);

    const clearBtn = screen.getByRole("button", {
      name: /Limpiar filtros|Clear filters/i,
    });
    await user.click(clearBtn);

    expect(handleClear).toHaveBeenCalledTimes(1);
  });
});
