import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { type AttemptConnection, type AttemptPilot, validConnection } from '../checkout/attempt-pilot.js';
import { ecommerceError } from '../ecommerce-errors.js';

export function settlementAccount(pilot: AttemptPilot, businessId: string, storeId: string) {
  const account = pilot.connection({ businessId, storeId });
  return validConnection(account) && account.provider === 'fintoc' ? account : null;
}

export function requireAccount(pilot: AttemptPilot, businessId: string, storeId: string, connectionId: string) {
  const account = settlementAccount(pilot, businessId, storeId);
  if (!account || account.connectionId !== connectionId)
    throw ecommerceError(404, 'SETTLEMENT_ACCOUNT_NOT_FOUND', 'store_not_found');
  return account;
}

export const fileHash = (file: Buffer) => createHash('sha256').update(file).digest('hex');

function sourceKey(account: AttemptConnection) {
  return createHmac('sha256', account.key)
    .update(['lab', 'settlement-source', account.connectionId, account.credentialGeneration].join(':')).digest();
}

export function sealStatement(account: AttemptConnection, id: string, file: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', sourceKey(account), iv);
  cipher.setAAD(Buffer.from(id));
  const body = Buffer.concat([cipher.update(file), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function openStatement(account: AttemptConnection, id: string, sealed: Buffer) {
  const cipher = createDecipheriv('aes-256-gcm', sourceKey(account), sealed.subarray(0, 12));
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([cipher.update(sealed.subarray(28)), cipher.final()]);
}
