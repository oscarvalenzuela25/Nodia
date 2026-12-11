import Button from "@mui/material/Button";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { formatCatalogMoney } from "../../storefront/catalog-display";
import {
  catalogPath, productPath, searchPath, storefrontPaths, storefrontSearchPath,
} from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import {
  CatalogDescription, CatalogHeading, CatalogLink, CatalogLinks, CatalogSection, ListingCopy, ListingCover,
  ListingGrid, ListingLink, SearchActions, SearchForm,
} from "./styles";

type CatalogView = Extract<StorefrontView, { page: "products" | "category" | "search" }>;

export default function CatalogPage() {
  const view = useOutletContext<CatalogView>();
  const { t } = useTranslation("ecommerce");
  const inputId = useId();
  const search = view.page === "search" ? view : undefined;
  const catalog = view.page === "search" ? undefined : view;
  const category = catalog?.category;
  const items = search?.results?.items ?? catalog?.catalog.items;
  const title = catalog?.section.title ?? t("pages.search");
  const description = category?.seo.description ?? catalog?.section.text;
  const canonicalPath = catalog ? catalogPath(catalog.catalog.page, category?.slug) : storefrontSearchPath;
  const noindex = search || view.host.endsWith(".test") || (category && !category.hasListings);
  const filters = search?.filters;
  const activeCategory = filters?.category ?? category?.slug;
  const invalid = search?.problem === "invalid";
  const nextCursor = search?.results?.nextCursor;

  return (
    <CatalogSection>
      <title>{(category?.seo.title || title) + " | " + view.displayName}</title>
      <link rel="canonical" href={"https://" + view.host + canonicalPath} />
      {description && <meta name="description" content={description} />}
      {noindex && <meta name="robots" content="noindex" />}
      <div>
        {category && <CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink>}
        <CatalogHeading>{title}</CatalogHeading>
        {catalog?.section.text && <CatalogDescription>{catalog.section.text}</CatalogDescription>}
      </div>
      <SearchForm action={storefrontSearchPath} method="get" role="search">
        <label htmlFor={inputId}>{activeCategory ? t("catalog.searchCategory") : t("catalog.searchLabel")}</label>
        <SearchActions>
          <input
            id={inputId}
            type="search"
            name="q"
            defaultValue={filters?.query}
            minLength={2}
            maxLength={120}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? inputId + "-error" : undefined}
          />
          {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
          {filters?.sort && <input type="hidden" name="sort" value={filters.sort} />}
          <Button variant="contained" type="submit" disableElevation>{t("pages.search")}</Button>
        </SearchActions>
        {invalid && <p id={inputId + "-error"} role="alert">{t("catalog.invalidSearch")}</p>}
        {search?.problem === "expired" && filters && (
          <div role="alert">
            <p>{t("catalog.searchChanged")}</p>
            <CatalogLink href={searchPath(filters)}>{t("catalog.restartSearch")}</CatalogLink>
          </div>
        )}
        {search && activeCategory && (
          <CatalogLink href={searchPath({ query: filters?.query ?? "" })}>{t("catalog.searchAll")}</CatalogLink>
        )}
      </SearchForm>
      {catalog?.categories.some(item => item.hasListings) && (
        <CatalogLinks aria-label={t("catalog.categories")}>
          {catalog.categories.filter(item => item.hasListings).map(item => (
            <CatalogLink key={item.id} href={catalogPath(1, item.slug)}>{item.title}</CatalogLink>
          ))}
        </CatalogLinks>
      )}
      {items?.length === 0 && <p>{t(search ? "catalog.noMatches" : "emptyProducts")}</p>}
      {items && items.length > 0 && (
        <ListingGrid>
          {items.map((item, position) => (
            <li key={item.id}>
              <ListingLink href={productPath(item.slug)}>
                {item.cover && (
                  <ListingCover src={item.cover.path} alt={item.cover.altText} width={item.cover.width}
                    height={item.cover.height} loading={position === 0 ? "eager" : "lazy"} decoding="async" />
                )}
                <ListingCopy>
                  <h2>{item.title}</h2>
                  {item.summary && <p>{item.summary}</p>}
                  {item.priceFrom && <p>{t("catalog.priceFrom", { price: formatCatalogMoney(item.priceFrom, view.locale) })}</p>}
                </ListingCopy>
              </ListingLink>
            </li>
          ))}
        </ListingGrid>
      )}
      {catalog && (catalog.catalog.page > 1 || catalog.catalog.hasNext) && (
        <CatalogLinks aria-label={t("catalog.pagination")}>
          {catalog.catalog.page > 1 && (
            <CatalogLink href={catalogPath(catalog.catalog.page - 1, category?.slug)} rel="prev">
              {t("catalog.previous")}
            </CatalogLink>
          )}
          <span>{t("catalog.page", { page: catalog.catalog.page })}</span>
          {catalog.catalog.hasNext && (
            <CatalogLink href={catalogPath(catalog.catalog.page + 1, category?.slug)} rel="next">
              {t("catalog.next")}
            </CatalogLink>
          )}
        </CatalogLinks>
      )}
      {filters && nextCursor && (
        <CatalogLink href={searchPath(filters, nextCursor)}>{t("catalog.moreResults")}</CatalogLink>
      )}
    </CatalogSection>
  );
}
