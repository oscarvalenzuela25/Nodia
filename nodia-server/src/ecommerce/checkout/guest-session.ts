import {
  createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual,
} from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { sessionSeconds } from './cart-pilot.js';

export const cartCookie = '__Host-nodia-cart';
export type GuestHeaders = {
  host?: string;
  origin?: string;
  cookie?: string;
  csrf?: string;
  requestKey?: string;
  ifMatch?: string;
};
export type Session = { id: string; secret: string; fresh: boolean; expiresAt: Date };

export function cookieSecret(header?: string) {
  const matches = header?.split(';').map(part => part.trim()).filter(part => part.startsWith(cartCookie + '='));
  if (matches?.length !== 1) return;
  const value = matches[0].slice(cartCookie.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function derive(secret: string, purpose: string) {
  return createHmac('sha256', Buffer.from(secret, 'hex')).update(purpose).digest();
}

export const csrfToken = (session: Session) => derive(session.secret, 'csrf:' + session.id).toString('hex');

export function requireCsrf(session: Session, supplied?: string) {
  if (!supplied || !/^[a-f0-9]{64}$/.test(supplied) ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(csrfToken(session))))
    throw ecommerceError(403, 'CSRF_INVALID', 'guest_denied');
}

export function commandHash(session: Session, payload: unknown) {
  return createHmac('sha256', derive(session.secret, 'command')).update(ecommerceDigest(payload)).digest('hex');
}

// No plaintext shipping address in JSONB, logs or receipts. The visitor must present
// the original cookie to recover the delivery details when accepting the quote.
export function sealAddress(session: Session, binding: string, address: object) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derive(session.secret, 'address'), iv);
  cipher.setAAD(Buffer.from(binding));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(address), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

export function openAddress(session: Session, binding: string, sealed: Buffer): unknown {
  const decipher = createDecipheriv('aes-256-gcm', derive(session.secret, 'address'), sealed.subarray(0, 12));
  decipher.setAAD(Buffer.from(binding));
  decipher.setAuthTag(sealed.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]).toString('utf8'));
}

// The shared host budget commits independently. The session counter participates in its guest transaction.
export async function consumeBudget(db: DataSource | EntityManager, key: string, limit: number) {
  const [entry] = await db.query<{ uses: number }[]>(`
    INSERT INTO ecommerce_guest_budgets AS b(bucket,window_start,uses)
    VALUES($1,date_trunc('minute',statement_timestamp()),1)
    ON CONFLICT(bucket) DO UPDATE SET window_start=excluded.window_start,
      uses=CASE WHEN b.window_start=excluded.window_start THEN b.uses+1 ELSE 1 END
    WHERE b.window_start<>excluded.window_start OR b.uses<$2 RETURNING uses`, [hash(key), limit]);
  if (!entry) throw ecommerceError(429, 'CART_RATE_LIMIT', 'cart_rate_limit');
}

export async function lockGuest(tx: EntityManager, scope: CatalogScope, cookie: string | undefined,
  allowCreate: boolean): Promise<Session> {
  const key = [scope.businessId, scope.storeId, scope.host];
  const secret = cookieSecret(cookie);
  if (secret) {
    const [current] = await tx.query<{ id: string; expiresAt: Date }[]>(`
      SELECT id,expires_at AS "expiresAt" FROM ecommerce_guest_sessions
      WHERE business_id=$1 AND store_id=$2 AND host=$3 AND secret_hash=$4 FOR UPDATE`, [...key, hash(secret)]);
    if (current) {
      const [clock] = await tx.query<{ alive: boolean }[]>('SELECT $1::timestamptz>clock_timestamp() AS alive',
        [current.expiresAt]);
      if (clock.alive) return { ...current, secret, fresh: false };
    }
  }
  if (!allowCreate) throw ecommerceError(403, 'GUEST_SESSION_REQUIRED', 'guest_denied');
  const next = randomBytes(32).toString('hex');
  const [created] = await tx.query<{ id: string; expiresAt: Date }[]>(`
    INSERT INTO ecommerce_guest_sessions(business_id,store_id,host,secret_hash,expires_at)
    VALUES ($1,$2,$3,$4,clock_timestamp()+make_interval(secs=>$5))
    RETURNING id,expires_at AS "expiresAt"`, [...key, hash(next), sessionSeconds]);
  return { ...created, secret: next, fresh: true };
}

// Internal rotation, without extending the session. Open addresses require the old secret.
// Accepted orders use an independent key and retain the stable session ID.
export async function rotateGuestSecret(tx: EntityManager, scope: CatalogScope, cookie: string) {
  if (!tx.queryRunner?.isTransactionActive) throw new Error('checkout:transaction_required');
  const guest = await lockGuest(tx, scope, cookie, false);
  const secret = randomBytes(32).toString('hex');
  const keys = [scope.businessId, scope.storeId, guest.id];
  await tx.query(`DELETE FROM ecommerce_checkout_quotes q USING ecommerce_carts c
    WHERE c.business_id=$1 AND c.store_id=$2 AND c.session_id=$3 AND q.cart_id=c.id AND q.status='open'`, keys);
  await tx.query(`UPDATE ecommerce_guest_sessions SET secret_hash=$4
    WHERE business_id=$1 AND store_id=$2 AND id=$3`, [...keys, hash(secret)]);
  return { ...guest, secret, fresh: true };
}
