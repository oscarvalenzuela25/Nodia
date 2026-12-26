import { randomBytes, randomUUID } from 'node:crypto';
import type { AttemptReceiptDto } from '../dto/create-attempt.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { reserve } from '../inventory/inventory.js';
import { storedEmailDigest } from '../orders/order-privacy.js';
import { contactEmailKey, paymentPolicy, sealCustomer, type AttemptConnection } from './attempt-pilot.js';
import { fintocHostedOrigin } from './fintoc/session-contract.js';
import type { Cart } from './cart-catalog.js';
import type { Context } from './cart-repository.js';
import type { reviewOrder } from './order-review.js';

type Reviewed = Extract<Awaited<ReturnType<typeof reviewOrder>>, { changed: false }>;

export async function saveOrder({ tx, scope, guest }: Context, cart: Cart, review: Reviewed,
  connection: AttemptConnection, command: { key: string; digest: string }): Promise<AttemptReceiptDto> {
  const { summary, lines, locationId } = review;
  const keys = [scope.businessId, scope.storeId];
  const orderId = randomUUID();
  const attemptId = randomUUID();
  const reservationId = randomUUID();
  const [{ number }] = await tx.query<{ number: string }[]>(`
    INSERT INTO ecommerce_order_sequences AS seq(business_id,store_id,last_number) VALUES($1,$2,1)
    ON CONFLICT(store_id) DO UPDATE SET last_number=seq.last_number+1 RETURNING last_number AS number`, keys);
  const [{ now }] = await tx.query<{ now: Date }[]>('SELECT clock_timestamp() AS now');
  if (now >= cart.expiresAt || now >= guest.expiresAt) throw ecommerceError(409, 'CART_EXPIRED', 'cart_expired');
  const after = (seconds: number) => new Date(now.getTime() + seconds * 1000).toISOString();
  const reservationExpiresAt = after(paymentPolicy.holdSeconds);
  const policy = connection.provider === 'fintoc' ? { ...paymentPolicy, provider: connection.provider,
    ...(connection.destination === fintocHostedOrigin && { presentation: 'hosted' }) } : paymentPolicy;
  const snapshot = { ...review.snapshot, seller: { displayName: summary.sellerName, businessId: scope.businessId,
    storeId: scope.storeId, host: scope.host }, paymentPolicy: policy };
  await tx.query(`
    INSERT INTO ecommerce_orders(business_id,store_id,id,order_number,cart_id,session_id,quote_id,cart_version,
      status,canonical_host,guest_expires_at,location_id,total_minor,currency,snapshot,sealed_customer,accepted_at,quote_fingerprint,contact_email_digest,contact_email_key)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'pending_payment',$9,$10,$11,$12,'CLP',$13,$14,$15,$16,$17,$18)`,
  [...keys, orderId, number, cart.cartId, guest.id, summary.quoteId, cart.version, scope.host,
    after(paymentPolicy.guestSeconds), locationId, summary.totals.totalMinor, JSON.stringify(snapshot),
    sealCustomer(connection, scope, orderId, review.customer), now, summary.fingerprint,
    storedEmailDigest(connection, scope, review.customer), contactEmailKey(connection, scope)]);
  const [accepted] = await tx.query<{ id: string }[]>(`
    WITH consumed AS (
      UPDATE ecommerce_checkout_quotes SET status='accepted',accepted_order_id=$4
      WHERE business_id=$1 AND store_id=$2 AND id=$3 AND status='open' AND expires_at>clock_timestamp()
      RETURNING id
    ) SELECT id FROM consumed`, [...keys, summary.quoteId, orderId]);
  if (!accepted) throw ecommerceError(409, 'QUOTE_EXPIRED', 'quote_expired');

  const prices = new Map(summary.lines.map(line => [line.variantId, line]));
  const items = lines.map(line => ({
    variantId: line.variantId, productId: line.productId, quantityMillis: String(line.quantity * 1000),
    snapshot: { ...line, price: prices.get(line.variantId) },
  }));
  const inserted = await tx.query<{ id: string }[]>(`
    INSERT INTO ecommerce_order_lines(business_id,store_id,order_id,listing_id,variant_id,product_id,quantity_millis,snapshot)
    SELECT $1,$2,$3,c.listing_id,c.variant_id,c.product_id,l."quantityMillis",l.snapshot
    FROM jsonb_to_recordset($5) AS l("variantId" uuid,"productId" bigint,"quantityMillis" bigint,snapshot jsonb)
    JOIN ecommerce_cart_lines c ON c.variant_id=l."variantId" AND c.product_id=l."productId"
    WHERE c.business_id=$1 AND c.store_id=$2 AND c.cart_id=$4 AND c.quantity*1000=l."quantityMillis" RETURNING id`,
  [...keys, orderId, cart.cartId, JSON.stringify(items)]);
  if (inserted.length !== lines.length) throw ecommerceError(409, 'QUOTE_CHANGED', 'quote_changed');

  await tx.query(`
    INSERT INTO ecommerce_payment_attempts(business_id,store_id,id,order_id,cart_id,session_id,connection_id,
      credential_generation,mode,environment,status,external_reference,session_reference,reservation_id,
      reservation_expires_at,launch_deadline,observe_until,policy,created_at,observation_remaining)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'synthetic','lab','queued',$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
  [...keys, attemptId, orderId, cart.cartId, guest.id, connection.connectionId, connection.credentialGeneration,
    randomBytes(13).toString('hex'), randomUUID(), reservationId, reservationExpiresAt, after(paymentPolicy.launchSeconds),
    after(paymentPolicy.observationSeconds), JSON.stringify(policy), now, paymentPolicy.observations]);
  await reserve(tx, scope, {
    reservationId, orderId, checkoutAttemptId: attemptId, expiresAt: reservationExpiresAt,
    lines: items.map(({ variantId, productId, quantityMillis }) => ({ variantId, productId, quantityMillis })),
  });
  await tx.query(`
    UPDATE ecommerce_carts SET status='checkout_locked',active_attempt_id=$4,last_attempt_id=$4,version=version+1
    WHERE business_id=$1 AND store_id=$2 AND id=$3`, [...keys, cart.cartId, attemptId]);
  const receipt: AttemptReceiptDto = { attemptId, orderId, status: 'preparing_payment', reservationExpiresAt };
  await tx.query(`
    INSERT INTO ecommerce_checkout_receipts(business_id,store_id,session_id,request_key,attempt_id,command_digest,result)
    VALUES($1,$2,$3,$4,$5,$6,$7)`, [...keys, guest.id, command.key, attemptId, command.digest, JSON.stringify(receipt)]);
  await tx.query('INSERT INTO ecommerce_payment_outbox(business_id,store_id,attempt_id) VALUES($1,$2,$3)',
    [...keys, attemptId]);
  return receipt;
}
