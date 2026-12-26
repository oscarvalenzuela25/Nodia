import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type { User } from '../user/entities/user.entity.js';
import type { ModuleGroup } from '../module-group/entities/module-group.entity.js';
import type { TranslationService } from '../translation/translation.service.js';
import type { RedisService } from '../common/redis/redis.service.js';
import { AuthorizationService } from './authorization.service.js';
import type { AuthorizationContextResponse } from './types/authorization.types.js';

const fixture = (
  superAdmin: boolean,
  oldContext: AuthorizationContextResponse | null = null,
) => {
  const activeGroup = { id: '1', key: 'settings', is_active: true };
  const catalog = [
    {
      id: '1',
      key: 'users',
      link: '/users',
      is_active: true,
      translates: [{ key: 'description', es: 'Gestiona usuarios', en: 'Manage users' }],
      module_group: activeGroup,
    },
    {
      id: '2',
      key: 'roles',
      link: '/roles',
      is_active: true,
      module_group: activeGroup,
    },
    {
      id: '3',
      key: 'hidden',
      link: '/hidden',
      is_active: true,
      module_group: { id: '2', key: 'inactive', is_active: false },
    },
    {
      id: '4',
      key: 'ecommerce_settings',
      link: '/ecommerce-settings',
      is_active: true,
      module_group: activeGroup,
    },
  ];
  const user = {
    id: '12',
    is_active: true,
    user_roles: superAdmin
      ? [
          {
            is_active: true,
            role: { key: 'super_admin', is_active: true, role_actions: [] },
          },
        ]
      : [],
    user_modules: [{ is_active: true, module: catalog[0] }],
  };
  const qb = {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getOne: vi.fn(async () => user),
  };
  const find = vi.fn(async () => catalog);
  const repository = {
    createQueryBuilder: vi.fn(() => qb),
    manager: { getRepository: vi.fn(() => ({ find })) },
  };
  let cachedContext = oldContext;
  const redis = {
    get: vi.fn(async () => cachedContext),
    set: vi.fn(async (_key: string, context: AuthorizationContextResponse) => {
      cachedContext = context;
    }),
  };
  const service = new AuthorizationService(
    repository as unknown as Repository<User>,
    { find: vi.fn(async () => []) } as unknown as Repository<ModuleGroup>,
    {
      attachTranslations: vi.fn(
        async (_table: string, values: unknown[]) => values,
      ),
    } as unknown as TranslationService,
    redis as unknown as RedisService,
  );
  return { service, find, user, catalog, redis, getOne: qb.getOne };
};

describe('AuthorizationService effective navigation', () => {
  it('refreshes unversioned cache entries to include module descriptions and caches only the refreshed context', async () => {
    const email = 'synthetic@example.invalid';
    const cacheKey = 'auth:context:' + email;
    const f = fixture(false, {
      roles: [],
      actions: [],
      modules: [{
        module_group_key: 'settings',
        icon: null,
        translates: [],
        modules: [{ key: 'users', link: '/users', icon: null, translates: [] }],
      }],
    });

    const context = await f.service.getContext(email);

    expect(f.getOne).toHaveBeenCalledOnce();
    expect(context.modules[0].modules[0].translates).toEqual([
      { key: 'description', es: 'Gestiona usuarios', en: 'Manage users' },
    ]);
    expect(context).not.toHaveProperty('cacheVersion');
    expect(f.redis.set).toHaveBeenCalledWith(cacheKey, { ...context, cacheVersion: 1 }, 3600);

    await expect(f.service.getContext(email)).resolves.toEqual(context);
    expect(f.getOne).toHaveBeenCalledOnce();
    expect(f.redis.set).toHaveBeenCalledOnce();
  });

  it('offers all active catalog modules to super_admin without creating assignments or showing inactive groups', async () => {
    const f = fixture(true);
    const result = await f.service.getContext('synthetic@example.invalid');
    expect(
      result.modules.flatMap((group) =>
        group.modules.map((module) => module.link),
      ),
    ).toEqual(['/users', '/roles', '/ecommerce-settings']);
    expect(f.user.user_modules).toHaveLength(1);
    expect(f.find).toHaveBeenCalledOnce();
  });

  it('keeps ordinary navigation limited to assigned modules without fetching the whole catalog', async () => {
    const f = fixture(false);
    const result = await f.service.getContext('synthetic@example.invalid');
    expect(
      result.modules.flatMap((group) =>
        group.modules.map((module) => module.link),
      ),
    ).toEqual(['/users']);
    expect(f.find).not.toHaveBeenCalled();
  });

  it('keeps Ecommerce Settings out of ordinary navigation even if assigned', async () => {
    const f = fixture(false);
    f.user.user_modules.push({ is_active: true, module: f.catalog[3] });
    const result = await f.service.getContext('synthetic@example.invalid');
    expect(result.modules.flatMap(group => group.modules.map(module => module.link)))
      .toEqual(['/users']);
    expect(f.user.user_modules).toHaveLength(2);
  });

  it('does not give the super_admin bypass through an inactive role assignment', async () => {
    const f = fixture(true);
    f.user.user_roles[0].is_active = false;
    const result = await f.service.getContext('synthetic@example.invalid');
    expect(result.roles).toEqual([]);
    expect(
      result.modules.flatMap((group) =>
        group.modules.map((module) => module.link),
      ),
    ).toEqual(['/users']);
    expect(f.find).not.toHaveBeenCalled();
  });
});
