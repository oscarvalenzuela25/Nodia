import { BadRequestException, ConflictException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { EntityManager } from 'typeorm';
import type { Product } from '../product/entities/product.entity.js';
import type { ProductImage } from './entities/product-image.entity.js';

export const PRODUCT_GALLERY_LIMIT = 10;

export type ProductGalleryMedia = {
  id: string;
  position: number;
  storage_key: string;
  mime_type: string;
  width: number;
  height: number;
  byte_size: number;
};

export function readProductGallery(
  manager: EntityManager,
  businessId: string,
  productId: string,
  includeGallery: boolean,
) {
  return manager.query<ProductGalleryMedia[]>(
    `SELECT id::text, gallery_position AS position, storage_key, mime_type,
       width, height, byte_size
     FROM product_images
     WHERE business_id=$1 AND product_id=$2 AND gallery_position IS NOT NULL
       AND ($3::boolean OR gallery_position=1)
       AND mime_type IS NOT NULL AND width IS NOT NULL
       AND height IS NOT NULL AND byte_size IS NOT NULL
     ORDER BY gallery_position`,
    [businessId, productId, includeGallery],
  );
}

type Candidate = Pick<
  ProductImage,
  | 'id'
  | 'gallery_position'
  | 'status'
  | 'upload_purpose'
  | 'uploaded_by'
  | 'cleanup_after'
  | 'sha256'
  | 'width'
  | 'height'
  | 'byte_size'
  | 'mime_type'
>;

/** Call after locking the product and validating its current version in this transaction. */
export async function applyProductGallery(
  manager: EntityManager,
  {
    product,
    actorId,
    imageIds,
  }: {
    product: Pick<Product, 'business_id' | 'id' | 'version'>;
    actorId: string;
    imageIds: readonly string[];
  },
) {
  if (
    imageIds.length > PRODUCT_GALLERY_LIMIT ||
    imageIds.some((id) => !isUUID(id, 'loose'))
  )
    throw new BadRequestException('product:image_request_invalid');
  const ids = imageIds.map((id) => id.toLowerCase());
  if (new Set(ids).size !== ids.length)
    throw new BadRequestException('product:image_request_invalid');

  const parameters = [product.business_id, product.id, ids];
  const candidates = await manager.query<Candidate[]>(
    `SELECT id::text, gallery_position, status, upload_purpose, uploaded_by::text,
       cleanup_after, sha256, width, height, byte_size, mime_type
     FROM product_images
     WHERE business_id=$1 AND product_id=$2
       AND (gallery_position IS NOT NULL OR id=ANY($3::uuid[]))
     ORDER BY id FOR UPDATE`,
    parameters,
  );
  const byId = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );
  const now = Date.now();
  const newMembers: string[] = [];
  for (const id of ids) {
    const candidate = byId.get(id);
    if (!candidate) throw new ConflictException('product:image_not_ready');
    if (candidate.gallery_position !== null) continue;
    if (
      candidate.status !== 'ready' ||
      candidate.upload_purpose !== 'gallery' ||
      candidate.uploaded_by !== actorId ||
      candidate.cleanup_after.getTime() <= now ||
      !candidate.sha256 ||
      !candidate.width ||
      !candidate.height ||
      !candidate.byte_size ||
      !candidate.mime_type
    )
      throw new ConflictException('product:image_not_ready');
    newMembers.push(id);
  }

  const oldOrder = candidates
    .filter(({ gallery_position }) => gallery_position !== null)
    .sort((left, right) => left.gallery_position! - right.gallery_position!)
    .map(({ id }) => id);
  const changed =
    ids.length !== oldOrder.length ||
    ids.some((id, index) => id !== oldOrder[index]);
  if (changed) {
    if (product.version >= 2_147_483_647)
      throw new ConflictException('product:version_conflict');
    // Clear positions first so that swaps and promotion satisfy both unique
    // indexes at each SQL statement. Row locks exclude cleanup until commit.
    await manager.query(
      `UPDATE product_images
       SET gallery_position=NULL, is_current=false,
         status=CASE WHEN id=ANY($3::uuid[]) THEN status ELSE 'pending_delete' END,
         retry_after=CASE WHEN id=ANY($3::uuid[]) THEN retry_after ELSE clock_timestamp() END
       WHERE business_id=$1 AND product_id=$2 AND gallery_position IS NOT NULL`,
      parameters,
    );
    if (ids.length)
      await manager.query(
        `UPDATE product_images image
         SET gallery_position=placement.position::smallint, is_current=(placement.position=1),
           product_version=CASE WHEN image.id=ANY($4::uuid[]) THEN $5 ELSE image.product_version END
         FROM unnest($3::uuid[]) WITH ORDINALITY AS placement(id,position)
         WHERE image.business_id=$1 AND image.product_id=$2 AND image.id=placement.id`,
        [...parameters, newMembers, product.version + 1],
      );
  }

  return { changed, coverId: ids[0] ?? null, imageIds: ids };
}
