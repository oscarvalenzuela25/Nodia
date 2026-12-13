import { isUUID } from 'class-validator';
import { storefrontImagePathPattern } from '../dto/storefront-bootstrap.dto.js';
import { catalogPageSize } from '../storefront/catalog-query.js';
import { parseStorefrontPublication } from '../storefront/storefront-projection.js';
import type { ReferencePreviewStorefrontDto } from './reference-preview.dto.js';
import { referencePreviewUnavailable } from './reference-preview.repository.js';

interface PreviewListing {
  id: string;
  title: string;
  summary: string | null;
  price: string | null;
  cover: { path: string } | null;
}

function projectProduct(listing: PreviewListing): ReferencePreviewStorefrontDto['products'][number] {
  const { id, title, summary, price, cover } = listing;
  const amount = price === null ? null : Number(price);
  if (!isUUID(id, '4') || (amount !== null && (
    !Number.isInteger(amount) || amount < 0 || amount > 2147483647 || String(amount) !== price
  ))) throw referencePreviewUnavailable();

  const media = cover && storefrontImagePathPattern.exec(cover.path);
  if (cover && !media) throw referencePreviewUnavailable();
  return {
    id, title, description: summary ?? '', price: amount,
    image: media ? { id: media[1], digest: media[0].slice(-64) } : null,
  };
}

export function projectReferencePreview(
  revision: string, projection: unknown, listings: readonly PreviewListing[],
): ReferencePreviewStorefrontDto {
  const content = parseStorefrontPublication(projection, false);
  if (!content) throw referencePreviewUnavailable();
  const { background, accent } = content.theme;
  return {
    revision,
    name: content.displayName,
    description: content.content.home.text,
    locale: content.locale,
    theme: { background, accent },
    products: listings.slice(0, catalogPageSize).map(projectProduct),
    hasMore: listings.length > catalogPageSize,
  };
}
