import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InvoiceBarcodeConflictsAlert from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceBarcodeConflictsAlert";

describe("InvoiceBarcodeConflictsAlert", () => {
  it("announces the barcode, the affected row, and both supplier IDs after a conflict appears", () => {
    const onJumpToRow = vi.fn();
    const { rerender } = render(<InvoiceBarcodeConflictsAlert conflicts={[]} onJumpToRow={onJumpToRow} />);
    const announcement = screen.getByRole("status");
    expect(announcement).toBeEmptyDOMElement();

    rerender(<InvoiceBarcodeConflictsAlert conflicts={[{
      barcode: "00042",
      rowIndex: 2,
      providerId: "9007199254740993",
      match: { kind: "catalog", productId: "4", providerId: "25", name: "Producto actual", rowIndex: 0 },
    }]} onJumpToRow={onJumpToRow} />);

    expect(within(announcement).getByText("Códigos de barras duplicados")).toBeInTheDocument();
    expect(within(announcement).getByText("Fila 3 · Código 00042 · ID del proveedor 9007199254740993")).toBeInTheDocument();
    expect(within(announcement).getByText("El código ya existe para la fila 1 (Producto actual, producto 4) · ID del proveedor 25.")).toBeInTheDocument();

    rerender(<InvoiceBarcodeConflictsAlert conflicts={[]} unresolved onJumpToRow={onJumpToRow} />);
    expect(announcement).toHaveTextContent("El catálogo rechazó un código de barras duplicado.");
    expect(announcement).not.toHaveTextContent("ID del proveedor 25");
    expect(within(announcement).queryByRole("button", { name: /Ir a fila/ })).not.toBeInTheDocument();
  });

  it("keeps additional conflicts available and jumps to the selected row", async () => {
    const user = userEvent.setup();
    const onJumpToRow = vi.fn();
    render(<InvoiceBarcodeConflictsAlert onJumpToRow={onJumpToRow} conflicts={[
      { barcode: "00042", rowIndex: 10, providerId: "13", match: { kind: "row", rowIndex: 1, providerId: "14" } },
      { barcode: "00099", rowIndex: 26, providerId: "13", match: { kind: "row", rowIndex: 10, providerId: null } },
    ]} />);

    await user.click(screen.getByRole("button", { name: "Ir a fila 11" }));
    expect(onJumpToRow).toHaveBeenLastCalledWith(10, expect.any(Number));
    await user.click(screen.getByText("Ver 1 conflicto más"));
    expect(screen.getByText("Fila 27 · Código 00099 · ID del proveedor 13")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Ir a fila 27" }));
    expect(onJumpToRow).toHaveBeenLastCalledWith(26, expect.any(Number));
  });
});
