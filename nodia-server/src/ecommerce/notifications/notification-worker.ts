import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { accessHash, issueOrderAccess } from '../checkout/attempt-access.js';
import { AttemptPilot } from '../checkout/attempt-pilot.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';
import { CatalogScopeRepository } from '../storefront/catalog-scope.repository.js';
import { loadMessageContext, renderMessage, type NoticeKind } from './message.js';
import { NotificationPilot, senderFor, verifiedSender, verifiedStatus, type Envelope } from './notification-pilot.js';
import { eventDetails, recipient } from './recipient.js';

type Outcome = 'submitted' | 'uncertain' | 'delivered' | 'failed' | 'bounced';
type Job = InventoryScope & {
  id: string;
  jobId: string;
  accountId: string | null;
  orderId: string;
  kind: NoticeKind;
  sourceEventId: string;
  recipientKey: Buffer;
  status: 'queued' | 'sending' | 'submitted' | 'uncertain';
  version: string;
  host: string;
};
type Claim = { job: Job; message?: Envelope; failure?: string };

@Injectable()
export class NotificationWorker {
  constructor(
    private readonly db: DataSource,
    private readonly pilot: NotificationPilot,
    private readonly keys: AttemptPilot,
    private readonly scopes: CatalogScopeRepository,
  ) {}

  // Explicit lab pump only. A committed sending lease can only be observed, never sent again.
  async runOne() {
    const claim = await this.db.transaction((tx) => this.claim(tx));
    if (!claim) return null;
    const { job, message, failure } = claim;
    if (failure) return 'failed';
    let status: Outcome = job.status === 'submitted' ? 'submitted' : 'uncertain';
    let proof: string | null = null;
    try {
      if (message) {
        const result = await this.pilot.send(message);
        if (result?.reference === job.jobId && ['submitted', 'failed'].includes(result.status)) status = result.status;
      } else {
        const sender = senderFor(this.pilot, job);
        if (verifiedSender(sender, job, job.host) && sender.accountId === job.accountId) {
          const event = await this.pilot.observe({ accountId: sender.accountId, reference: job.jobId });
          const verified = verifiedStatus(sender, job.jobId, event);
          if (verified) {
            status = verified;
            proof = ecommerceDigest(event);
          }
        }
      }
    } catch {
      // Transport exceptions can contain personal data. Keep only the last proven state.
    }
    const reason =
      status === 'failed'
        ? 'TRANSPORT_FAILED'
        : status === 'bounced'
          ? 'BOUNCED'
          : status === 'uncertain'
            ? 'UNCONFIRMED'
            : null;
    return this.db.transaction((tx) => this.finish(tx, job, status, reason, proof));
  }

  private async claim(tx: EntityManager): Promise<Claim | null> {
    const [job] = await tx.query<Job[]>(`
      SELECT n.id,n.business_id AS "businessId",n.store_id AS "storeId",n.order_id AS "orderId",n.job_id AS "jobId",
        n.kind,n.source_event_id AS "sourceEventId",n.recipient_key AS "recipientKey",n.status,n.version,
        j.account_id AS "accountId",o.canonical_host AS host
      FROM ecommerce_notifications n JOIN ecommerce_notification_jobs j ON j.id=n.job_id
      JOIN ecommerce_orders o ON o.id=n.order_id
      WHERE n.next_observation_at<=statement_timestamp() AND n.status IN ('queued','sending','submitted','uncertain')
      ORDER BY n.next_observation_at,n.id LIMIT 1 FOR UPDATE OF n SKIP LOCKED`);
    if (!job) return null;
    const sending = job.status === 'queued';
    let message: Envelope | undefined;
    if (sending) {
      const result = await this.prepare(tx, job);
      if (typeof result === 'string') {
        await this.finish(tx, job, 'failed', result, null);
        return { job, failure: result };
      }
      message = result;
    }
    const [lease] = await tx.query<{ version: string }[]>(
      `
      WITH claimed AS (UPDATE ecommerce_notifications SET version=version+1,next_observation_at=clock_timestamp()+interval '60 seconds',
        status=CASE WHEN $2 THEN 'sending' ELSE status END,
        attempts=attempts+CASE WHEN $2 THEN 1 ELSE 0 END,
        observations=observations+CASE WHEN $2 THEN 0 ELSE 1 END
      WHERE id=$1 RETURNING version) SELECT version FROM claimed`,
      [job.id, sending],
    );
    return { job: { ...job, version: lease.version }, message };
  }

