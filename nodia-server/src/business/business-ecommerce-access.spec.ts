import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertEcommerceMarketAccess, type EcommerceReference } from '../ecommerce/ecommerce-reference.js';
import { BusinessService } from './business.service.js';
import { Business } from './entities/business.entity.js';

const businessId = '9601aa95-dd70-4af3-a5cf-50dd553a4ae9';
const reference: EcommerceReference = { ownerId: '1', businessOwnerId: '1', activeStoreId: null, version: '1' };

function businessDetail(actorId: string | undefined, superAdmin: boolean, record: EcommerceReference | null) {
  const business = Object.assign(new Business(), { id: businessId, owner_id: record?.businessOwnerId ?? actorId ?? '1' });
  const query = vi.fn().mockResolvedValueOnce([{ available: true }]).mockResolvedValueOnce(record ? [record] : []);
  const providers = {
    leftJoin() { return this; },
    select() { return this; },
    addSelect() { return this; },
    where() { return this; },
    andWhere() { return this; },
    groupBy() { return this; },
    addGroupBy() { return this; },
    orderBy() { return this; },
    addOrderBy() { return this; },
    async getRawMany() { return []; },
  };
  const roles = {
    innerJoin() { return this; },
    where() { return this; },
    andWhere() { return this; },
    async getCount() { return superAdmin ? 1 : 0; },
  };
  type Dependencies = ConstructorParameters<typeof BusinessService>;
  const service = new BusinessService(
    { findOne: async () => business, manager: { query } } as unknown as Dependencies[0],
    { findOne: async () => null, find: async () => [] } as unknown as Dependencies[1],
    {} as Dependencies[2],
    { count: async () => 0 } as unknown as Dependencies[3],
    { createQueryBuilder: () => providers } as unknown as Dependencies[4],
    { createQueryBuilder: () => roles } as unknown as Dependencies[5],
    { attachTranslationsToOne: async (_source: string, row: Business) => row } as unknown as Dependencies[6],
  );
  return { query, read: (includeSummary = true) => service.findOne(businessId, actorId, includeSummary) };
}

describe('Ecommerce access in a business summary', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([undefined, 'false'])('keeps ordinary account access when the mode is %j', async (mode) => {
    vi.stubEnv('ECOMMERCE_REFERENCE_MARKET_ONLY', mode);
    const { query, read } = businessDetail('2', false, null);
    expect(await read()).not.toHaveProperty('ecommerce_access');
    expect(query).not.toHaveBeenCalled();
    expect(() => assertEcommerceMarketAccess(null, '2', false)).not.toThrow();
    expect(() => assertEcommerceMarketAccess(reference, '2', true)).toThrow('business:resource_not_found');
  });

  it.each([
    { actorId: '1', superAdmin: true, record: reference, allowed: true },
    { actorId: '1', superAdmin: false, record: reference, allowed: false },
    { actorId: '2', superAdmin: true, record: reference, allowed: false },
    { actorId: '1', superAdmin: true, record: { ...reference, businessOwnerId: '2' }, allowed: false },
    { actorId: '1', superAdmin: true, record: null, allowed: false },
    { actorId: '2', superAdmin: false, record: null, allowed: false },
  ])('selects the same Market access in the summary and the API for %j', async ({ actorId, superAdmin, record, allowed }) => {
    vi.stubEnv('ECOMMERCE_REFERENCE_MARKET_ONLY', 'true');
    const { read } = businessDetail(actorId, superAdmin, record);
    const summary = await read();
    const openMarket = () => assertEcommerceMarketAccess(record, actorId, superAdmin);
    if (allowed) {
      expect(summary).not.toHaveProperty('ecommerce_access');
      expect(openMarket).not.toThrow();
    } else {
      expect(summary).toHaveProperty('ecommerce_access', 'demo');
      expect(openMarket).toThrow(expect.objectContaining({ message: 'business:resource_not_found', status: 404 }));
    }
  });

  it('only resolves Ecommerce for actor-specific summaries', async () => {
    vi.stubEnv('ECOMMERCE_REFERENCE_MARKET_ONLY', 'true');
    const scoped = businessDetail('1', true, reference);
    const noActor = businessDetail(undefined, false, reference);
    expect(await scoped.read(false)).not.toHaveProperty('ecommerce_access');
    expect(scoped.query).not.toHaveBeenCalled();
    expect(await noActor.read()).not.toHaveProperty('ecommerce_access');
    expect(noActor.query).not.toHaveBeenCalled();
  });
});
