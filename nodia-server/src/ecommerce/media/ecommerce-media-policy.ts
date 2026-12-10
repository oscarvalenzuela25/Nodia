import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { StorageService } from '../../common/storage/storage.service.js';
import {
  PRODUCT_IMAGE_LIMITS, normalizeProductImage,
} from '../../product-image/product-image-content.js';
import { ecommerceError } from '../ecommerce-errors.js';

export const mediaRendition = 'web';
export const maxListingMedia = 10;
export const maxPendingStoreMedia = 30;
export const mediaInputTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const mediaStates = ['pending', 'uploaded', 'ready', 'rejected', 'retired'] as const;
export type EcommerceMediaState = typeof mediaStates[number];
export type MediaInputType = typeof mediaInputTypes[number];
export type MediaImageMetadata = Pick<Awaited<ReturnType<typeof normalizeProductImage>>,
  'sha256' | 'mime_type' | 'byte_size' | 'width' | 'height'>;

export interface MediaSlot {
  mediaId: string;
  position: number;
  altText: string;
}

export class MediaContentMismatch extends Error {}

export function validMediaAlt(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 &&
    Array.from(value).length <= 180 && !/[\p{Cc}\p{Cs}]/u.test(value);
}

export function orderedMediaSlots(items: MediaSlot[]): MediaSlot[] {
  const ordered = [...items].sort((left, right) => left.position - right.position)
    .map(item => ({ ...item, mediaId: item.mediaId.toLowerCase() }));
  if (ordered.length > maxListingMedia ||
      new Set(ordered.map(item => item.mediaId)).size !== ordered.length ||
      ordered.some((item, index) => item.position !== index + 1 || !validMediaAlt(item.altText))) {
    throw ecommerceError(400, 'MEDIA_INVALID', 'media_invalid');
  }
  return ordered;
}

export async function normalizeListingMedia(file: Express.Multer.File | undefined) {
  if ((file?.buffer?.length ?? 0) > PRODUCT_IMAGE_LIMITS.sourceBytes) {
    throw ecommerceError(413, 'MEDIA_INVALID', 'media_invalid');
  }
  if (!file) throw ecommerceError(400, 'MEDIA_INVALID', 'media_invalid');
  try {
    return await normalizeProductImage(file);
  } catch (error) {
    if (error instanceof ServiceUnavailableException)
      throw ecommerceError(503, 'MEDIA_BUSY', 'media_busy');
    if (error instanceof BadRequestException)
      throw ecommerceError(400, 'MEDIA_INVALID', 'media_invalid');
    throw error;
  }
}

function missingObject(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if ('name' in error && (error.name === 'NoSuchKey' || error.name === 'NotFound')) return true;
  const metadata = '$metadata' in error ? error.$metadata : undefined;
  return typeof metadata === 'object' && metadata !== null &&
    'httpStatusCode' in metadata && metadata.httpStatusCode === 404;
}

/** Only a definitive object absence returns undefined. Failed observation must not trigger a PUT. */
export async function readVerifiedMedia(
  storage: Pick<StorageService, 'downloadFile'>,
  key: string,
  metadata: Pick<MediaImageMetadata, 'byte_size' | 'sha256'>,
): Promise<Buffer | undefined> {
  let bytes: Buffer;
  try {
    bytes = await storage.downloadFile(key, PRODUCT_IMAGE_LIMITS.outputBytes, AbortSignal.timeout(15_000));
  } catch (error) {
    if (missingObject(error)) return undefined;
    if (error instanceof BadRequestException) throw new MediaContentMismatch();
    throw error;
  }
  if (bytes.length !== metadata.byte_size || createHash('sha256').update(bytes).digest('hex') !== metadata.sha256) {
    throw new MediaContentMismatch();
  }
  return bytes;
}

export async function confirmMediaDeletion(
  storage: Pick<StorageService, 'deleteFile' | 'downloadFile'>,
  key: string,
): Promise<void> {
  await storage.deleteFile(key);
  try {
    await storage.downloadFile(key, 1, AbortSignal.timeout(10_000));
  } catch (error) {
    if (missingObject(error)) return;
    throw error;
  }
  throw new Error('Media deletion is not observable yet');
}
