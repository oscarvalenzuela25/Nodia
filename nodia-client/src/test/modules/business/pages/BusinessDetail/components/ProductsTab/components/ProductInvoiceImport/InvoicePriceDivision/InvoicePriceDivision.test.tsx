import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InvoicePriceDivision, { type InvoiceAdjustments } from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoicePriceDivision";
import InvoiceStockCell from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceStockCell";
import type { InvoiceProvisionalRow } from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/helpers";
import { evaluateInvoiceStock, observeInvoiceStock } from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceStock";

const row: InvoiceProvisionalRow = {
  name: "Manzanas", code: "M01", quantity: 4, cost_price: 1000, cost_price_tax: 1190, sale_price: 1600,
  is_active: true, isUpdate: false, isValid: true, errors: [], stockReview: observeInvoiceStock(),
};

describe("Ajuste de stock de la fila OCR", () => {
  it("proposes the invoice quantity and preserves a manual replacement after changing the factor", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn<(adjustments: InvoiceAdjustments) => boolean>().mockReturnValue(true);
    const { rerender } = render(<InvoicePriceDivision row={row} disabled={false} onApply={onApply} onClose={vi.fn()} />);
    const factor = screen.getByRole("textbox", { name: "Multiplicar cantidad por" });
    const stock = screen.getByRole("textbox", { name: "Cantidad de stock" });
    expect(stock).toHaveValue("4");

    await user.clear(factor);
    await user.type(factor, "4");
    expect(stock).toHaveValue("16");
    await user.clear(stock);
    await user.type(stock, "0");
    await user.click(screen.getByRole("button", { name: "Sumar al stock · Manzanas" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const updated = onApply.mock.calls[0][0].stock;
    expect(updated).toMatchObject({ quantity: "0", mode: "replace", multiplierOverride: { value: 4, remember: true } });
    expect(evaluateInvoiceStock(updated, row.quantity)).toEqual({ action: { mode: "replace", quantity: 0 }, projectedBalance: 0 });
    rerender(<table><tbody><tr><InvoiceStockCell name={row.name} review={updated}
      result={evaluateInvoiceStock(updated, row.quantity)} invoicedQuantity={row.quantity} disabled={false} onChange={vi.fn()} /></tr></tbody></table>);
    expect(screen.getByRole("cell")).toHaveClass("MuiTableCell-alignLeft");
    expect(screen.getByRole("textbox", { name: "Cantidad de stock" })).toHaveValue("0");
  });

  it("keeps invalid stock out of the draft and preserves an explicit blank", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn<(adjustments: InvoiceAdjustments) => boolean>().mockReturnValue(true);
    render(<InvoicePriceDivision row={row} disabled={false} onApply={onApply} onClose={vi.fn()} />);
    const stock = screen.getByRole("textbox", { name: "Cantidad de stock" });
    const save = screen.getByRole("button", { name: "Guardar" });
    await user.clear(stock);
    await user.type(stock, "0.0001");
    expect(stock).toHaveAttribute("aria-invalid", "true");
    expect(save).toBeDisabled();

    await user.clear(stock);
    await user.click(save);
    const updated = onApply.mock.calls[0][0].stock;
    expect(updated?.quantity).toBe("");
    expect(evaluateInvoiceStock(updated, row.quantity)).toEqual({});
  });
});
