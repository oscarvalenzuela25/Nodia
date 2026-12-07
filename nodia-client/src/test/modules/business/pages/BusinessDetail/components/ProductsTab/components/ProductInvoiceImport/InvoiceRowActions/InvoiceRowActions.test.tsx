import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InvoiceRowActions from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceRowActions";
import i18n from "../../../../../../../../../../translate";

const reviewActions = [
  ["Editar fila", "onEdit", "business:product_menu_help.ocr_edit"],
  ["Ajustar precios y stock", "onDividePrices", "business:product_menu_help.ocr_adjust"],
  ["Actualizar otro producto", "onPriceRule", "business:product_menu_help.ocr_update_other"],
  ["Vincular con un producto existente", "onMatch", "business:product_menu_help.ocr_match"],
  ["Quitar fila de la lista", "onRemove", "business:product_menu_help.ocr_remove"],
] as const;

describe("InvoiceRowActions", () => {
  const setup = () => ({ index: 0, disabled: false, onMatch: vi.fn(), onEdit: vi.fn(), onRemove: vi.fn() });
  const setupReview = () => ({ ...setup(), onPriceRule: vi.fn(), onDividePrices: vi.fn() });

  it("presents the review actions in order with help that leaves their accessible names unchanged", async () => {
    const user = userEvent.setup();
    render(<InvoiceRowActions {...setupReview()} />);
    await user.click(screen.getByRole("button", { name: "Acciones del producto 1" }));

    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(reviewActions.length);
    reviewActions.forEach(([label, , helpKey], index) => {
      expect(i18n.exists(helpKey)).toBe(true);
      expect(items[index]).toHaveAccessibleName(label);
      expect(items[index]).toHaveAccessibleDescription(i18n.t(helpKey));
    });
  });

  it.each(reviewActions)("runs only %s and closes the menu", async (label, callback) => {
    const user = userEvent.setup();
    const props = setupReview();
    render(<InvoiceRowActions {...props} />);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Acciones del producto 1" });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: label }));
    expect(props[callback]).toHaveBeenCalledOnce();
    if (callback === "onDividePrices" || callback === "onRemove") {
      expect(props[callback]).toHaveBeenCalledWith(trigger);
    }
    for (const [, name] of reviewActions) {
      if (name !== callback) expect(props[name]).not.toHaveBeenCalled();
    }
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("supports keyboard opening, navigation, escape and focus return", async () => {
    const user = userEvent.setup();
    render(<InvoiceRowActions {...setup()} />);
    const trigger = screen.getByRole("button", { name: "Acciones del producto 1" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeVisible();
    expect(screen.getAllByRole("menuitem")).toHaveLength(3);
    expect(screen.getByRole("menuitem", { name: "Editar fila" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Vincular con un producto existente" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("blocks the trigger and already-open actions while the parent is busy", async () => {
    const user = userEvent.setup();
    const props = setup();
    const view = render(<InvoiceRowActions {...props} />);
    await user.click(screen.getByRole("button", { name: "Acciones del producto 1" }));
    view.rerender(<InvoiceRowActions {...props} disabled />);
    for (const action of screen.getAllByRole("menuitem")) {
      expect(action).toHaveAttribute("aria-disabled", "true");
    }
    await user.keyboard("{Enter}");
    expect(props.onMatch).not.toHaveBeenCalled();
    expect(props.onEdit).not.toHaveBeenCalled();
    expect(props.onRemove).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Acciones del producto 1" })).toBeDisabled();
  });
});
