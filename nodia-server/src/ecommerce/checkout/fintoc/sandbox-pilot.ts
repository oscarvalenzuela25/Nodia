import { readFileSync } from 'node:fs';
import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource } from 'typeorm';
import type { InventoryScope } from '../../inventory/inventory-policy.js';
import { fintocSandboxHost, type FintocBinding } from './session-contract.js';

@Injectable()
export class FintocSandboxPilot {
  readonly config: (FintocBinding & { secret: string; key: Buffer; termsRevisionId: string }) | null = null;

  constructor(source: DataSource) {
    const file = process.env.NODIA_ECOMMERCE_FINTOC_SANDBOX_FILE;
    if (!file) return;
    if (source.options.database !== 'nodia_ecommerce_sandbox')
      throw new Error('ecommerce:fintoc_sandbox_database_required');
    try {
      const { businessId, storeId, connectionId, credentialGeneration, termsRevisionId, secret, sealingKey }:
        Record<string, unknown> = JSON.parse(readFileSync(file, 'utf8'));
      const uuid = (value: unknown): value is string =>
        typeof value === 'string' && value === value.toLowerCase() && isUUID(value, '4');
      if (!uuid(businessId) || !uuid(storeId) || !uuid(connectionId) || !uuid(termsRevisionId)
          || typeof credentialGeneration !== 'number' || !Number.isSafeInteger(credentialGeneration)
          || credentialGeneration < 1 || credentialGeneration > 2147483647
          || typeof secret !== 'string' || !/^sk_test_[a-zA-Z0-9_-]+$/.test(secret)
          || typeof sealingKey !== 'string' || !/^[a-f0-9]{64}$/.test(sealingKey))
        throw new Error();
      this.config = { businessId, storeId, connectionId, credentialGeneration, termsRevisionId,
        secret, key: Buffer.from(sealingKey, 'hex') };
    } catch {
      throw new Error('ecommerce:invalid_fintoc_sandbox_configuration');
    }
  }

  matches(scope: InventoryScope & { host?: string }) {
    return this.config !== null && scope.businessId === this.config.businessId && scope.storeId === this.config.storeId
      && (scope.host === undefined || scope.host === fintocSandboxHost);
  }
}
