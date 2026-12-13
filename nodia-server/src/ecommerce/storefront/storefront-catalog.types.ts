export interface CatalogScope {
  businessId: string;
  storeId: string;
  host: string;
  locale: string;
  currency: string;
  catalogRevision: string;
  contentRevision: string;
  storeVersion: string;
}

export interface PublicCatalogImage {
  path: string;
  altText: string;
  width: number;
  height: number;
}

export interface PublicCatalogMoney {
  amountMinor: string;
  currency: 'CLP';
}

export interface PublicCatalogListing {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  cover: PublicCatalogImage | null;
  priceFrom: PublicCatalogMoney | null;
  hasPriceRange?: boolean;
  variantId?: string;
}

export interface PublicCatalogCollection {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  hasListings: boolean;
}

export interface PublicCatalogAttribute {
  key: string;
  label: string;
  value: string;
}

export type CatalogAttributeKind = 'term' | 'quantity';

export interface PublicCatalogFacet {
  key: string;
  label: string;
  options: { value: string; label: string; count: number }[];
}

export interface PublicCatalogCategory {
  id: string;
  slug: string;
  title: string;
  description: null;
  seo: { title: null; description: null };
  hasListings: boolean;
}

export interface CatalogChange {
  revision: string;
  kind: string;
  slug?: string;
  previousSlug?: string;
  listingSlugs?: string[];
}

export type CatalogAlias = { canonicalHost: string };
export type CatalogSlugAlias = { redirectSlug: string };
