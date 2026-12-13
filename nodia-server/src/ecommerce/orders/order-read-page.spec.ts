import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RentalValidationPipe } from '../../rental-common/rental-validation.pipe.js';
import { EcommerceOrderListQueryDto } from '../dto/order-read.dto.js';
import { orderPage } from './order-read-page.js';

const businessId = randomUUID();
const storeId = randomUUID();
const pipe = new RentalValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const query = (filters: object) => pipe.transform({ businessId, ...filters }, { type: 'query', metatype: EcommerceOrderListQueryDto });

describe('administrative order pagination', () => {
  it('limits query size, rejects ambiguous dates, invalid states, nested operators and malformed filters', async () => {
    await expect(query({ limit: '100', from: '2026-11-30T10:00:00-03:00', paymentState: 'paid' }))
      .resolves.toMatchObject({ limit: 100 });
    for (const filter of [
      { limit: '101' }, { limit: '1.0' }, { limit: '1e1' }, { limit: ['1'] }, { limit: null },
      { from: '2026-02-29T20:30:00Z' }, { to: '2026-12-12T18:30:00' }, { orderState: 'paid' },
      { contactEmail: 'partial@' }, { orderNumber: '0' }, { paymentState: ['paid', 'pending'] },
      { q: { contactEmail_cont: 'example' } }, { contactEmail: { like: '%test%' } },
    ]) {
      await expect(query(filter)).rejects.toMatchObject({ response: { code: 'INVALID_INPUT' } });
    }
  });
  it('retains database microseconds across ties without carrying private filters or allowing cursor reuse across stores', () => {
    const id = randomUUID();
    const time = '2026-12-12T15:01:02.012345Z';
    const digest = randomBytes(32);
    const first = { businessId, contactEmail: 'QA@example.test' };
    const page = orderPage(first, businessId, storeId, digest);
    expect(page.limit).toBe(25);
    const cursor = page.encode(time, id);
    expect(Buffer.from(cursor, 'base64url').toString()).not.toContain(first.contactEmail);
    const next = { ...first, cursor };
    expect(orderPage(next, businessId, storeId, digest).after).toEqual({ id, time });
    expect(() => orderPage(next, businessId, randomUUID(), digest)).toThrow();
    expect(() => orderPage(next, businessId, storeId, randomBytes(32))).toThrow();
    expect(() => orderPage({ ...next, paymentState: 'pending' }, businessId, storeId, digest)).toThrow();
    expect(() => orderPage({ ...next, cursor: page.encode('invalid', id) }, businessId, storeId, digest)).toThrow();
  });
  it('rejects reversed time intervals and order numbers outside the SQL bigint range', () => {
    expect(() => orderPage({ businessId, orderNumber: '9223372036854775808' }, businessId, storeId)).toThrow();
    expect(() => orderPage({ businessId, from: '2026-12-12T10:00:00-03:00', to: '2026-12-12T12:59:59Z' },
      businessId, storeId)).toThrow();
  });
});
