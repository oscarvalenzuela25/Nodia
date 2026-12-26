import { isEmail, isUUID } from 'class-validator';
import type { EntityManager } from 'typeorm';
import type { QuoteDto } from '../dto/guest-cart.dto.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

export const noticeKinds = [
  'order_confirmed', 'payment_review', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled', 'refund_confirmed',
] as const;
export type NoticeKind = typeof noticeKinds[number];
type Locale = 'es' | 'en';
type ContractFields = 'sellerName' | 'termsText' | 'termsLocale' | 'supportEmail';
type Summary = Omit<QuoteDto, ContractFields> & Partial<Pick<QuoteDto, ContractFields>>;
type Details = { amount?: string; trackingCode?: string; carrier?: string };

interface SnapshotRow {
  orderNumber: string;
  acceptedAt: Date;
  host: string;
  brand: string;
  totalMinor: string;
  summary: Summary;
  source: object;
  revisions: QuoteDto['policyRevisionIds'];
  fingerprint: string;
}

interface ContractCopy {
  lines: Pick<QuoteDto['lines'][number], 'title' | 'quantity' | 'unitEffectiveMinor' | 'totalMinor'>[];
  totals: QuoteDto['totals'];
  delivery: string;
  kind: 'pickup' | 'shipping';
  termsText: string;
  termsRevision: string;
  fingerprint: string;
}

export interface MessageContext {
  orderNumber: string;
  acceptedAt: string;
  host: string;
  brand: string;
  supportEmail: string | null;
  termsLocale: Locale | null;
  contract: ContractCopy | null;
}

function singleLine(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value);
}

function money(value: unknown): value is string {
  return typeof value === 'string' && /^(?:0|[1-9]\d{0,17})$/.test(value);
}

function verifiedSummary({ summary, revisions, source, fingerprint: expected, brand }: SnapshotRow) {
  if (!summary || summary.sellerName !== brand || !source || !revisions || !summary.policyRevisionIds
    || !isUUID(revisions.terms) || ecommerceDigest(revisions) !== ecommerceDigest(summary.policyRevisionIds)) return null;
  const { fingerprint, ...presented } = summary;
  return fingerprint === expected && ecommerceDigest({ presented, source }) === fingerprint ? summary : null;
}

function contractCopy(row: SnapshotRow): ContractCopy | null {
  const { termsText, lines, totals, delivery, fingerprint, policyRevisionIds } = row.summary;
  if (typeof termsText !== 'string' || !singleLine(termsText.replace(/\r?\n|\t/g, ' '))
    || !Array.isArray(lines) || !lines.length || totals?.currency !== 'CLP' || delivery?.currency !== 'CLP'
    || totals.totalMinor !== row.totalMinor || delivery.feeMinor !== totals.shippingMinor
    || ![totals.totalMinor, totals.netMinor, totals.taxMinor, totals.shippingMinor].every(money)
    || BigInt(totals.netMinor) + BigInt(totals.taxMinor) !== BigInt(totals.totalMinor)) return null;

  let subtotal = 0n, gross = 0n;
  for (const item of lines) {
    if (!singleLine(item?.title) || !Number.isSafeInteger(item.quantity) || item.quantity < 1
      || !money(item.unitEffectiveMinor) || !money(item.unitBaseMinor)
      || BigInt(item.unitBaseMinor) < BigInt(item.unitEffectiveMinor)
      || String(BigInt(item.quantity) * BigInt(item.unitEffectiveMinor)) !== item.totalMinor) return null;
    subtotal += BigInt(item.unitBaseMinor) * BigInt(item.quantity);
    gross += BigInt(item.totalMinor);
  }
  if (String(subtotal) !== totals.subtotalMinor || String(subtotal - gross) !== totals.discountMinor
    || gross + BigInt(totals.shippingMinor) !== BigInt(totals.totalMinor)) return null;

  const { kind, promise, instructions } = delivery;
  if ((kind !== 'shipping' && kind !== 'pickup') || !promise
    || ![promise.startDate, promise.startTime, promise.endDate, promise.endTime, promise.timeZone].every(singleLine)
    || (kind === 'pickup' && !singleLine(instructions))) return null;
  const { startDate, endDate, startTime, endTime, timeZone } = promise;
  return {
    lines: lines.map(({ title, quantity, unitEffectiveMinor, totalMinor }) =>
      ({ title, quantity, unitEffectiveMinor, totalMinor })),
    totals, kind, termsText, termsRevision: policyRevisionIds.terms, fingerprint,
    delivery: [startDate + ' ' + startTime + ' – ' + endDate + ' ' + endTime, timeZone,
      ...(kind === 'pickup' ? [instructions] : [])].join(' · '),
  };
}

// Historical orders can still receive operational updates. Never reconstruct a
// missing contract from today's storefront, catalog, support address or terms.
export function projectMessageContext(row: SnapshotRow): MessageContext | null {
  const { orderNumber, acceptedAt, host, brand } = row;
  if (!singleLine(brand) || !host || normalizeStorefrontHost(host) !== host || !/^[1-9]\d*$/.test(orderNumber)
    || !(acceptedAt instanceof Date) || !Number.isFinite(acceptedAt.getTime())) return null;
  const summary = verifiedSummary(row);
  const supportEmail = singleLine(summary?.supportEmail) && isEmail(summary.supportEmail) ? summary.supportEmail : null;
  const termsLocale = summary?.termsLocale === 'es' || summary?.termsLocale === 'en' ? summary.termsLocale : null;
  return {
    brand, host, orderNumber, acceptedAt: acceptedAt.toISOString(), supportEmail, termsLocale,
    contract: supportEmail && termsLocale ? contractCopy(row) : null,
  };
}

