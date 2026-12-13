import { HttpException, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager } from 'typeorm';
import { envs } from '../../config/envs.config.js';
import { storefrontCompositionVersion } from '../dto/storefront-bootstrap.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { catalogAttributeLabel } from '../storefront/catalog-attribute-label.js';
import {
  catalogPageSize, catalogRevision, catalogSlug, decodeCatalogCursor, encodeCatalogCursor,
  invalidCatalogFilter, readCatalogQuery, readDiscoveryQuery, record, variantValues, type CatalogPosition,
} from '../storefront/catalog-query.js';
import { CatalogScopeRepository } from '../storefront/catalog-scope.repository.js';
import { StorefrontCatalogRepository } from '../storefront/storefront-catalog.repository.js';
import type {
  CatalogAlias, CatalogScope, CatalogSlugAlias, PublicCatalogAttribute, PublicCatalogCategory, PublicCatalogMoney,
} from '../storefront/storefront-catalog.types.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

function missingStore() {
  return ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
}

function unavailable() {
  return ecommerceError(503, 'CATALOG_UNAVAILABLE', 'catalog_unavailable');
}

function asCatalogError(error: unknown): never {
  if (error instanceof HttpException) throw error;
  throw unavailable();
}

function money(amount: string | null): PublicCatalogMoney | null {
  return amount === null ? null : { amountMinor: amount, currency: 'CLP' };
}

function categoryProjection(row: { id: string; slug: string; title: string; hasListings: boolean }): PublicCatalogCategory {
  return { id: row.id, slug: row.slug, title: row.title, hasListings: row.hasListings,
    description: null, seo: { title: null, description: null } };
}

function publicOptions(value: unknown, visible: Set<string>) {
  if (!Array.isArray(value)) throw unavailable();
  return value.map(option => {
    if (!record(option) || typeof option.id !== 'string' || !isUUID(option.id) ||
        typeof option.name !== 'string' || !Array.isArray(option.values)) throw unavailable();
    const values = option.values.map(item => {
      if (!record(item) || typeof item.id !== 'string' || !isUUID(item.id) ||
          typeof item.label !== 'string') throw unavailable();
      return { id: item.id, label: item.label };
    }).filter(item => visible.has(item.id));
    return { id: option.id, name: option.name, values };
  }).filter(option => option.values.length > 0);
}

@Injectable()
export class ReadStorefrontCatalog {
  constructor(
    private readonly database: DataSource,
    private readonly scopes: CatalogScopeRepository,
    private readonly catalog: StorefrontCatalogRepository,
  ) {}

  listings(rawHost: unknown, filters: unknown, composition?: unknown) {
    const query = readCatalogQuery(filters);
    return this.consistentRead(rawHost, async (manager, scope) => {
      const secret = envs.NODIA_STOREFRONT_INTERNAL_TOKEN;
      const after = 'page' in query ? undefined : decodeCatalogCursor(scope, query, secret);
      let categoryId: string | null = null;
      if (query.category) {
        const [category] = await this.catalog.categories(manager, scope, query.category);
        if (!category || category.slug !== query.category) {
          throw ecommerceError(404, 'CATEGORY_NOT_FOUND', 'catalog_category_not_found');
        }
        categoryId = category.id;
      }
      const limit = 'page' in query ? catalogPageSize : query.limit;
      let collectionId: string | null = null;
      if (query.collection) {
        const collection = await this.collectionInScope(manager, scope, query.collection);
        if (collection.slug !== query.collection) return { redirectSlug: collection.slug } satisfies CatalogSlugAlias;
        collectionId = collection.id;
      }
      const discovery = query.discovery
        ? await this.catalog.discover(manager, scope, query, categoryId, collectionId, after)
        : undefined;
      if (discovery && !discovery.accepted) throw invalidCatalogFilter();
      const rows = discovery ? discovery.items : await this.catalog.list(manager, scope, query, categoryId, after);
      const hasNext = rows.length > limit;
      const slice = rows.slice(0, limit);
      const items = slice.map(({ id, slug, title, summary, cover, price, hasPriceRange, variantId }) => ({
        id, slug, title, summary, cover, priceFrom: money(price),
        ...(composition === String(storefrontCompositionVersion) && { hasPriceRange }),
        ...(variantId && { variantId }),
      }));
      const { catalogRevision } = scope;
      const formatLabel = catalogAttributeLabel(scope.locale);
      const facets = discovery ? {
        facets: discovery.facets.map(({ key, label, options, kind }) => ({
          key, label, options: options.map(option => ({ ...option, label: formatLabel(kind, option.label) })),
        })),
        total: discovery.total,
      } : {};
      if ('page' in query) {
        if (query.page > 1 && !slice.length) throw ecommerceError(404, 'CATALOG_PAGE_NOT_FOUND', 'catalog_page_not_found');
        return { items, page: query.page, hasNext, catalogRevision, ...facets };
      }
      const last = slice.at(-1);
      if (!hasNext || !last) return { items, nextCursor: null, catalogRevision, ...facets };
      const position: CatalogPosition = [last.rank, last.titleSort, last.publishedAt, last.id];
      if (collectionId) {
        if (!last.collectionPosition) throw unavailable();
        position[4] = last.collectionPosition;
      }
      return { items, nextCursor: encodeCatalogCursor(scope, query, position, secret), catalogRevision, ...facets };
    });
  }

