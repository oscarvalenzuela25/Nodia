import Button from "@mui/material/Button";
import { useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { StorefrontMetadata } from "../../storefront/StorefrontMetadata";
import { formatCatalogMoney } from "../../storefront/catalog-display";
import { listingAnchor, rememberCatalogListing, restoreCatalogListing } from "../../storefront/catalog-return";
import {
  catalogPath, productPath, searchPath, storefrontPaths, storefrontSearchPath,
} from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import {
  CatalogDescription, CatalogHeading, CatalogLink, CatalogLinks, CatalogSection, CategoryLink, EmptyState, ListingCopy,
  ListingCover, ListingGrid, ListingLink, ListingPrice, SearchActions, SearchForm, SortControl,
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
  const { storeId } = view;

  useEffect(() => {
    let frame = 0;
    const scheduleRestore = (backForward: boolean) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => restoreCatalogListing(storeId, backForward));
    };
    const [visit] = performance.getEntriesByType("navigation");
    scheduleRestore(Boolean(visit && "type" in visit && visit.type === "back_forward"));
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) scheduleRestore(true);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      cancelAnimationFrame(frame);
    };
  }, [storeId]);

  return (
    <CatalogSection>
      <StorefrontMetadata
        host={view.host}
        path={canonicalPath}
        title={(category?.seo.title || title) + " | " + view.displayName}
        description={description}
        noindex={Boolean(noindex)}
      />
      <div>
        {category && <CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink>}
        <CatalogHeading>{title}</CatalogHeading>
        {catalog?.section.text && <CatalogDescription>{catalog.section.text}</CatalogDescription>}
      </div>
      {catalog?.categories.length ? (
        <CatalogLinks aria-label={t("catalog.categories")}>
          <CategoryLink href={storefrontPaths.products} aria-current="page">{t("catalog.allProducts")}</CategoryLink>
          {catalog.categories.map(item => (
            <CategoryLink key={item.id} href={catalogPath(1, item.slug)}>{item.title}</CategoryLink>
          ))}
        </CatalogLinks>
      ) : null}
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
          <Button variant="contained" type="submit" disableElevation>{t("pages.search")}</Button>
        </SearchActions>
        {filters && (filters.query || filters.category) && (
          <SortControl>
            <span>{t("catalog.sortLabel")}</span>
            <select name="sort" defaultValue={filters.sort === "relevance" ? "" : filters.sort ?? ""}>
              <option value="">{t(filters.query ? "catalog.sortRelevance" : "catalog.sortTitle")}</option>
              {filters.query && <option value="title">{t("catalog.sortTitle")}</option>}
              <option value="newest">{t("catalog.sortNewest")}</option>
            </select>
          </SortControl>
        )}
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
      {items?.length === 0 && (
        <EmptyState>
          <p>{t(search ? "catalog.noMatches" : "emptyProducts")}</p>
          {(search || category) && <CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink>}
        </EmptyState>
      )}
      {items && items.length > 0 && (
        <ListingGrid>
          {items.map((item, position) => {
            const price = item.priceFrom ? formatCatalogMoney(item.priceFrom, view.locale) : null;
            return (
              <li key={item.id}>
                <ListingLink href={productPath(item.slug)} id={listingAnchor(item.id)}
                  onClick={event => rememberCatalogListing(event, storeId, { listingId: item.id, slug: item.slug })}>
                  <ListingCover image={item.cover} priority={position === 0 ? "lcp" : "deferred"} />
                  <ListingCopy>
                    <h2>{item.title}</h2>
                    {item.summary && <p>{item.summary}</p>}
                    {price && <ListingPrice>{item.hasPriceRange === false ? price : t("catalog.priceFrom", { price })}</ListingPrice>}
                  </ListingCopy>
                </ListingLink>
              </li>
            );
          })}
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
