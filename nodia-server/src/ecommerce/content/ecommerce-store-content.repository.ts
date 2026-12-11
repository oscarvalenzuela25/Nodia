import type { EcommerceDraftDto } from '../dto/ecommerce-content.dto.js';
import type { EcommerceStorefrontContentRevisionDto } from '../dto/ecommerce-storefront-content.dto.js';
import type { EcommerceTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { ecommerceTemplate } from '../ecommerce-template.js';
import { EcommerceStoreContent } from '../entities/ecommerce-store-content.entity.js';

export async function loadEcommerceDraft({ manager, businessId }: EcommerceTransaction, storeId: string) {
  const draft = await manager.getRepository(EcommerceStoreContent).findOneBy({
    business_id: businessId,
    store_id: storeId,
  });
  if (!draft) throw ecommerceError(409, 'DRAFT_NOT_AVAILABLE', 'draft_not_available');
  return draft;
}

export function projectEcommerceDraft(draft: EcommerceStoreContent): EcommerceDraftDto {
  if (draft.template_key !== ecommerceTemplate.key ||
      draft.template_version !== ecommerceTemplate.version) {
    throw ecommerceError(409, 'UNSUPPORTED_TEMPLATE', 'unsupported_template');
  }
  const { appearance, ...sections } = draft.sections;
  return {
    businessId: draft.business_id,
    storeId: draft.store_id,
    version: draft.version,
    templateKey: draft.template_key,
    templateVersion: draft.template_version,
    sections,
    ...(appearance !== undefined && { appearance }),
    updatedAt: draft.updated_at.toISOString(),
  };
}

type RevisionRow = Omit<EcommerceStorefrontContentRevisionDto, 'publishedAt'> & { publishedAt: Date };

const revisionFields = `history.id, history.revision::text, history.draft_version::text AS "draftVersion",
  history.published_at AS "publishedAt", history.restored_from_id AS "restoredFromId"`;

function responseRevision(revision: RevisionRow): EcommerceStorefrontContentRevisionDto {
  return { ...revision, publishedAt: revision.publishedAt.toISOString() };
}

export async function readContentHistory({ manager, businessId }: EcommerceTransaction, storeId: string) {
  const revisions = await manager.query<(RevisionRow & { isCurrent: boolean })[]>(`
    SELECT ${revisionFields}, (history.revision=publication.revision) AS "isCurrent"
    FROM ecommerce_storefront_content_history history
    LEFT JOIN ecommerce_storefront_publications publication
      ON publication.business_id=history.business_id AND publication.store_id=history.store_id
    WHERE history.business_id=$1 AND history.store_id=$2
    ORDER BY "isCurrent" DESC NULLS LAST, history.revision DESC
    LIMIT 50
  `, [businessId, storeId]);
  let current: EcommerceStorefrontContentRevisionDto | null = null;
  const history = revisions.map(({ isCurrent, ...row }) => {
    const mapped = responseRevision(row);
    if (isCurrent) current = mapped;
    return mapped;
  });
  return { current, history };
}

export async function readContentPublicationRevision({ manager, businessId }: EcommerceTransaction, storeId: string) {
  const [publication] = await manager.query<{ revision: string }[]>(`
    SELECT revision::text FROM ecommerce_storefront_publications WHERE business_id=$1 AND store_id=$2
  `, [businessId, storeId]);
  return publication?.revision ?? '0';
}

export async function readHistoricalContent(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
  id: string,
) {
  const [row] = await manager.query<{ draftVersion: string | null; projection: unknown }[]>(`
    SELECT draft_version::text AS "draftVersion", projection
    FROM ecommerce_storefront_content_history WHERE business_id=$1 AND store_id=$2 AND id=$3
  `, [businessId, storeId, id]);
  return row;
}

export async function activateEcommerceContent(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
  revision: string,
  draftVersion: string | null,
  restoredFromId: string | null,
  projectionJson: string,
) {
  const [created] = await manager.query<RevisionRow[]>(`
    WITH history AS (
      INSERT INTO ecommerce_storefront_content_history (
        business_id, store_id, revision, draft_version, restored_from_id, projection
      ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)
      RETURNING *
    ), published AS (
      INSERT INTO ecommerce_storefront_publications (business_id, store_id, revision, projection, published_at)
      SELECT business_id, store_id, revision, projection, published_at FROM history
      ON CONFLICT (business_id, store_id) DO UPDATE
      SET revision=EXCLUDED.revision, projection=EXCLUDED.projection, published_at=EXCLUDED.published_at
    )
    SELECT ${revisionFields} FROM history
  `, [businessId, storeId, revision, draftVersion, restoredFromId, projectionJson]);
  return responseRevision(created);
}
