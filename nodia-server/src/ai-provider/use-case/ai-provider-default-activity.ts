import type { EntityManager } from 'typeorm';
import { SUPPORTED_AI_PROVIDERS } from '../constants/supported-providers.constant.js';
import type { AiProvider } from '../entities/ai-provider.entity.js';
import type { AiProviderCatalog } from '../entities/ai-provider-catalog.entity.js';
import { canBeDefaultAiProvider } from './ai-provider-configuration.rules.js';

type DefaultCandidate = { id: string; is_default: boolean };
type ProviderActivity = Pick<AiProvider, 'id' | 'is_active' | 'is_default'>;

/** Resolve the default side effects against the locked connection configuration. */
export async function resolveAiProviderDefaultActivity(
  manager: EntityManager,
  existing: ProviderActivity,
  changes: Partial<ProviderActivity>,
  catalog: Pick<AiProviderCatalog, 'key' | 'is_active'> | null,
): Promise<{ isDefault?: boolean; replacementId?: string }> {
  const releasesDefault = changes.is_active === false && existing.is_default;
  const activatesWithoutPreference =
    changes.is_active === true &&
    !existing.is_active &&
    changes.is_default === undefined &&
    canBeDefaultAiProvider(catalog);
  if (!releasesDefault && !activatesWithoutPreference) return {};

  const [candidate]: DefaultCandidate[] = await manager.query(
    `SELECT provider.id::text AS id, provider.is_default
     FROM ai_providers provider
     JOIN ai_provider_catalog catalog ON catalog.id = provider.catalog_id
     WHERE provider.id <> $1 AND provider.is_active AND catalog.is_active
       AND LOWER(TRIM(catalog.key)) = ANY($2::text[])
     ORDER BY provider.is_default DESC, provider.id ASC
     LIMIT 1`,
    [existing.id, SUPPORTED_AI_PROVIDERS.map(({ key }) => key)],
  );
  if (activatesWithoutPreference) return { isDefault: !candidate?.is_default };
  return candidate && !candidate.is_default ? { replacementId: candidate.id } : {};
}
