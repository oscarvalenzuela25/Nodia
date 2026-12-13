import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EcommercePublishCheckoutConfigDto, EcommerceSaveDeliveryConfigDto, EcommerceSaveTaxConfigDto } from './checkout-config.dto.js';

const constraints = { whitelist: true, forbidNonWhitelisted: true };
const body = { businessId: randomUUID(), expectedVersion: '0' };

describe('checkout configuration commands', () => {
  it('uses a canonical version including an initial zero and never coerces it', () => {
    for (const expectedVersion of ['0', '1', '9007199254740993']) {
      expect(validateSync(plainToInstance(EcommercePublishCheckoutConfigDto, { ...body, expectedVersion }), constraints))
        .toHaveLength(0);
    }
    for (const expectedVersion of ['-1', '00', '1.0', '0001', '1e3', 0, null, undefined]) {
      expect(validateSync(plainToInstance(EcommercePublishCheckoutConfigDto, { ...body, expectedVersion }), constraints))
        .not.toHaveLength(0);
    }
  });

  it('only publishes the persisted draft, without accepting an inline replacement or actor override', () => {
    for (const extra of [{ config: {} }, { publishedRevisionId: randomUUID() }, { actorId: '1' }]) {
      expect(validateSync(plainToInstance(EcommercePublishCheckoutConfigDto, { ...body, ...extra }), constraints))
        .not.toHaveLength(0);
    }
    for (const type of [EcommerceSaveDeliveryConfigDto, EcommerceSaveTaxConfigDto]) {
      for (const config of [[], undefined, 'config', null]) {
        expect(validateSync(plainToInstance(type, { ...body, config }), constraints)).not.toHaveLength(0);
      }
    }
  });
});
