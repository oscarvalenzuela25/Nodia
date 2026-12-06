import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import InvoiceBarcodeConflictsAlert from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceBarcodeConflictsAlert";

describe("InvoiceBarcodeConflictsAlert", () => {
  it("announces the barcode, the affected row, and both supplier IDs after a conflict appears", () => {
    const { rerender } = render(<InvoiceBarcodeConflictsAlert conflicts={[]} />);
    const announcement = screen.getByRole("status");
    expect(announcement).toBeEmptyDOMElement();

    rerender(<InvoiceBarcodeConflictsAlert conflicts={[{
      barcode: "00042",
      rowIndex: 2,
      providerId: "9007199254740993",
      match: { kind: "catalog", productId: "4", providerId: "25", name: "Producto actual", rowIndex: 0 },
    }]} />);

    expect(within(announcement).getByText("Códigos de barras duplicados")).toBeInTheDocument();
    expect(within(announcement).getByText("Fila 3 · Código 00042 · ID del proveedor 9007199254740993")).toBeInTheDocument();
    expect(within(announcement).getByText("El código ya existe para la fila 1 (Producto actual, producto 4) · ID del proveedor 25.")).toBeInTheDocument();

    rerender(<InvoiceBarcodeConflictsAlert conflicts={[]} unresolved />);
    expect(announcement).toHaveTextContent("El catálogo rechazó un código de barras duplicado.");
    expect(announcement).not.toHaveTextContent("ID del proveedor 25");
  });
});
