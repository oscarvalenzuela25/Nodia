import type { EntityManager } from 'typeorm';
import { contactEmailDigest, contactEmailKey, type AttemptPilot } from '../checkout/attempt-pilot.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';
import { readCustomer } from '../orders/order-privacy.js';
import { labMailbox } from './notification-pilot.js';

interface Contact {
  orderId: string;
  host: string;
  connectionId: string;
  generation: number;
  sealed: Buffer | null;
  kind: 'shipping' | 'pickup';
  tag: Buffer | null;
  digest: Buffer | null;
  suppressed: boolean;
}

export async function recipient(tx: EntityManager, pilot: AttemptPilot, scope: InventoryScope, orderId: string) {
  const [row] = await tx.query<Contact[]>(
    `
    SELECT o.id AS "orderId",o.canonical_host AS host,o.contact_email_digest AS digest,o.contact_email_key AS tag,
      a.connection_id AS "connectionId",a.credential_generation AS generation,o.sealed_customer AS sealed,f.kind,
      EXISTS(SELECT FROM ecommerce_notifications n WHERE n.business_id=o.business_id AND n.store_id=o.store_id
        AND n.recipient_key=o.contact_email_digest AND n.status='bounced') AS suppressed
    FROM ecommerce_orders o
    JOIN ecommerce_payment_attempts a ON (a.business_id,a.store_id,a.order_id)=(o.business_id,o.store_id,o.id)
    JOIN ecommerce_fulfillments f ON (f.business_id,f.store_id,f.order_id)=(o.business_id,o.store_id,o.id)
    WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3`,
    [scope.businessId, scope.storeId, orderId],
  );
  if (!row) return;
  let connection;
  try {
    connection = pilot.connection(scope);
  } catch {
    connection = null;
  }
  const email = readCustomer(connection, scope, row)?.contact.email;
  const valid =
    connection &&
    email &&
    labMailbox(email) &&
    row.tag?.equals(contactEmailKey(connection, scope)) &&
    row.digest?.equals(contactEmailDigest(connection, scope, email));
  return { host: row.host, email: valid ? email : undefined, digest: row.digest, suppressed: row.suppressed };
}

export async function eventDetails(tx: EntityManager, orderId: string, sourceEventId: string) {
  const [details] = await tx.query<{ carrier?: string; trackingCode?: string; amount?: string }[]>(
    `
    SELECT f.carrier,f.tracking_code AS "trackingCode",r.amount::text
    FROM ecommerce_order_events e
    JOIN ecommerce_fulfillments f ON f.order_id=e.order_id
    LEFT JOIN ecommerce_refunds r ON r.order_id=e.order_id AND r.id::text=e.details->>'refundId'
    WHERE e.order_id=$1 AND e.id=$2`,
    [orderId, sourceEventId],
  );
  return details;
}
