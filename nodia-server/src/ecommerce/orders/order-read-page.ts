import { isISO8601, isUUID } from 'class-validator';
import type { OrderListQueryDto } from '../dto/order-read.dto.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';

function invalid(): never {
  throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
}

export function orderPage(query: OrderListQueryDto, businessId: string, storeId: string, emailDigest?: Buffer) {
  const { from, to, orderNumber, orderState, paymentState, fulfillmentState, cursor, limit = 25 } = query;
  const fingerprint = ecommerceDigest({
    businessId, storeId, from, to, orderNumber, orderState, paymentState, fulfillmentState,
    email: emailDigest?.toString('hex'),
  });
  return scopedPage({ from, to, orderNumber, cursor, limit }, fingerprint);
}

export function scopedPage({ from, to, orderNumber, cursor, limit = 25 }:
  Pick<OrderListQueryDto, 'from' | 'to' | 'orderNumber' | 'cursor' | 'limit'>, fingerprint: string) {
  if (from && to && Date.parse(from) >= Date.parse(to)) invalid();
  if (orderNumber && BigInt(orderNumber) > 9223372036854775807n) invalid();
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) invalid();
  const encode = (timestamp: string, id: string) =>
    Buffer.from([timestamp, id, fingerprint].join('|')).toString('base64url');

  // JS Date truncates PG microseconds. Keep the whole UTC timestamp in the keyset.
  if (!cursor) return { limit, encode };
  const [time, id, context] = Buffer.from(cursor, 'base64url').toString().split('|');
  if (context !== fingerprint || !isUUID(id) || !/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(time)
    || !isISO8601(time, { strict: true }) || cursor !== encode(time, id)) invalid();
  return { limit, encode, after: { time, id } };
}
