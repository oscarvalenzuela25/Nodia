import { describe, expect, it } from "vitest";
import { findInvoiceBarcodeConflicts } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceBarcodeConflicts";

const businessId = "ceff0231-8881-4482-a842-fc14619bbaf7";
const invoiceProviderId = "9007199254740993";

describe("findInvoiceBarcodeConflicts", () => {
  it("points to the first draft row and preserves exact barcode and provider identifiers", () => {
    const conflicts = findInvoiceBarcodeConflicts([
      { barcode: "00042" },
      { barcode: "42" },
      { barcode: "00042", provider_id: "9007199254740995" },
      { barcode: null },
    ], [], businessId, invoiceProviderId);

    expect(conflicts).toEqual([{
      rowIndex: 2,
      barcode: "00042",
      providerId: "9007199254740995",
      match: { kind: "row", rowIndex: 0, providerId: invoiceProviderId },
    }]);
  });

  it("identifies a current catalog owner in the same business even when it is inactive", () => {
    const products = [
      { id: "4", business_id: businessId, name: "Archived product", barcode: "00042", provider_id: "25", is_active: false },
      { id: "5", business_id: "other-business", name: "Other business", barcode: "00043", provider_id: "26" },
    ];
    const conflicts = findInvoiceBarcodeConflicts([
      { id: "4" },
      { barcode: "00042", provider_id: null },
      { barcode: "00043" },
    ], products, businessId, invoiceProviderId);

    expect(conflicts).toEqual([{
      rowIndex: 1,
      barcode: "00042",
      providerId: null,
      match: { kind: "catalog", productId: "4", name: "Archived product", rowIndex: 0, providerId: "25" },
    }]);
  });

  it("allows the same product to retain its barcode and considers only selected fields on a manual match", () => {
    const products = [
      { id: "4", business_id: businessId, name: "Bound product", barcode: "00114", provider_id: "25" },
      { id: "6", business_id: businessId, name: "Current owner", barcode: "00092", provider_id: null },
    ];

    expect(findInvoiceBarcodeConflicts([
      { id: "4", barcode: "00114" },
      { id: "7", barcode: "00092", manual_match: { product_id: "7", business_id: businessId, expected_version: 1, fields: ["name"] } },
    ], products, businessId, invoiceProviderId)).toEqual([]);

    expect(findInvoiceBarcodeConflicts([
      {
        id: "4", barcode: "00092", provider_id: "31",
        manual_match: { product_id: "4", business_id: businessId, expected_version: 1, fields: ["barcode"] },
      },
    ], products, businessId, invoiceProviderId)).toEqual([{
      rowIndex: 0,
      barcode: "00092",
      providerId: "25",
      match: { kind: "catalog", productId: "6", name: "Current owner", rowIndex: undefined, providerId: null },
    }]);
  });
});
