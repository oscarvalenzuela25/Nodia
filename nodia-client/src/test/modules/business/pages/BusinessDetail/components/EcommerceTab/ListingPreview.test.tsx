import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ListingPreview } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/ListingPreview";
import type { ListingDetail } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingSchemas";

it("muestra el precio de una variante activa cuyo SKU no está habilitado para publicar", () => {
  const scope = {
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
    storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
    listingId: "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50",
    actorId: "test-editor",
    sessionVersion: 1,
  };
  const variant: ListingDetail["variants"][number] = {
    id: "b3aa87e7-cd4b-4aa5-af09-a110718c452c",
    productId: "1",
    values: [],
    isActive: true,
    weightGrams: null,
    dimensionsMm: null,
    product: {
      id: "1",
      name: "Presentación activa",
      code: "PRUEBA-ACTIVA",
      measurementUnit: "unit",
      active: true,
      publicationEligible: false,
      trackStock: true,
      allowsZeroStock: false,
      linkedVariantId: null,
      price: { amountMinor: "2150", currency: "CLP" },
      priceSource: "regular",
      reasonCodes: ["SKU_NOT_MARKED_FOR_PUBLICATION"],
    },
  };
  const listing: ListingDetail = {
    id: scope.listingId,
    businessId: scope.businessId,
    storeId: scope.storeId,
    version: "1",
    title: "Ficha de laboratorio",
    slug: "laboratorio",
    state: "draft",
    variantCount: 2,
    reasonCodes: [],
    summary: null,
    descriptionMarkdown: null,
    seoTitle: null,
    seoDescription: null,
    options: [],
    variants: [
      variant,
      {
        ...variant,
        id: "7a89dc36-d2f6-4144-8a01-80686a7da62e",
        productId: "2",
        isActive: false,
        product: { ...variant.product, id: "2", name: "Presentación inactiva" },
      },
    ],
  };

  render(<ListingPreview scope={scope} listing={listing} images={[]} onClose={vi.fn()} />);

  const dialog = within(screen.getByRole("dialog", { name: "Vista previa privada" }));
  expect(dialog.getByText("$2.150 x unidad")).toBeVisible();
  expect(dialog.getByText(/Para publicar, al menos una variante activa/)).toBeVisible();
  expect(dialog.queryByText("Presentación inactiva")).not.toBeInTheDocument();
});
