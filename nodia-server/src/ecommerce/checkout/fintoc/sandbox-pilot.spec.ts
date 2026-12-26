import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FintocSandboxPilot } from './sandbox-pilot.js';
import { FintocTestConnections } from './fintoc-sessions.js';

const database = (name: string) => new DataSource({ type: 'postgres', database: name });
const config = {
  businessId: randomUUID(), storeId: randomUUID(), connectionId: randomUUID(), credentialGeneration: 1,
  termsRevisionId: randomUUID(), secret: 'sk_test_fixture', sealingKey: randomBytes(32).toString('hex'),
};

afterEach(() => vi.unstubAllEnvs());

describe('official Fintoc pilot composition', () => {
  it('defaults to closed and admits only the scoped test account from the sandbox database', () => {
    vi.stubEnv('NODIA_ECOMMERCE_FINTOC_SANDBOX_FILE', undefined);
    expect(new FintocSandboxPilot(database('nodia_ecommerce_sandbox')).config).toBeNull();
    const folder = mkdtempSync(join(tmpdir(), 'nodia-fintoc-'));
    const path = join(folder, 'test.json');
    vi.stubEnv('NODIA_ECOMMERCE_FINTOC_SANDBOX_FILE', path);
    try {
      writeFileSync(path, JSON.stringify(config), { mode: 0o600 });
      expect(() => new FintocSandboxPilot(database('nodia')))
        .toThrow('ecommerce:fintoc_sandbox_database_required');
      const source = database('nodia_ecommerce_sandbox');
      const sandbox = new FintocSandboxPilot(source);
      expect(sandbox.matches({ ...config, host: 'market-piloto.example.test' })).toBe(true);
      expect(sandbox.matches({ ...config, host: 'other.example.test' })).toBe(false);
      const connections = new FintocTestConnections(sandbox);
      expect(connections.find(config)).toMatchObject({ mode: 'test', connectionId: config.connectionId });
      for (const change of [{ storeId: randomUUID() }, { businessId: randomUUID() }, { connectionId: randomUUID() },
        { credentialGeneration: 2 }]) expect(connections.find({ ...config, ...change })).toBeNull();
      writeFileSync(path, JSON.stringify({ ...config, secret: 'sk_live_fixture' }));
      expect(() => new FintocSandboxPilot(source)).toThrow('ecommerce:invalid_fintoc_sandbox_configuration');
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
