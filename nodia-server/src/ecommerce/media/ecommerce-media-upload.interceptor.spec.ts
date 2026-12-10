import type { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, Subject } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { EcommerceMediaUploadInterceptor } from './ecommerce-media-upload.interceptor.js';

it('limits admission before multipart parsing and releases the permit after failure', async () => {
  const context = {} as ExecutionContext;
  const interceptor = new EcommerceMediaUploadInterceptor();
  const first = new Subject<unknown>();
  const second = new Subject<unknown>();
  const firstResult = interceptor.intercept(context, { handle: () => first });
  const secondResult = interceptor.intercept(context, { handle: () => second });
  const wouldParse = vi.fn(() => of({ state: 'uploaded' }));

  await expect(interceptor.intercept(context, { handle: wouldParse })).rejects.toMatchObject({ status: 503 });
  expect(wouldParse).not.toHaveBeenCalled();

  const storageError = new Error('Uncertain storage response');
  const failure = expect(firstResult).rejects.toBe(storageError);
  first.error(storageError);
  await failure;

  const result = await interceptor.intercept(context, { handle: wouldParse });
  await expect(lastValueFrom(result)).resolves.toEqual({ state: 'uploaded' });
  second.next({ state: 'uploaded' });
  second.complete();
  await expect(lastValueFrom(await secondResult)).resolves.toEqual({ state: 'uploaded' });
});
