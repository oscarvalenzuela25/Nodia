import type { EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { accessHash, observationHash } from './attempt-access.js';
import type { AttemptFacts } from './attempt-access-policy.js';
import { hostedLaunchBufferSeconds } from './fintoc/session-contract.js';
import { paymentPolicy } from './attempt-pilot.js';
import { cookieSecret, type Session } from './guest-session.js';

interface AttemptRow extends AttemptFacts {
  connectionId: string;
  credentialGeneration: number;
  fintoc: boolean;
  hosted: boolean;
  mode: string;
  environment: string;
  destination: string | null;
  sealed: Buffer | null;
}

function missing(): never {
  throw ecommerceError(404, 'ATTEMPT_NOT_FOUND', 'attempt_not_found');
}

// Lock in the same order as expiry and confirmation. We only read the
// reservation header, never touch Product or move stock on delivery.
export async function lockLaunch(tx: EntityManager, scope: CatalogScope, attemptId: string, guest: Session) {
  const keys = [scope.businessId, scope.storeId, attemptId];
  const [cart] = await tx.query<{ id: string }[]>(`
    SELECT c.id FROM ecommerce_payment_attempts a JOIN ecommerce_carts c
      ON (c.business_id,c.store_id,c.id)=(a.business_id,a.store_id,a.cart_id)
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.id=$3 AND c.session_id=$4
    FOR UPDATE OF c`, [...keys, guest.id]);
  if (!cart) missing();
  const [order] = await tx.query<{ id: string }[]>(`
    SELECT o.id FROM ecommerce_payment_attempts a JOIN ecommerce_orders o
      ON (o.business_id,o.store_id,o.id,o.cart_id)=(a.business_id,a.store_id,a.order_id,a.cart_id)
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.id=$3 AND o.session_id=$4 AND o.cart_id=$5
      AND o.canonical_host=$6 FOR UPDATE OF o`, [...keys, guest.id, cart.id, scope.host]);
  if (!order) missing();
  const [attempt] = await tx.query<{ reservationId: string }[]>(`
    SELECT reservation_id AS "reservationId" FROM ecommerce_payment_attempts
    WHERE business_id=$1 AND store_id=$2 AND id=$3 AND order_id=$4 AND cart_id=$5 FOR UPDATE`,
  [...keys, order.id, cart.id]);
  if (!attempt) missing();
  const [hold] = await tx.query<{ id: string }[]>(`
    SELECT id FROM ecommerce_inventory_reservations
    WHERE business_id=$1 AND store_id=$2 AND checkout_attempt_id=$3 AND order_id=$4 AND id=$5 FOR SHARE`,
  [...keys, order.id, attempt.reservationId]);
  if (!hold) missing();
}

const launchWindow = `CASE WHEN a.policy->>'presentation'='hosted' AND a.status='ready'
  THEN coalesce(a.next_observation_at>t.instant+make_interval(secs=>${hostedLaunchBufferSeconds}),false)
  ELSE a.launch_deadline>t.instant AND
    a.reservation_expires_at>=t.instant+make_interval(secs=>${paymentPolicy.minimumHoldSeconds}) END`;

// Both observations bind the same order (o), DB clock (t), host and two scoped credentials.
export const originalGuest = `
    LEFT JOIN ecommerce_guest_sessions g ON (g.business_id,g.store_id,g.id)=(o.business_id,o.store_id,o.session_id)
      AND o.canonical_host=$4 AND g.host=$4 AND g.secret_hash=$5
      AND g.expires_at>t.instant AND o.guest_expires_at>t.instant`;

export const authorizedOrder = `(g.id IS NOT NULL OR EXISTS (
      SELECT 1 FROM ecommerce_order_access grant_row
      WHERE (grant_row.business_id,grant_row.store_id,grant_row.order_id)=(o.business_id,o.store_id,o.id)
        AND grant_row.session_host=$4 AND grant_row.session_hash=$6
        AND grant_row.redeemed_at IS NOT NULL AND grant_row.session_expires_at>t.instant
    ))`;

export function observationParams(scope: CatalogScope, id: string, cookie?: string) {
  return [scope.businessId, scope.storeId, id, scope.host, accessHash(cookieSecret(cookie)), observationHash(cookie)];
}

export async function readAttempt(tx: EntityManager, scope: CatalogScope, attemptId: string, cookie?: string) {
  const [row] = await tx.query<AttemptRow[]>(`
    WITH t AS MATERIALIZED (SELECT clock_timestamp() AS instant)
    SELECT a.id AS "attemptId",a.order_id AS "orderId",a.status,o.status AS "orderStatus",
      coalesce(a.policy->>'provider'='fintoc',false) AS fintoc,
      coalesce(a.policy->>'presentation'='hosted',false) AS hosted,
      CASE WHEN r.state='expired' AND a.status='confirmed' AND EXISTS (
        SELECT FROM ecommerce_inventory_reservations late WHERE late.business_id=a.business_id
          AND late.store_id=a.store_id AND late.checkout_attempt_id=a.id AND late.order_id=o.id
          AND late.purpose='late_payment' AND late.state='converted'
      ) THEN 'converted' ELSE r.state END AS reservation,r.expires_at AS "reservationExpiresAt",
      g.id IS NOT NULL AS original,a.launch_issued_at IS NOT NULL AS issued,
      a.connection_id AS "connectionId",a.credential_generation AS "credentialGeneration",
      a.mode,a.environment,a.destination,a.sealed_token AS sealed,
      c.status='checkout_locked' AND c.active_attempt_id=a.id AS "activeAttempt",
      ${launchWindow} AND r.expires_at=a.reservation_expires_at AS "launchWindow",
      a.conflict OR EXISTS (
        SELECT 1 FROM ecommerce_payment_attempts other
        WHERE other.business_id=a.business_id AND other.store_id=a.store_id
          AND other.cart_id=a.cart_id AND other.id<>a.id
          AND (other.conflict OR other.status IN ('uncertain','attention_required','confirmed'))
      ) AS conflict,
      CASE WHEN a.observation_remaining>0 AND a.observe_until>t.instant AND a.next_observation_at<a.observe_until
        THEN greatest(1,ceil(extract(epoch FROM a.next_observation_at-t.instant))::int)
      END AS "nextCheck"
    FROM ecommerce_payment_attempts a CROSS JOIN t
    JOIN ecommerce_orders o ON (o.business_id,o.store_id,o.id,o.cart_id)=(a.business_id,a.store_id,a.order_id,a.cart_id)
    JOIN ecommerce_carts c ON (c.business_id,c.store_id,c.id,c.session_id)=(a.business_id,a.store_id,a.cart_id,o.session_id)
    JOIN ecommerce_inventory_reservations r ON (r.business_id,r.store_id,r.id,r.order_id,r.checkout_attempt_id)
      =(a.business_id,a.store_id,a.reservation_id,a.order_id,a.id)
    ${originalGuest}
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.id=$3 AND ${authorizedOrder}`, observationParams(scope, attemptId, cookie));
  if (!row) missing();
  return row;
}

export async function markLaunched(tx: EntityManager, scope: CatalogScope, attemptId: string, hosted: boolean) {
  // Repeat the time-dependent predicates at the actual transition.
  const [admitted] = await tx.query<{ id: string }[]>(`
    WITH t AS MATERIALIZED (SELECT clock_timestamp() AS instant), issued AS (
      UPDATE ecommerce_payment_attempts a
      SET status='launched',launch_issued_at=t.instant,version=a.version+1,
        next_observation_at=CASE WHEN $4 THEN t.instant+interval '3 seconds' ELSE a.next_observation_at END
      FROM t,ecommerce_orders o,ecommerce_guest_sessions g
      WHERE a.business_id=$1 AND a.store_id=$2 AND a.id=$3
        AND (o.business_id,o.store_id,o.id)=(a.business_id,a.store_id,a.order_id)
        AND (g.business_id,g.store_id,g.id)=(o.business_id,o.store_id,o.session_id)
        AND o.status='pending_payment' AND g.expires_at>t.instant AND o.guest_expires_at>t.instant
        AND a.status='ready' AND a.launch_issued_at IS NULL AND NOT a.conflict AND ${launchWindow}
      RETURNING a.id
    ) SELECT id FROM issued`, [scope.businessId, scope.storeId, attemptId, hosted]);
  if (!admitted) throw ecommerceError(409, 'LAUNCH_UNAVAILABLE', 'launch_unavailable');
  if (hosted) {
    const scheduled = await tx.query<{ attempt_id: string }[]>(`
      WITH scheduled AS (
        UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()+interval '3 seconds'
        WHERE business_id=$1 AND store_id=$2 AND attempt_id=$3 AND review IS NULL AND generation=0
        RETURNING attempt_id
      ) SELECT * FROM scheduled`, [scope.businessId, scope.storeId, attemptId]);
    if (!scheduled.length) throw ecommerceError(409, 'LAUNCH_UNAVAILABLE', 'launch_unavailable');
  }
}
