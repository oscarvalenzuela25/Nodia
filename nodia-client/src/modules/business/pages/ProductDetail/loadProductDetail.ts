export type ProductDetailModule = typeof import("./index");

let pending: Promise<ProductDetailModule> | undefined;

export function loadProductDetail() {
  pending ??= import("./index").catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