  listing(rawHost: unknown, slug: string, rawDiscovery?: unknown) {
    const discovery = readDiscoveryQuery({ discovery: rawDiscovery });
    return this.consistentRead(rawHost, async (manager, scope) => {
      const row = catalogSlug(slug, 96) ? await this.catalog.find(manager, scope, slug) : undefined;
      if (!row) throw ecommerceError(404, 'LISTING_NOT_FOUND', 'catalog_listing_not_found');
      if (row.slug !== slug) return { redirectSlug: row.slug } satisfies CatalogSlugAlias;
      const images = await this.catalog.images(manager, scope, row);
      const variants = (await this.catalog.variants(manager, scope, row))
        .map(variant => ({
          variantId: variant.variantId, values: variantValues(variant.values),
          price: money(variant.price), availability: variant.availability,
        }));
      if (!variants.length) throw unavailable();
      const visible = new Set(variants.flatMap(variant => variant.values.map(value => value.valueId)));
      const { id, title, summary, description, seoTitle, seoDescription } = row;
      const detail = { id, slug, title, summary, description, images, variants,
        seo: { title: seoTitle, description: seoDescription },
        options: publicOptions(row.options, visible), catalogRevision: scope.catalogRevision };
      if (!discovery) return detail;

      const attributes = await this.catalog.attributes(manager, scope, id, variants.map(variant => variant.variantId));
      const groups = new Map<string | null, PublicCatalogAttribute[]>();
      const formatLabel = catalogAttributeLabel(scope.locale);
      for (const { variantId, kind, key, label, value } of attributes) {
        const group = groups.get(variantId) ?? [];
        group.push({ key, label, value: formatLabel(kind, value) });
        groups.set(variantId, group);
      }
      return {
        ...detail, attributes: groups.get(null) ?? [],
        variants: variants.map(variant => ({ ...variant, attributes: groups.get(variant.variantId) ?? [] })),
      };
    });
  }

  categories(rawHost: unknown) {
    return this.consistentRead(rawHost, async (manager, scope) => ({
      items: (await this.catalog.categories(manager, scope)).map(categoryProjection), catalogRevision: scope.catalogRevision,
    }));
  }

  category(rawHost: unknown, slug: string) {
    return this.consistentRead(rawHost, async (manager, scope) => {
      const [row] = catalogSlug(slug) ? await this.catalog.categories(manager, scope, slug) : [];
      if (!row) throw ecommerceError(404, 'CATEGORY_NOT_FOUND', 'catalog_category_not_found');
      if (row.slug !== slug) return { redirectSlug: row.slug } satisfies CatalogSlugAlias;
      return { ...categoryProjection(row), catalogRevision: scope.catalogRevision };
    });
  }

