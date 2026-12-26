import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from '../user/entities/user.entity.js';
import { TranslationService } from '../translation/translation.service.js';
import {
  ActionContext,
  AuthorizationContextResponse,
  ModuleContext,
  ModuleGroupContext,
} from './types/authorization.types.js';
import { Action } from '../action/entities/action.entity.js';
import { Module } from '../module/entities/module.entity.js';
import { ModuleGroup } from '../module-group/entities/module-group.entity.js';
import { RedisService } from '../common/redis/redis.service.js';
import { ecommerceReferenceSettingsRoute } from '../ecommerce/reference/reference-settings.constants.js';
import { compareCatalogOrder } from '../module-order/compare-catalog-order.js';
import { canonicalModuleRoute } from './canonical-module-route.js';

const authorizationContextCacheVersion = 1;
type CachedAuthorizationContext = AuthorizationContextResponse & {
  cacheVersion?: number;
};

function isEcommerceReferenceSettingsLink(link: string | null | undefined): boolean {
  if (!link) return false;
  const pathname = link.split(/[?#]/u, 1)[0].trim().replace(/^\/+|\/+$/gu, '');
  return '/' + pathname.toLowerCase() === ecommerceReferenceSettingsRoute;
}

@Injectable()
export class AuthorizationService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ModuleGroup)
    private readonly moduleGroupRepository: Repository<ModuleGroup>,
    private readonly translationService: TranslationService,
    private readonly redisService: RedisService,
  ) {}

  async getContext(email: string): Promise<AuthorizationContextResponse> {
    const targetEmail = email.toLowerCase().trim();
    const cacheKey = `auth:context:${targetEmail}`;

    const cached =
      await this.redisService.get<CachedAuthorizationContext>(cacheKey);
    if (cached?.cacheVersion === authorizationContextCacheVersion) {
      const isSuperAdmin = cached.roles.includes('super_admin');
      return {
        roles: cached.roles,
        actions: cached.actions,
        modules: cached.modules.map(group => ({
          ...group,
          modules: group.modules
            .filter(module => isSuperAdmin || !isEcommerceReferenceSettingsLink(module.link))
            .map(module => ({ ...module, link: typeof module.link === 'string' ? canonicalModuleRoute(module.link) : module.link })),
        })),
      };
    }

    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.user_roles', 'user_roles')
      .leftJoinAndSelect('user_roles.role', 'role')
      .leftJoinAndSelect('role.role_actions', 'role_actions')
      .leftJoinAndSelect('role_actions.action', 'action')
      .leftJoinAndSelect('user.user_modules', 'user_modules')
      .leftJoinAndSelect('user_modules.module', 'module')
      .leftJoinAndSelect('module.module_group', 'module_group')
      .where('LOWER(user.email) = :email', { email: targetEmail })
      .getOne();

    if (!user || user.is_active === false) {
      throw new NotFoundException(
        `User with email "${targetEmail}" not found or inactive`,
      );
    }

    // 1. Roles: Get keys of active roles
    const activeUserRoles = (user.user_roles ?? []).filter(
      (ur) => ur.is_active !== false && ur.role && ur.role.is_active !== false,
    );
    const roleKeys = Array.from(
      new Set(activeUserRoles.map((ur) => ur.role.key)),
    );

    // 2. Actions: Get unique active actions from active roles
    const activeActionsMap = new Map<string, Action>();
    for (const ur of activeUserRoles) {
      for (const ra of ur.role.role_actions ?? []) {
        if (
          ra.is_active !== false &&
          ra.action &&
          ra.action.is_active !== false
        ) {
          activeActionsMap.set(String(ra.action.id), ra.action);
        }
      }
    }

    const rawActions = Array.from(activeActionsMap.values());
    const translatedActions =
      rawActions.length > 0
        ? await this.translationService.attachTranslations(
            'actions',
            rawActions,
          )
        : [];

    const actions: ActionContext[] = translatedActions.map((act) => ({
      key: act.key,
      translates: act.translates ?? [],
    }));

    // Ordinary users receive assignments; super_admin sees the active catalog.
    const activeUserModules = (user.user_modules ?? []).filter(
      (um) =>
        um.is_active !== false && um.module && um.module.is_active !== false,
    );

    const activeModulesMap = new Map<string, Module>();
    const visibleModules = roleKeys.includes('super_admin')
      ? await this.userRepository.manager.getRepository(Module).find({
          where: { is_active: true },
          relations: { module_group: true },
        })
      : activeUserModules.map((assignment) => assignment.module)
        .filter((module) => !isEcommerceReferenceSettingsLink(module.link));
    for (const module of visibleModules) {
      activeModulesMap.set(String(module.id), module);
    }

    // Resolve module groups (either from relation or by fetching missing module_group_id)
    const activeGroupsMap = new Map<string, ModuleGroup>();
    const missingGroupIds: string[] = [];

    for (const mod of activeModulesMap.values()) {
      if (mod.module_group && mod.module_group.id) {
        if (mod.module_group.is_active !== false) {
          activeGroupsMap.set(String(mod.module_group.id), mod.module_group);
        }
      } else if (mod.module_group_id) {
        missingGroupIds.push(String(mod.module_group_id));
      }
    }

    if (missingGroupIds.length > 0) {
      const fetchedGroups = await this.moduleGroupRepository.find({
        where: { id: In(missingGroupIds) },
      });
      for (const group of fetchedGroups) {
        if (group.is_active !== false) {
          activeGroupsMap.set(String(group.id), group);
        }
      }
    }

    // Filter modules to only those whose group is found and active
    const validModules = Array.from(activeModulesMap.values())
      .filter((mod) => {
        const groupId = String(mod.module_group?.id || mod.module_group_id);
        return activeGroupsMap.has(groupId);
      })
      .sort(compareCatalogOrder);

    const rawGroups = Array.from(activeGroupsMap.values()).sort(
      compareCatalogOrder,
    );

    const translatedGroups =
      rawGroups.length > 0
        ? await this.translationService.attachTranslations(
            'module_groups',
            rawGroups,
          )
        : [];
    const translatedModules =
      validModules.length > 0
        ? await this.translationService.attachTranslations(
            'modules',
            validModules,
          )
        : [];

    // Group modules by module_group_id
    const modulesByGroupId = new Map<string, ModuleContext[]>();
    for (const m of translatedModules) {
      const groupId = String(m.module_group?.id || m.module_group_id);
      if (!modulesByGroupId.has(groupId)) {
        modulesByGroupId.set(groupId, []);
      }
      modulesByGroupId.get(groupId)!.push({
        key: m.key,
        link: canonicalModuleRoute(m.link),
        icon: m.icon ?? null,
        translates: m.translates ?? [],
      });
    }

    const moduleGroupsContext: ModuleGroupContext[] = translatedGroups.map(
      (group) => ({
        module_group_key: group.key,
        icon: group.icon ?? null,
        translates: group.translates ?? [],
        modules: modulesByGroupId.get(String(group.id)) ?? [],
      }),
    );

    const result: AuthorizationContextResponse = {
      roles: roleKeys,
      actions,
      modules: moduleGroupsContext,
    };

    await this.redisService.set(
      cacheKey,
      { ...result, cacheVersion: authorizationContextCacheVersion },
      3600,
    );

    return result;
  }
}