export async function loadMessageContext(tx: EntityManager, businessId: string, storeId: string,
  orderId: string): Promise<MessageContext | null> {
  const [row] = await tx.query<SnapshotRow[]>(`
    SELECT o.order_number::text AS "orderNumber",o.accepted_at AS "acceptedAt",o.canonical_host AS host,
      o.snapshot#>>'{seller,displayName}' AS brand,o.total_minor::text AS "totalMinor",
      o.snapshot->'summary' AS summary,o.snapshot->'source' AS source,
      o.snapshot->'acceptedPolicyRevisionIds' AS revisions,o.quote_fingerprint AS fingerprint
    FROM ecommerce_orders o WHERE o.business_id=$1 AND o.store_id=$2 AND o.id=$3 AND o.currency='CLP'
      AND o.snapshot#>>'{seller,businessId}'=o.business_id::text AND o.snapshot#>>'{seller,storeId}'=o.store_id::text
      AND o.snapshot#>>'{source,businessId}'=o.business_id::text AND o.snapshot#>>'{source,storeId}'=o.store_id::text
      AND o.snapshot#>>'{seller,host}'=o.canonical_host`, [businessId, storeId, orderId]);
  return row ? projectMessageContext(row) : null;
}

const titles = {
  es: {
    order_confirmed: 'Pedido confirmado', payment_review: 'Pago en revisión', dispatched: 'Pedido despachado',
    ready_for_pickup: 'Pedido listo para retirar', delivered: 'Pedido entregado', cancelled: 'Pedido cancelado',
    refund_confirmed: 'Reembolso confirmado',
  },
  en: {
    order_confirmed: 'Order confirmed', payment_review: 'Payment under review', dispatched: 'Order shipped',
    ready_for_pickup: 'Order ready for pickup', delivered: 'Order delivered', cancelled: 'Order cancelled',
    refund_confirmed: 'Refund confirmed',
  },
} satisfies Record<Locale, Record<NoticeKind, string>>;

function invalid(): never {
  throw new Error('Invalid service notice');
}

function contractText(context: MessageContext, es: boolean) {
  if (!context.contract || !context.supportEmail || !context.termsLocale) invalid();
  const { lines, totals, termsText, termsRevision, kind, delivery, fingerprint } = context.contract;
  return [
    es ? 'Copia del contrato' : 'Contract copy',
    (es ? 'Aceptado el ' : 'Accepted on ') + context.acceptedAt,
    ...lines.map(item => item.title + ' · ' + item.quantity + ' × CLP ' + item.unitEffectiveMinor + ' = CLP ' + item.totalMinor),
    'Subtotal · CLP ' + totals.subtotalMinor,
    (es ? 'Descuentos' : 'Discounts') + ' · CLP ' + totals.discountMinor,
    (kind === 'pickup' ? (es ? 'Retiro' : 'Pickup') : (es ? 'Despacho' : 'Shipping')) + ' · CLP ' + totals.shippingMinor,
    delivery,
    (es ? 'Neto' : 'Net') + ' · CLP ' + totals.netMinor,
    (es ? 'Impuestos incluidos' : 'Tax included') + ' · CLP ' + totals.taxMinor,
    'Total · CLP ' + totals.totalMinor,
    (es ? 'Huella de la cotización' : 'Quote fingerprint') + ' · ' + fingerprint,
    '', (es ? 'Términos aceptados' : 'Accepted terms') + ' · ' + context.termsLocale.toUpperCase() + ' · ' + termsRevision,
    termsText,
  ].join('\n');
}

export function renderMessage(context: MessageContext, kind: NoticeKind, locale: Locale, accessUrl: string,
  details: Details = {}): { subject: string; text: string } {
  const { brand, host, orderNumber, supportEmail } = context;
  const prefix = 'https://' + host + '/pedido/acceso#token=';
  if (!singleLine(brand) || !/^[1-9]\d*$/.test(orderNumber) || normalizeStorefrontHost(host) !== host
    || !accessUrl.startsWith(prefix) || !/^[a-f0-9]{64}$/.test(accessUrl.slice(prefix.length))
    || !noticeKinds.includes(kind) || (locale !== 'es' && locale !== 'en')) invalid();
  const es = locale === 'es';
  const subject = brand + ' · ' + titles[locale][kind] + ' #' + orderNumber;
  const body = [subject, host, es ? 'Prueba sin cobros ni entregas reales.' : 'Test with no real charges or deliveries.'];
  if (supportEmail) body.push((es ? 'Soporte' : 'Support') + ' · ' + supportEmail);
  if (kind === 'order_confirmed') body.push('', contractText(context, es));
  if (kind === 'ready_for_pickup' && context.contract?.kind === 'pickup') {
    body.push((es ? 'Retiro' : 'Pickup') + ' · ' + context.contract.delivery);
  }
  if (kind === 'dispatched' && singleLine(details.carrier) && singleLine(details.trackingCode)) {
    body.push((es ? 'Seguimiento' : 'Tracking') + ' · ' + details.carrier + ' · ' + details.trackingCode);
  }
  if (kind === 'refund_confirmed' && money(details.amount)) {
    body.push((es ? 'Monto reembolsado' : 'Amount refunded') + ' · CLP ' + details.amount);
  }
  body.push('', es ? 'Consulta tu pedido. El enlace es personal y de un solo uso. Vence en 10 minutos.'
    : 'View your order. This personal, single-use link expires in 10 minutes.', accessUrl);
  return { subject, text: body.join('\n') };
}
