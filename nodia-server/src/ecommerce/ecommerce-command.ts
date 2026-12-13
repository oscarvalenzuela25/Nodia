import { createHash } from 'node:crypto';
import { isUUID } from 'class-validator';
import type { EcommerceTransaction } from './ecommerce-authority.service.js';
import { ecommerceError } from './ecommerce-errors.js';

interface EcommerceCommand {
  storeId: string | null;
  operation: string;
  requestKey: string;
  command: unknown;
}

export function ecommerceRequestKey(value: string | undefined): string {
  if (!value || !isUUID(value, '4')) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', {
      requestKey: 'business:ecommerce.invalid_request_key',
    });
  }
  return value.toLowerCase();
}

export function ecommerceDigest(value: unknown) {
  const canonical = JSON.stringify(value, (_key, item: unknown) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.entries(item).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0),
    );
  });
  return createHash('sha256').update(canonical).digest('hex');
}

export async function runEcommerceCommand<T>(
  { manager, businessId, actorId }: EcommerceTransaction,
  { storeId, operation, requestKey, command }: EcommerceCommand,
  execute: () => Promise<{ storeId: string; result: T }>,
): Promise<T> {
  const requestId = ecommerceRequestKey(requestKey);
  const commandDigest = ecommerceDigest({ storeId: storeId?.toLowerCase() ?? null, command });
  // Authority holds the business lock before this lookup. A concurrent replay reads the committed receipt.
  const [receipt]: { commandDigest: string; result: T }[] = await manager.query(
    `SELECT command_digest AS "commandDigest", result FROM ecommerce_admin_receipts
     WHERE business_id=$1 AND actor_id=$2 AND operation=$3 AND request_key=$4`,
    [businessId, actorId, operation, requestId],
  );
  if (receipt) {
    if (receipt.commandDigest !== commandDigest) {
      throw ecommerceError(409, 'IDEMPOTENCY_KEY_REUSED', 'idempotency_key_reused');
    }
    return receipt.result;
  }
  const effect = await execute();
  await manager.query(
    `INSERT INTO ecommerce_admin_receipts
     (business_id, store_id, actor_id, operation, request_key, command_digest, result)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [businessId, effect.storeId, actorId, operation, requestId, commandDigest, JSON.stringify(effect.result)],
  );
  return effect.result;
}
