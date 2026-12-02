import type { ProductFormData } from "../pages/BusinessDetail/components/ProductsTab/components/ProductModal";
import type { ProductSaveTarget } from "../pages/BusinessDetail/components/ProductsTab/components/ProductModal/hooks/useDeferredProductSave";
import type { UpdateProductPayload } from "./types";

export function buildCatalogProductUpdate(
  data: ProductFormData,
  target?: ProductSaveTarget,
  fallbackVersion?: number,
): UpdateProductPayload {
  const expectedVersion = target?.version ?? data.expected_version ?? fallbackVersion;
  const publication = data.publication && {
    is_publish: data.publication.value,
    expected_publication_version: data.publication.expectedVersion,
  };

  if (data.publication?.only) return { ...publication, expected_version: expectedVersion };

  return {
    expected_version: expectedVersion,
    ...publication,
    code: data.code,
    measurement_unit: data.measurement_unit,
    name: data.name,
    alias: data.alias,
    cost_price: data.cost_price,
    cost_price_tax: data.cost_price_tax,
    sale_price: data.sale_price,
    barcode: data.barcode,
    offer_price: data.offer_price,
    is_offer_enabled: data.is_offer_enabled,
    track_stock: data.track_stock,
    allow_zero_stock_sales: data.allow_zero_stock_sales,
    stock: data.stock,
    ...(data.price_update_target_expected_version === undefined ? {} : {
      price_update_target_expected_version: data.price_update_target_expected_version,
    }),
    provider_id: data.provider_id || null,
    is_active: data.is_active,
  };
}
