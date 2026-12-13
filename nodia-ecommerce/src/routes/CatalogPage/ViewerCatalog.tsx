import { useId, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DemoStorefront, DemoStorefrontProduct } from "../../../../shared/ecommerce/demo-channel";
import { formatCatalogMoney } from "../../storefront/catalog-display";
import {
  CatalogDescription, CatalogHeading, CatalogSection, EmptyState, ListingCopy,
  ListingCover, ListingGrid, ListingPrice, SearchActions, SearchForm, SortControl,
} from "./styles";

type ViewerProduct = Pick<DemoStorefrontProduct, "id" | "title" | "description" | "price" | "image"> &
  Partial<Pick<DemoStorefrontProduct, "category" | "unit" | "options">>;
type ViewerStorefront = Pick<DemoStorefront, "revision" | "name" | "description"> & {
  locale: string;
  products: readonly ViewerProduct[];
};

function searchable(value: string, locale: string) {
  return value.toLocaleLowerCase(locale).normalize("NFD").replace(/\p{M}/gu, "");
}

export function ViewerCatalog({ storefront, children }: { storefront: ViewerStorefront; children: ReactNode }) {
  const { t } = useTranslation("ecommerce");
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const { name, description, locale, products } = storefront;
  const categories = Array.from(new Set(products.flatMap(product => product.category ? [product.category] : [])))
    .sort((first, second) => first.localeCompare(second, locale));
  const term = searchable(query.trim(), locale);
  const items = products.filter(product => (!category || product.category === category) &&
    (!term || [product.title, product.description, product.category ?? ""].some(value => searchable(value, locale).includes(term))));

  return (
    <CatalogSection lang={locale} data-storefront-revision={storefront.revision}>
      <title>{name}</title>
      <meta name="robots" content="noindex, nofollow" />
      <div>
        <CatalogHeading>{name}</CatalogHeading>
        {description && <CatalogDescription>{description}</CatalogDescription>}
      </div>
      {children}
      {products.length > 0 && (
        <SearchForm as="div" role="search">
          <label htmlFor={inputId}>{t("catalog.searchLabel")}</label>
          <SearchActions>
            <input id={inputId} type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120} />
          </SearchActions>
          {categories.length > 0 && (
            <SortControl>
              <span>{t("catalog.categories")}</span>
              <select value={category} onChange={event => setCategory(event.target.value)}>
                <option value="">{t("catalog.allProducts")}</option>
                {categories.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </SortControl>
          )}
        </SearchForm>
      )}
      {items.length ? (
        <ListingGrid>
          {items.map(product => {
            const price = product.price === null ? null : formatCatalogMoney({ amountMinor: String(product.price), currency: "CLP" }, locale);
            return (
              <li key={product.id}>
                <ListingCover image={product.image && { blob: product.image, altText: product.title }} decorative />
                <ListingCopy>
                  <h2>{product.title}</h2>
                  {product.description && <p>{product.description}</p>}
                  {product.category && <p>{product.category}</p>}
                  {price && <ListingPrice>{product.unit ? t("demo.unitPrice", { price, unit: product.unit }) : price}</ListingPrice>}
                  {product.options?.map(option => (
                    <p key={option.name}><strong>{option.name}</strong> · {option.values.join(", ")}</p>
                  ))}
                </ListingCopy>
              </li>
            );
          })}
        </ListingGrid>
      ) : (
        <EmptyState role="status"><p>{t(products.length ? "catalog.noMatches" : "emptyProducts")}</p></EmptyState>
      )}
    </CatalogSection>
  );
}
