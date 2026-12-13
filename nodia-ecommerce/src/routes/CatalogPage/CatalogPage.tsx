import Button from "@mui/material/Button";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { StorefrontMetadata } from "../../storefront/StorefrontMetadata";
import { formatCatalogMoney } from "../../storefront/catalog-display";
import { listingAnchor, rememberCatalogListing } from "../../storefront/catalog-return";
import {
  catalogPath, catalogSelectionPath, collectionPath, productPath, searchPath, storefrontPaths, storefrontSearchPath,
} from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import { CatalogFilters } from "./CatalogFilters";
import { useCatalogBatches } from "./useCatalogBatches";
import {
  CatalogDescription, CatalogHeading, CatalogLink, CatalogLinks, CatalogSection, CategoryLink, EmptyState, ListingCopy,
  FiltersBar, ListingCover, ListingGrid, ListingLink, ListingPrice, SearchActions, SearchForm, SortControl,
} from "./styles";

type CatalogView = Extract<StorefrontView, { page: "products" | "category" | "collection" | "search" }>;

export default function CatalogPage() {
  const view = useOutletContext<CatalogView>();
  const { t } = useTranslation("ecommerce");
  const inputId = useId();
  const search = view.page === "search" ? view : undefined;
  const catalog = view.page === "search" ? undefined : view;
  const category = catalog?.category;
  const collection = catalog?.collection;
  const selection = catalog?.filters ?? [];
  const initial = catalog?.catalog;
  const pageNumber = initial && "page" in initial ? initial.page : 1;
  const path = collection ? collectionPath(collection.slug) : catalogPath(1, category?.slug);
  const filterPath = catalogSelectionPath(path, selection);
  const listing = useCatalogBatches({
    first: initial && "nextCursor" in initial ? initial : undefined, path: filterPath, storeId: view.storeId,
  });
  const items = listing.verifying ? undefined : search?.results?.items ?? listing.data?.items ?? initial?.items;
  const discovery = !listing.verifying && initial && "facets" in initial ? initial : undefined;
  const title = catalog?.section.title ?? t("pages.search");
  const description = category?.seo.description ?? catalog?.section.text;
  const canonicalPath = catalog
    ? collection ? collectionPath(collection.slug, pageNumber) : catalogPath(pageNumber, category?.slug)
    : storefrontSearchPath;
  const noindex = search || catalog?.filters || view.host.endsWith(".test") ||
    (category && !category.hasListings) || (collection && !collection.hasListings);
  const filters = search?.filters;
  const activeCategory = filters?.category ?? category?.slug;
  const invalid = search?.problem === "invalid";
  const nextCursor = search?.results?.nextCursor;
  const { storeId } = view;
  const publicationPath = (page: number) => collection ? collectionPath(collection.slug, page) : catalogPath(page, category?.slug);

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
        {(category || collection) && <CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink>}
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
      {catalog?.collections?.length ? (
        <CatalogLinks aria-label={t("catalog.collections")}>
          {catalog.collections.map(item => (
            <CategoryLink key={item.id} href={collectionPath(item.slug)}>{item.title}</CategoryLink>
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
      {catalog && (discovery || selection.length > 0) && (
        <CatalogFilters path={path} facets={discovery?.facets ?? []} selection={selection}
          total={catalog.filterProblem ? undefined : discovery?.total} />
      )}
      {(catalog?.filterProblem || listing.problem) && (
        <EmptyState role={listing.problem === "changed" ? "status" : "alert"}>
          <p>{t(`filters.${catalog?.filterProblem ?? listing.problem}`)}</p>
          {catalog?.filterProblem === "invalid" && selection.length === 0 &&
            <CatalogLink href={path}>{t("filters.clear")}</CatalogLink>}
          {catalog?.filterProblem === "unavailable" && <CatalogLink href={filterPath}>{t("retry")}</CatalogLink>}
          {listing.problem === "unavailable" && (
            <Button variant="outlined" onClick={listing.retry} disabled={listing.busy}>{t("retry")}</Button>
          )}
        </EmptyState>
      )}
      {listing.verifying && listing.busy && <p role="status">{t("filters.checking")}</p>}
      {!catalog?.filterProblem && items?.length === 0 && (
        <EmptyState>
          <p>{t(selection.length ? "filters.noMatches" : search ? "catalog.noMatches" :
            collection ? "catalog.emptyCollection" : "emptyProducts")}</p>
          {(search || category || collection) && <CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink>}
        </EmptyState>
      )}
      {items && items.length > 0 && (
        <ListingGrid id="catalog-results" tabIndex={-1} aria-busy={listing.busy || undefined}>
          {items.map((item, position) => {
            const price = item.priceFrom ? formatCatalogMoney(item.priceFrom, view.locale) : null;
            return (
              <li key={item.id}>
                <ListingLink href={productPath(item.slug, item.variantId)} id={listingAnchor(item.id)}
                  onClick={event => rememberCatalogListing(event, storeId,
                    { listingId: item.id, slug: item.slug, batch: listing.lastVisit })}>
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
      {!catalog?.filters && initial && "page" in initial && (pageNumber > 1 || initial.hasNext) && (
        <CatalogLinks aria-label={t("catalog.pagination")}>
          {pageNumber > 1 && (
            <CatalogLink href={publicationPath(pageNumber - 1)} rel="prev">
              {t("catalog.previous")}
            </CatalogLink>
          )}
          <span>{t("catalog.page", { page: pageNumber })}</span>
          {initial.hasNext && (
            <CatalogLink href={publicationPath(pageNumber + 1)} rel="next">
              {t("catalog.next")}
            </CatalogLink>
          )}
        </CatalogLinks>
      )}
      {!listing.verifying && listing.data && (listing.lastVisit || listing.data.nextCursor) && (
        <FiltersBar as="nav" aria-label={t("catalog.pagination")}>
          {listing.lastVisit && (
            <Button variant="outlined" disabled={listing.busy} onClick={() => { void listing.load(); }}>
              {t("filters.first")}
            </Button>
          )}
          {listing.data.nextCursor && (
            <Button variant="outlined" disabled={listing.busy}
              onClick={() => { void listing.load(listing.data?.nextCursor ?? undefined); }}>
              {t("filters.next")}
            </Button>
          )}
        </FiltersBar>
      )}
      {filters && nextCursor && (
        <CatalogLink href={searchPath(filters, nextCursor)}>{t("catalog.moreResults")}</CatalogLink>
      )}
    </CatalogSection>
  );
}