  collections(rawHost: unknown) {
    return this.consistentRead(rawHost, async (manager, scope) => ({
      items: (await this.catalog.collections(manager, scope)).filter(collection => collection.hasListings),
      catalogRevision: scope.catalogRevision,
    }));
  }

  collection(rawHost: unknown, slug: string) {
    return this.consistentRead(rawHost, async (manager, scope) => {
      const row = await this.collectionInScope(manager, scope, slug);
      if (row.slug !== slug) return { redirectSlug: row.slug } satisfies CatalogSlugAlias;
      return { ...row, catalogRevision: scope.catalogRevision };
    });
  }

  urls(rawHost: unknown, rawDiscovery?: unknown) {
    const discovery = readDiscoveryQuery({ discovery: rawDiscovery });
    return this.consistentRead(rawHost, async (manager, scope) => {
      const products = (await this.catalog.listingUrls(manager, scope))
        .map(({ slug, lastModified }) => ({ path: '/productos/' + slug, lastModified }));
      const categories = (await this.catalog.categories(manager, scope))
        .filter(category => category.hasListings)
        .map(category => ({ path: '/categorias/' + category.slug }));
      const collections = discovery ? (await this.catalog.collections(manager, scope))
        .filter(collection => collection.hasListings)
        .map(collection => ({ path: '/colecciones/' + collection.slug })) : [];
      return { items: [...products, ...categories, ...collections], catalogRevision: scope.catalogRevision };
    });
  }

  async cache(rawHost: unknown, filter: unknown) {
    if (!record(filter) || Object.keys(filter).some(key => key !== 'since') ||
        (filter.since !== undefined && !catalogRevision(filter.since))) throw invalidCatalogFilter();
    const host = this.host(rawHost);
    const scope = await this.scopes.find(host).catch(asCatalogError);
    if (!scope) throw missingStore();
    if (scope.host !== host) return { canonicalHost: scope.host };
    const changes = await this.scopes.changes(scope, filter.since).catch(asCatalogError);
    return { host, storeId: scope.storeId, locale: scope.locale, currency: scope.currency,
      catalogRevision: scope.catalogRevision, contentRevision: scope.contentRevision, storeVersion: scope.storeVersion,
      changes };
  }

  async acknowledge(rawHost: unknown, body: unknown): Promise<void> {
    if (!record(body) || !catalogRevision(body.revision) || Object.keys(body).length !== 1) throw invalidCatalogFilter();
    const host = this.host(rawHost);
    const { revision } = body;
    await this.database.transaction(async manager => {
      const scope = await this.scopes.find(host, manager);
      if (!scope || scope.host !== host) throw missingStore();
      if (BigInt(revision) > BigInt(scope.catalogRevision)) throw ecommerceError(409, 'CATALOG_CHANGED', 'catalog_changed');
      await this.scopes.acknowledge(manager, scope, revision);
    }).catch(asCatalogError);
  }

  private host(raw: unknown): string {
    const host = normalizeStorefrontHost(raw);
    if (!host) throw missingStore();
    return host;
  }

  private async collectionInScope(manager: EntityManager, scope: CatalogScope, slug: string) {
    const [collection] = catalogSlug(slug) ? await this.catalog.collections(manager, scope, slug) : [];
    if (!collection) throw ecommerceError(404, 'COLLECTION_NOT_FOUND', 'catalog_collection_not_found');
    return collection;
  }

  private consistentRead<T>(
    rawHost: unknown, read: (manager: EntityManager, scope: CatalogScope) => Promise<T>,
  ): Promise<T | CatalogAlias> {
    const host = this.host(rawHost);
    return this.database.transaction('REPEATABLE READ', async manager => {
      const scope = await this.scopes.find(host, manager);
      if (!scope) throw missingStore();
      if (scope.host !== host) return { canonicalHost: scope.host };
      return read(manager, scope);
    }).catch(asCatalogError);
  }
}
