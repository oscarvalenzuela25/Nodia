// Real Nest/Multer/Busboy boundary only. Domain persistence and R2 are never invoked.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { ProductImageController } from '../dist/product-image/product-image.controller.js';
import { ManageProductImageUseCase } from '../dist/product-image/use-case/manage-product-image.use-case.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', 'base64');
const businessId = '11111111-1111-4111-8111-111111111111';
const imageId = '22222222-2222-4222-8222-222222222222';
const actor = { userId: '1', sessionId: '33333333-3333-4333-8333-333333333333' };
let app, url;
const uploads = [];
const file = () => new Blob([PNG], { type: 'image/png' });
const form = () => {
  const value = new FormData(); value.append('file', file(), 'tiny.png'); return value;
};
const put = (base, path, body) => fetch(base + path, { method: 'PUT', body, redirect: 'error', signal: AbortSignal.timeout(10000) });

before(async () => {
  const module = await Test.createTestingModule({
    controllers: [ProductImageController],
    providers: [{ provide: ManageProductImageUseCase, useValue: {
      upload: async (actualActor, actualBusiness, actualImage, uploaded) => {
        assert.deepEqual(actualActor, actor);
        assert.equal(actualBusiness, businessId); assert.equal(actualImage, imageId);
        assert(Buffer.isBuffer(uploaded.buffer)); assert.deepEqual(uploaded.buffer, PNG);
        uploads.push({ bytes: uploaded.buffer.length, mime_type: uploaded.mimetype, field: uploaded.fieldname });
        return { received_bytes: uploaded.buffer.length, mime_type: uploaded.mimetype };
      },
    } }],
  }).compile();
  app = module.createNestApplication({ logger: false });
  app.use((request, _response, next) => {
    request.auth = { user: { id: actor.userId }, sessionId: actor.sessionId }; next();
  });
  await app.listen(0, '127.0.0.1'); url = await app.getUrl();
});
after(async () => { await app?.close(); });

it('rejects a file one byte over the production upload limit before domain code', async () => {
  const before = uploads.length;
  const body = new FormData();
  const oversized = new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/png' });
  body.append('file', oversized, 'oversized.png');

  const response = await put(url, `/businesses/${businessId}/product-image-uploads/${imageId}/content`, body);
  assert.equal(response.status, 413);
  await response.body?.cancel();
  assert.equal(uploads.length, before);
});

it('accepts one real PNG FormData file through the production interceptor', async () => {
  const before = uploads.length;
  const response = await put(url, `/businesses/${businessId}/product-image-uploads/${imageId}/content`, form());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received_bytes: PNG.length, mime_type: 'image/png' });
  assert.equal(uploads.length, before + 1); assert.equal(uploads.at(-1).field, 'file');
});

it('still rejects text fields before and after the image before reaching domain code', async () => {
  const before = uploads.length;
  for (const textFirst of [true, false]) {
    const body = new FormData();
    if (textFirst) body.append('metadata', 'synthetic');
    body.append('file', file(), 'tiny.png');
    if (!textFirst) body.append('metadata', 'synthetic');
    const response = await put(url, `/businesses/${businessId}/product-image-uploads/${imageId}/content`, body);
    assert.equal(response.status, 400); await response.body?.cancel();
  }
  assert.equal(uploads.length, before);
});

it('still rejects a second file and an unexpected file field before domain code', async () => {
  const before = uploads.length;
  const double = form(); double.append('file', file(), 'second.png');
  const unexpected = new FormData(); unexpected.append('other_file', file(), 'tiny.png');
  for (const body of [double, unexpected]) {
    const response = await put(url, `/businesses/${businessId}/product-image-uploads/${imageId}/content`, body);
    assert.equal(response.status, 400); await response.body?.cancel();
  }
  assert.equal(uploads.length, before);
});
