import { randomUUID } from 'node:crypto';
import type { AttemptPilot } from '../checkout/attempt-pilot.js';
import type {
  NotificationListDto,
  NotificationPageDto,
  ResendNotificationDto,
  ResendReceiptDto,
} from '../dto/notification.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { scopedPage } from '../orders/order-read-page.js';
import { senderFor, verifiedSender, type NotificationPilot } from './notification-pilot.js';
import { recipient } from './recipient.js';

type Notice = Omit<NotificationListDto['items'][number], 'recipient' | 'responsible' | 'nextAction' | 'canResend'>;
function resendable(status: string) {
  return status === 'delivered' || status === 'failed';
}

function eligibleRecipient(scope: { businessId: string; storeId: string },
  target: Awaited<ReturnType<typeof recipient>>, pilot: NotificationPilot) {
  if (!target?.email || !target.digest || target.suppressed) return false;
  const sender = senderFor(pilot, scope);
  return verifiedSender(sender, scope, target.host) && sender.suppressed === false;
}

function nextAction(row: Notice) {
  if (row.reason === 'REVIEW_REQUIRED' || row.status === 'uncertain') return 'observe_reference';
  if (row.status === 'bounced' || row.reason === 'SUPPRESSED') return 'review_suppression';
  if (row.reason === 'SENDER_UNAVAILABLE') return 'verify_sender';
  if (row.status === 'failed') return 'review_failure';
  return null;
}

export async function listNotifications(
  scope: EcommerceStoreTransaction,
  orderId: string,
  query: NotificationPageDto,
  keys: AttemptPilot,
  pilot: NotificationPilot,
): Promise<NotificationListDto> {
  const {
    manager,
    businessId,
    store: { id: storeId },
  } = scope;
  const target = await recipient(manager, keys, { businessId, storeId }, orderId);
  if (!target) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  const mayResend = scope.capabilities.includes('notifications:resend')
    && eligibleRecipient({ businessId, storeId }, target, pilot);
  const masked = target.email ? target.email[0] + '***@***' : null;
  const { after, limit, encode } = scopedPage(
    query,
    ecommerceDigest({ businessId, storeId, orderId, list: 'notifications' }),
  );
  const rows = await manager.query<Notice[]>(
    `
    SELECT id AS "notificationId",kind,status,version,source_event_id AS "sourceEventId",attempts,
      to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "occurredAt",
      delivered_at AS "deliveredAt",reason FROM ecommerce_notifications
    WHERE business_id=$1 AND store_id=$2 AND order_id=$3
      AND ($4::timestamptz IS NULL OR (occurred_at,id)<($4,$5::uuid))
    ORDER BY occurred_at DESC,id DESC LIMIT $6`,
    [businessId, storeId, orderId, after?.time, after?.id, limit + 1],
  );
  const last = rows[limit - 1];
  return {
    items: rows
      .slice(0, limit)
      .map((row) => ({
        ...row,
        recipient: masked,
        canResend: mayResend && resendable(row.status),
        nextAction: nextAction(row),
        responsible: row.reason ? 'operations' : null,
      })),
    nextCursor: rows.length > limit ? encode(last.occurredAt, last.notificationId) : null,
  };
}

export async function resend(
  scope: EcommerceStoreTransaction,
  orderId: string,
  notificationId: string,
  input: ResendNotificationDto,
  keys: AttemptPilot,
  pilot: NotificationPilot,
): Promise<ResendReceiptDto> {
  const {
    manager,
    businessId,
    store: { id: storeId },
    actorId,
  } = scope;
  const [row] = await manager.query<{ version: string; status: string; digest: Buffer }[]>(
    `
    SELECT version,status,recipient_key AS digest FROM ecommerce_notifications
    WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND id=$4 FOR UPDATE`,
    [businessId, storeId, orderId, notificationId],
  );
  if (!row) throw ecommerceError(404, 'NOTIFICATION_NOT_FOUND', 'notification_not_found');
  assertEcommerceVersion(row.version, input.expectedVersion);
  const target = await recipient(manager, keys, { businessId, storeId }, orderId);
  if (
    !resendable(row.status) || !target?.digest?.equals(row.digest)
    || !eligibleRecipient({ businessId, storeId }, target, pilot)
  ) {
    throw ecommerceError(409, 'NOTIFICATION_RESEND_BLOCKED', 'notification_resend_blocked');
  }
  const jobId = randomUUID();
  await manager.query(
    `
    INSERT INTO ecommerce_notification_jobs(id,notification_id,actor_id,resend_reason) VALUES ($1,$2,$3,$4)`,
    [jobId, notificationId, actorId, input.reason.trim()],
  );
  const [receipt] = await manager.query<ResendReceiptDto[]>(
    `
    WITH queued AS (
      UPDATE ecommerce_notifications SET job_id=$2,version=version+1,status='queued',reason=NULL,
        next_observation_at=clock_timestamp(),observations=0,delivered_at=NULL
      WHERE id=$1 RETURNING id AS "notificationId",job_id AS "jobId",version,status
    ) SELECT * FROM queued`,
    [notificationId, jobId],
  );
  return receipt;
}
