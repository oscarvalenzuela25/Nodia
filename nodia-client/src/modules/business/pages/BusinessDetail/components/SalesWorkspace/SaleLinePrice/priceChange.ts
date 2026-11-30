import type { CartLine } from "../../../../../infrastructure/salesTypes";
import type { ProductEntity, UpdateProductPayload } from "../../../../../infrastructure/types";
import { roundSalePrice } from "../../../../../../../utils/salePrice";
import { moneyInteger, productToCartLine } from "../../../../../infrastructure/salesPolicies";

export function permanentSalePricePatch(product: ProductEntity, line: CartLine, value: string): UpdateProductPayload & { sale_price: number } {
  if (product.id !== line.product_id || product.version !== line.expected_product_version) throw new Error("price_changed");
  const current = productToCartLine(product);
  if (current.expected_unit_price !== line.expected_unit_price || current.measurement_unit !== (line.measurement_unit ?? "unit")) throw new Error("price_changed");
  const canonical = moneyInteger(value);
  const salePrice = canonical === null ? null : roundSalePrice(Number(canonical));
  if (salePrice === null) throw new Error("invalid_price");
  return { sale_price: salePrice, is_offer_enabled: false, expected_version: product.version };
}
