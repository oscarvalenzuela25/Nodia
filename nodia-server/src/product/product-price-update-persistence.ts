import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { Product } from './entities/product.entity.js';
import type { ProductPriceUpdateRule } from './product-price-update-rule.js';

/** Serialize graph edits by business, before acquiring catalog row locks. */
export async function lockProductPriceGraph(
  manager: EntityManager,
  businessIds: readonly string[],
): Promise<void> {
  if (!businessIds.length) return;
  await manager.query(`
    SELECT pg_advisory_xact_lock(hashtextextended('product-price-update:' || id::text, 0))
    FROM (SELECT DISTINCT id FROM unnest($1::uuid[]) AS ids(id) ORDER BY id) AS businesses
  `, [businessIds]);
}

export function assertPriceUpdateTarget(
  source: Pick<Product, 'id' | 'business_id'>,
  target: Product | undefined,
): asserts target is Product {
  if (!target || target.business_id.toLowerCase() !== source.business_id.toLowerCase() ||
      target.is_active !== true || target.id === source.id)
    throw new BadRequestException('product:price_update_target_invalid');
}

export async function assertAcyclicProductPriceRules(
  manager: EntityManager,
  changes: readonly { source_id: string; target_id: string | null }[],
): Promise<void> {
  if (!changes.some((item) => item.target_id !== null)) return;
  const [row]: { cycle: boolean }[] = await manager.query(`
    WITH RECURSIVE proposed AS (
      SELECT source_id, target_id
      FROM jsonb_to_recordset($1::jsonb) AS change(source_id bigint, target_id bigint)
    ), links(origin, destination) AS (
      SELECT source_id, target_id FROM proposed WHERE target_id IS NOT NULL
      UNION
      SELECT link.origin,
        CASE WHEN change.source_id IS NULL THEN p.price_update_target_product_id
          ELSE change.target_id END
      FROM links link
      JOIN products p ON p.id=link.destination
      LEFT JOIN proposed change ON change.source_id=p.id
    )
    SELECT EXISTS(SELECT 1 FROM links WHERE origin=destination) AS cycle
  `, [JSON.stringify(changes)]);
  if (row?.cycle !== false)
    throw new ConflictException('product:price_update_cycle');
}

export function priceRuleTargetIds(
  rules: readonly (ProductPriceUpdateRule | null | undefined)[],
): string[] {
  return rules.flatMap((rule) => rule ? [rule.target_product_id] : []);
}
