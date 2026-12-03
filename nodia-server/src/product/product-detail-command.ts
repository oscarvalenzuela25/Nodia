import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { createHash } from 'node:crypto';
import type {
  ProductDetailChangesDto,
  UpdateProductDetailDto,
} from './dto/update-product-detail.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';

export function productDetailRequestKey(value: string): string {
  if (!isUUID(value, '4'))
    throw new BadRequestException('product:detail_request_invalid');
  return value.toLowerCase();
}

export function normalizeProductDetailCommand(dto: UpdateProductDetailDto): {
  requestKey: string;
  update: UpdateProductDto;
  imageIds?: string[];
  hash: string;
} {
  const changes: ProductDetailChangesDto = Object.fromEntries(
    Object.entries(dto.changes ?? {})
      .filter(([, value]) => value !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)),
  );
  if (
    Object.hasOwn(changes, 'is_publish') !==
    (dto.expected_publication_version !== undefined)
  )
    throw new BadRequestException('product:invalid_publication');
  const imageIds = dto.image_ids?.map((id) => id.toLowerCase());
  if (imageIds && new Set(imageIds).size !== imageIds.length)
    throw new BadRequestException('product:image_request_invalid');
  if (!Object.keys(changes).length && imageIds === undefined)
    throw new BadRequestException('product:detail_request_invalid');

  const update: UpdateProductDto = {
    expected_version: dto.expected_version,
    expected_publication_version: dto.expected_publication_version,
    ...changes,
  };
  const hash = createHash('sha256')
    .update(JSON.stringify({ contract: 1, update, image_ids: imageIds }))
    .digest('hex');
  return {
    requestKey: productDetailRequestKey(dto.request_key),
    update,
    imageIds,
    hash,
  };
}