  private async prepare(tx: EntityManager, job: Job): Promise<string | Envelope> {
    const { businessId, storeId, orderId, host, kind, jobId } = job;
    const scope = { businessId, storeId };
    const sender = senderFor(this.pilot, scope);
    if (!verifiedSender(sender, scope, host)) return 'SENDER_UNAVAILABLE';
    const current = await this.scopes.find(host, tx);
    if (current?.host !== host || current.storeId !== storeId || current.businessId !== businessId)
      return 'DOMAIN_UNAVAILABLE';
    const target = await recipient(tx, this.keys, scope, orderId);
    if (!target?.email || !target.digest?.equals(job.recipientKey)) return 'CONTACT_UNAVAILABLE';
    if (sender.suppressed !== false || target.suppressed) return 'SUPPRESSED';
    const context = await loadMessageContext(tx, businessId, storeId, orderId);
    if (!context || (kind === 'order_confirmed' && !context.contract)) return 'CONTRACT_UNAVAILABLE';
    const locale = context.termsLocale ?? sender.locale;
    const details = ['dispatched', 'refund_confirmed'].includes(kind)
      ? await eventDetails(tx, orderId, job.sourceEventId)
      : undefined;
    if (kind === 'refund_confirmed' && !details?.amount) return 'REFUND_UNAVAILABLE';
    const token = await issueOrderAccess(tx, scope, orderId);
    const body = renderMessage(context, kind, locale, 'https://' + host + '/pedido/acceso#token=' + token, details);
    await tx.query(
      `
      UPDATE ecommerce_notification_jobs SET status='sending',updated_at=clock_timestamp(),account_id=$2,
        sender=$3,reply_to=$4,bounce=$5,locale=$6,template=$7,brand=$8,message_digest=$9,
        access_expires_at=(SELECT expires_at FROM ecommerce_order_access WHERE token_hash=$10 AND order_id=$11)
      WHERE id=$1`,
      [
        jobId,
        sender.accountId,
        sender.sender,
        sender.replyTo,
        sender.bounce,
        locale,
        kind === 'ready_for_pickup' ? 'ready_for_pickup-lab-2' : kind + '-lab-1',
        context.brand,
        ecommerceDigest(body),
        accessHash(token),
        orderId,
      ],
    );
    return {
      accountId: sender.accountId,
      reference: jobId,
      from: sender.sender,
      to: target.email,
      replyTo: sender.replyTo,
      bounce: sender.bounce,
      ...body,
    };
  }

  private async finish(tx: EntityManager, job: Job, status: Outcome, reason: string | null, proof: string | null) {
    // Fence stale completions. Observation exhaustion preserves uncertainty and never authorizes a resend.
    const rows = await tx.query<{ id: string }[]>(
      `
      WITH finished AS (
        UPDATE ecommerce_notifications SET status=$4::ecommerce_mail_status,version=version+1,
          reason=CASE WHEN $4::ecommerce_mail_status IN ('submitted','uncertain') AND observations>=12 THEN 'REVIEW_REQUIRED' ELSE $5 END,
          delivered_at=CASE WHEN $4::ecommerce_mail_status='delivered' THEN clock_timestamp() END,
          next_observation_at=CASE WHEN $4::ecommerce_mail_status IN ('submitted','uncertain') AND observations<12
            THEN clock_timestamp()+make_interval(secs=>least(3600,30*(1<<least(observations,7)))) END
        WHERE id=$1 AND job_id=$2 AND version=$3 RETURNING job_id,reason
      ), recorded AS (
        UPDATE ecommerce_notification_jobs j SET status=$4::ecommerce_mail_status,reason=f.reason,updated_at=clock_timestamp(),
          observation_digest=coalesce($6,j.observation_digest)
        FROM finished f WHERE j.id=f.job_id RETURNING j.id
      ) SELECT id FROM recorded`,
      [job.id, job.jobId, job.version, status, reason, proof],
    );
    return rows.length ? status : null;
  }
}
