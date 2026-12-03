import {
  productFormDefaults,
  productFormSchema,
  type ProductFormInput,
  type ProductFormValues,
} from "../../BusinessDetail/components/ProductsTab/components/ProductModal/productFormSchema";
import { productGalleryLimit, type ProductDetailChanges, type ProductDetailData } from "./services";

export const editableFields = [
  "name", "alias", "code", "barcode", "measurement_unit", "provider_id",
  "cost_price", "cost_price_tax", "sale_price", "offer_price", "is_offer_enabled",
  "track_stock", "allow_zero_stock_sales", "stock", "is_active", "is_publish",
] as const satisfies readonly (keyof ProductFormInput & keyof ProductDetailChanges)[];

export type DetailField = typeof editableFields[number];
type DetailProduct = ProductDetailData["product"];
type FieldChanges = Pick<ProductDetailChanges, DetailField>;

export function buildProductFieldChanges(product: DetailProduct, form: ProductFormInput, valid: ProductFormValues): FieldChanges {
  const defaults = productFormDefaults(product);
  const changes: FieldChanges = {};
  function add<Field extends DetailField>(field: Field) {
    const value: FieldChanges[Field] = valid[field];
    const needsBalance = field === "stock" && valid.track_stock && valid.measurement_unit !== product.measurement_unit;
    if (value !== undefined && (needsBalance || (form[field] !== defaults[field] && value !== product[field]))) {
      changes[field] = value;
    }
  }
  editableFields.forEach(add);
  return changes;
}

export function productDraftIsDirty(product: DetailProduct, form: ProductFormInput) {
  const valid = productFormSchema.safeParse(form);
  if (valid.success) return Object.keys(buildProductFieldChanges(product, form, valid.data)).length > 0;
  const defaults = productFormDefaults(product);
  return editableFields.some((field) => form[field] !== defaults[field]);
}

export function previewProductFields(product: DetailProduct, changes: FieldChanges): DetailProduct {
  const preview = { ...product, ...changes };
  const hasPriceChange = ["sale_price", "offer_price", "is_offer_enabled"].some(key => Object.hasOwn(changes, key));
  if (!hasPriceChange) return preview;
  const amount = preview.is_offer_enabled ? preview.offer_price : preview.sale_price;
  return {
    ...preview,
    effective_price: amount === null ? null : String(amount),
    price_source: amount === null ? null : preview.is_offer_enabled ? "offer" : "regular",
  };
}

export const gallerySourceBytes = 8 * 1024 * 1024;
const galleryFileTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function classifyGalleryFiles(files: readonly File[], currentSize: number) {
  const accepted: File[] = [];
  const rejected: { file: File; reason: "type" | "size" | "limit" }[] = [];
  for (const file of files) {
    if (!galleryFileTypes.has(file.type)) rejected.push({ file, reason: "type" });
    else if (!file.size || file.size > gallerySourceBytes) rejected.push({ file, reason: "size" });
    else if (currentSize + accepted.length >= productGalleryLimit) rejected.push({ file, reason: "limit" });
    else accepted.push(file);
  }
  return { accepted, rejected };
}

export type DraftImage = { id: string } | { localId: string; file: File; url: string };

export function draftImageKey(image: DraftImage): string {
  return "id" in image ? image.id : image.localId;
}

export function galleryOrderMatches(draft: readonly DraftImage[], saved: readonly { id: string }[]) {
  return draft.length === saved.length && draft.every((image, index) => "id" in image && image.id === saved[index].id);
}

export function moveDraftImage<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items.slice();
  const result = items.slice();
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

/** Keep explicit removals/order and locally attached files, then add newly saved photos. */
export function rebaseGallery(draft: readonly DraftImage[], before: readonly { id: string }[], current: readonly { id: string }[]) {
  if (galleryOrderMatches(draft, before)) return current.map(({ id }) => ({ id }));

  const previouslySaved = new Set(before.map(image => image.id));
  const currentIds = new Set(current.map(image => image.id));
  return [
    ...draft.filter(image => !("id" in image) || currentIds.has(image.id)),
    ...current.filter(image => !previouslySaved.has(image.id)).map(({ id }) => ({ id })),
  ];
}
