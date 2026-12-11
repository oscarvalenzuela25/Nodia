import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  confirmMediaDeletion, MediaContentMismatch, orderedMediaSlots, readVerifiedMedia, validMediaAlt,
} from './ecommerce-media-policy.js';

const image1 = '00000000-0000-4000-8000-00000000000A';
const image2 = '00000000-0000-4000-8000-00000000000B';

describe('listing media order', () => {
  it('validates Unicode length and disallows blank or control-only alternate text', () => {
    expect(validMediaAlt('á')).toBe(true);
    expect(validMediaAlt('🚲'.repeat(180))).toBe(true);
    expect(validMediaAlt('🚲'.repeat(181))).toBe(false);
    expect(validMediaAlt(' \t')).toBe(false);
    expect(validMediaAlt('a\nb')).toBe(false);
  });

  it('orders gallery slots and rejects duplicate identities, even with different UUID casing', () => {
    const first = { mediaId: image1, position: 1, altText: 'Portada' };
    const second = { mediaId: image2, position: 2, altText: 'Detalle' };
    expect(orderedMediaSlots([second, first])).toEqual([
      { ...first, mediaId: image1.toLowerCase() }, { ...second, mediaId: image2.toLowerCase() },
    ]);
    expect(() => orderedMediaSlots([first, { ...second, mediaId: image1.toLowerCase() }])).toThrow();
    expect(() => orderedMediaSlots([second])).toThrow();
  });
});

describe('editorial media storage proof', () => {
  const body = Buffer.from('image-buffer');
  const metadata = { byte_size: body.length, sha256: createHash('sha256').update(body).digest('hex') };

  it('distinguishes a verified object, a definitive absence and uncertain observation', async () => {
    const downloadFile = vi.fn<() => Promise<Buffer>>();
    downloadFile.mockResolvedValueOnce(body);
    downloadFile.mockRejectedValueOnce({ name: 'NoSuchKey' });
    const connectionFailure = new Error('Unknown storage result');
    downloadFile.mockRejectedValueOnce(connectionFailure);
    await expect(readVerifiedMedia({ downloadFile }, 'asset', metadata)).resolves.toEqual(body);
    await expect(readVerifiedMedia({ downloadFile }, 'asset', metadata)).resolves.toBeUndefined();
    await expect(readVerifiedMedia({ downloadFile }, 'asset', metadata)).rejects.toBe(connectionFailure);
  });

  it('fails closed when an observed object has changed without changing its size', async () => {
    const corrupted = Buffer.from(body);
    corrupted[0] ^= 1;
    const storage = { downloadFile: vi.fn().mockResolvedValue(corrupted) };
    await expect(readVerifiedMedia(storage, 'asset', metadata)).rejects.toBeInstanceOf(MediaContentMismatch);
  });

  it('confirms a delete only after verifying the object no longer exists', async () => {
    const storage = { deleteFile: vi.fn().mockResolvedValue(undefined), downloadFile: vi.fn() };
    storage.downloadFile.mockResolvedValueOnce(Buffer.from([0]));
    storage.downloadFile.mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 } });
    await expect(confirmMediaDeletion(storage, 'asset')).rejects.toThrow('Media deletion is not observable yet');
    await expect(confirmMediaDeletion(storage, 'asset')).resolves.toBeUndefined();
  });
});
