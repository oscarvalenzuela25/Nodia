import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RentalValidationPipe } from '../../rental-common/rental-validation.pipe.js';
import { EcommerceCreateQuoteDto } from './guest-cart.dto.js';

const pipe = new RentalValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const parse = (delivery: unknown) => pipe.transform({ cartVersion: '1', deliveryOptionId: randomUUID(), delivery },
  { type: 'body', metatype: EcommerceCreateQuoteDto });

describe('quote delivery selection', () => {
  const address = { countryCode: 'CL', regionCode: 'R1', communeCode: 'C1', street: 'Prueba', houseNumber: '45' };
  it('accepts exactly one delivery type with only the fields required by that type', async () => {
    for (const delivery of [{ kind: 'shipping', address }, { kind: 'pickup', pickupPointId: randomUUID() }]) {
      await expect(parse(delivery)).resolves.toMatchObject({ delivery });
    }
  });
  it('rejects invalid nested values without echoing customer data', async () => {
    for (const delivery of [null, undefined, [], [null], 'shipping', {}, { kind: 'shipping' },
      { kind: 'pickup', pickupPointId: randomUUID(), address },
      { kind: 'shipping', address: { ...address, street: '  ' } },
      { kind: 'shipping', address: { ...address, addressExtra: 'A\nB' } }]) {
      await expect(parse(delivery)).rejects.toMatchObject({
        response: { code: 'INVALID_INPUT', message: 'business:ecommerce.invalid_input' },
      });
    }
  });
});
