import type { CatalogProduct, CatalogVariant, Money } from "./catalog-contract";

export function formatCatalogMoney(price: Money, locale: string) {
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency: price.currency });
  return formatter.format(BigInt(price.amountMinor));
}

export function variantLabel(product: CatalogProduct, variant: CatalogVariant) {
  return product.options.flatMap(option => {
    const choice = variant.values.find(value => value.optionId === option.id);
    const value = option.values.find(value => value.id === choice?.valueId);
    return value ? [option.name + " · " + value.label] : [];
  }).join(" / ");
}

export function productStructuredData(product: CatalogProduct, canonical: string, host: string) {
  const source = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": canonical + "#product",
    name: product.title,
    url: canonical,
    description: product.summary || product.description || undefined,
    image: product.images.length ? product.images.map(image => "https://" + host + image.path) : undefined,
  };
  return JSON.stringify(source).replace(/</g, "\\u003c");
}
