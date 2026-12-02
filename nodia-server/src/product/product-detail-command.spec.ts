import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { UpdateProductDetailDto } from './dto/update-product-detail.dto.js';
import { normalizeProductDetailCommand } from './product-detail-command.js';

const request = {
  request_key: 'A1000000-0000-4000-8000-000000000001',
  expected_version: 1,
};
const cover = 'A2000000-0000-4000-8000-000000000001';
const photo = 'A2000000-0000-4000-8000-000000000002';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

async function normalize(payload: Record<string, unknown>) {
  return normalizeProductDetailCommand(
    await pipe.transform(payload, {
      type: 'body',
      metatype: UpdateProductDetailDto,
    }),
  );
}

describe('Product detail command', () => {
  it('keeps field order irrelevant but protects the ordered gallery and exact version', async () => {
    const command = await normalize({
      ...request,
      changes: { name: 'Reviewed', alias: '  Coffee  ' },
      image_ids: [cover, photo],
    });
    expect(command).toMatchObject({
      requestKey: request.request_key.toLowerCase(),
      update: { name: 'Reviewed', alias: 'Coffee' },
      imageIds: [cover.toLowerCase(), photo.toLowerCase()],
    });
    expect(
      (
        await normalize({
          ...request,
          changes: { alias: 'Coffee', name: 'Reviewed' },
          image_ids: [cover.toLowerCase(), photo],
        })
      ).hash,
    ).toBe(command.hash);
    expect(
      (
        await normalize({
          ...request,
          changes: { alias: 'Coffee', name: 'Reviewed' },
          image_ids: [photo, cover],
        })
      ).hash,
    ).not.toBe(command.hash);
    expect(
      (
        await normalize({
          ...request,
          expected_version: 2,
          changes: { alias: 'Coffee', name: 'Reviewed' },
          image_ids: [cover, photo],
        })
      ).hash,
    ).not.toBe(command.hash);
  });

  it('distinguishes omitted images from clearing and keeps an explicit false with its revision', async () => {
    const publication = {
      ...request,
      expected_publication_version: 2,
      changes: { is_publish: false },
    };
    const preserve = await normalize(publication);
    expect(preserve.update.is_publish).toBe(false);
    expect(preserve.imageIds).toBeUndefined();
    const clear = await normalize({ ...publication, image_ids: [] });
    expect(clear.imageIds).toEqual([]);
    expect(clear.hash).not.toBe(preserve.hash);
  });

  it.each([
    { changes: { business_id: 'A3000000-0000-4000-8000-000000000001' } },
    { changes: { expected_version: 5 } },
    { changes: { price_update_rule: null } },
    { changes: { name: '    ' } },
    { changes: { is_active: null } },
    { changes: { is_publish: false } },
    { changes: { is_publish: 'false' }, expected_publication_version: 1 },
    { changes: { alias: 'Reviewed' }, expected_publication_version: 1 },
    { changes: [] },
    { changes: {} },
    { image_ids: null },
    { image_ids: [cover, cover.toLowerCase()] },
    {
      image_ids: Array.from(
        { length: 11 },
        (_, index) =>
          `A2000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      ),
    },
    { expected_version: '1', image_ids: [] },
  ])(
    'rejects malformed, ambiguous or out-of-scope fields %j',
    async (patch) => {
      await expect(normalize({ ...request, ...patch })).rejects.toThrow();
    },
  );
});
