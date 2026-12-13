import { createHash, randomBytes } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';

type Scope = Pick<CatalogScope, 'businessId' | 'storeId'>;
const tokenSeconds = 10 * 60;
export const observationSeconds = 15 * 60;
export const observationCookie = '__Host-nodia-order';

export function accessHash(secret?: string) {
  return secret ? createHash('sha256').update(secret).digest('hex') : null;
}

export function observationHash(cookie?: string) {
  const prefix = observationCookie + '=';
  const values = cookie?.split(';').map(value => value.trim()).filter(value => value.startsWith(prefix));
  if (values?.length !== 1) return null;
  const secret = values[0].slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(secret) ? accessHash(secret) : null;
}

// Internal notification boundary. No storefront endpoint issues grants.
export async function issueOrderAccess(tx: EntityManager, scope: Scope, orderId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await tx.query(`
    INSERT INTO ecommerce_order_access(business_id,store_id,order_id,token_hash,expires_at)
    VALUES ($1,$2,$3,$4,clock_timestamp()+make_interval(secs=>$5))`,
  [scope.businessId, scope.storeId, orderId, accessHash(token), tokenSeconds]);
  return token;
}

export async function redeemOrderAccess(tx: EntityManager, scope: CatalogScope, token: string) {
  const secret = randomBytes(32).toString('hex');
  // Read the DB clock after waiting for any concurrent redemption.
  const [order] = await tx.query<{ orderId: string }[]>(`
    WITH locked AS MATERIALIZED (
      SELECT id FROM ecommerce_order_access
      WHERE business_id=$1 AND store_id=$2 AND token_hash=$3 AND redeemed_at IS NULL FOR UPDATE
    ), admission AS MATERIALIZED (
      SELECT id,clock_timestamp() AS instant FROM locked
    ), redeemed AS (
      UPDATE ecommerce_order_access a SET redeemed_at=b.instant,session_hash=$4,session_host=$5,
        session_expires_at=b.instant+make_interval(secs=>$6)
      FROM admission b WHERE a.id=b.id AND a.expires_at>b.instant AND a.redeemed_at IS NULL
      RETURNING a.order_id AS "orderId"
    ) SELECT * FROM redeemed`,
  [scope.businessId, scope.storeId, accessHash(token), accessHash(secret), scope.host, observationSeconds]);
  if (!order) throw ecommerceError(404, 'ORDER_ACCESS_INVALID', 'order_access_invalid');
  return { orderId: order.orderId, secret };
}
