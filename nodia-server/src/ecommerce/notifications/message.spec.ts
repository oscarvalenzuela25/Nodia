import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ecommerceDigest } from '../ecommerce-command.js';
import { noticeKinds, projectMessageContext, renderMessage } from './message.js';

const host = 'shop.example.invalid';
const access = 'https://' + host + '/pedido/acceso#token=' + 'a'.repeat(64);
const terms = 'Condiciones de ensayo\nPuedes solicitar la devolución por correo.';

function accepted() {
  const revisions = { delivery: randomUUID(), tax: randomUUID(), terms: randomUUID() };
  const source = { addressCommitment: 'sensitive', cartId: randomUUID() };
  const presented = {
    quoteId: randomUUID(), cartVersion: '1', expiresAt: '2026-12-12T17:00:00Z', policyRevisionIds: revisions,
    sellerName: 'Tienda de ensayo', termsText: terms, termsLocale: 'es' as const, supportEmail: 'help@shop.example.invalid',
    lines: [{
      title: 'Lápiz azul', quantity: 2, variantId: randomUUID(), optionValues: [], unitBaseMinor: '800',
      unitEffectiveMinor: '595', totalMinor: '1190', discountMinor: '410', netMinor: '1000', taxMinor: '190',
      unitTaxMinor: ['95', '95'], taxClass: 'standard', rateBps: 1900,
    }],
    totals: {
      currency: 'CLP' as const, subtotalMinor: '1600', discountMinor: '410', shippingMinor: '0',
      netMinor: '1000', taxMinor: '190', totalMinor: '1190',
    },
    delivery: {
      deliveryOptionId: randomUUID(), kind: 'pickup' as const, currency: 'CLP' as const, feeMinor: '0',
      pickupPointId: randomUUID(), instructions: 'Retira en el mesón', netMinor: '0', taxMinor: '0', rateBps: 1900,
      promise: {
        timeZone: 'America/Santiago', processingDate: '2026-12-14', minDays: 1, maxDays: 1, dayUnit: 'business' as const,
        startDate: '2026-12-15', endDate: '2026-12-15', startTime: '11:00', endTime: '17:00',
        startsAt: '2026-12-15T14:00:00Z', endsAt: '2026-12-15T20:00:00Z',
      },
    },
  };
  const fingerprint = ecommerceDigest({ presented, source });
  return {
    orderNumber: '101', acceptedAt: new Date('2026-12-12T16:00:00Z'), host, brand: 'Tienda de ensayo',
    totalMinor: '1190', summary: { ...presented, fingerprint }, source, revisions, fingerprint,
  };
}

describe('service notices from frozen orders', () => {
  it('keeps the exact accepted terms in their original language in both printable copies', () => {
    const row = accepted();
    const context = projectMessageContext(row)!;
    for (const locale of ['es', 'en'] as const) {
      const { subject, text } = renderMessage(context, 'order_confirmed', locale, access);
      expect(subject).toContain(row.brand);
      expect(subject).not.toContain(access);
      for (const value of [locale === 'es' ? 'Copia del contrato' : 'Contract copy', terms, row.revisions.terms,
        row.acceptedAt.toISOString(), row.fingerprint, 'Lápiz azul · 2 × CLP 595 = CLP 1190', 'CLP 410', 'CLP 190',
        'Total · CLP 1190', 'Retira en el mesón', '2026-12-15 11:00', 'America/Santiago', row.summary.supportEmail,
        access]) expect(text).toContain(value);
      for (const privateValue of [row.source.addressCommitment, row.source.cartId, row.summary.lines[0].variantId]) {
        expect(JSON.stringify(context)).not.toContain(privateValue);
        expect(text).not.toContain(privateValue);
      }
    }
  });

  it('allows operational updates but never substitutes later or missing terms or a different total', () => {
    const row = accepted();
    const { quoteId, cartVersion, expiresAt, lines, policyRevisionIds, totals, delivery } = row.summary;
    const presented = { quoteId, cartVersion, expiresAt, lines, policyRevisionIds, totals, delivery };
    const fingerprint = ecommerceDigest({ presented, source: row.source });
    for (const order of [
      { ...row, summary: { ...presented, fingerprint }, fingerprint },
      { ...row, summary: { ...row.summary, termsText: 'Condiciones posteriores' } },
      { ...row, revisions: { ...row.revisions, terms: randomUUID() } },
      { ...row, brand: 'Tienda distinta' },
      { ...row, totalMinor: '1191' },
      { ...row, source: { ...row.source, cartId: randomUUID() } },
    ]) {
      const context = projectMessageContext(order)!;
      expect(context.contract).toBeNull();
      expect(() => renderMessage(context, 'order_confirmed', 'es', access)).toThrow('Invalid service notice');
      const notice = renderMessage(context, 'payment_review', 'es', access);
      expect(notice.subject).toContain('Pago en revisión');
      expect(notice.text).not.toContain('confirmado');
      const pickup = renderMessage(context, 'ready_for_pickup', 'es', access);
      expect(pickup.subject).toContain('Pedido listo para retirar');
      expect(pickup.text).not.toContain(delivery.instructions);
      expect(pickup.text).not.toContain(delivery.promise.startTime);
    }
  });

  it('preserves shipping cost and local promise and rejects an inconsistent but hashed breakdown', () => {
    const row = accepted();
    const { delivery, totals } = row.summary;
    const { deliveryOptionId, currency, promise } = delivery;
    const shipping = {
      deliveryOptionId, currency, promise, kind: 'shipping' as const, feeMinor: '119',
      rateBps: 1900, netMinor: '100', taxMinor: '19',
    };
    function project(taxMinor: string) {
      const summary = { ...row.summary, delivery: shipping,
        totals: { ...totals, taxMinor, netMinor: '1100', totalMinor: '1309', shippingMinor: '119' } };
      const { fingerprint: _, ...presented } = summary;
      const fingerprint = ecommerceDigest({ presented, source: row.source });
      return projectMessageContext({ ...row, totalMinor: '1309', summary: { ...presented, fingerprint }, fingerprint })!;
    }
    const { text } = renderMessage(project('209'), 'order_confirmed', 'en', access);
    expect(text).toContain('Shipping · CLP 119');
    expect(text).toContain('2026-12-15 11:00 – 2026-12-15 17:00 · America/Santiago');
    expect(text).not.toContain('Retira en el mesón');
    expect(project('208').contract).toBeNull();
  });

  it('limits tracking and a partial refund to the relevant service event', () => {
    const details = { carrier: 'Courier', trackingCode: 'ABC123', amount: '595' };
    const context = projectMessageContext(accepted())!;
    for (const kind of noticeKinds.filter(value => value !== 'order_confirmed')) {
      const { text } = renderMessage(context, kind, 'en', access, details);
      expect(text.includes('Courier · ABC123')).toBe(kind === 'dispatched');
      expect(text.includes('CLP 595')).toBe(kind === 'refund_confirmed');
      expect(text.includes('Retira en el mesón')).toBe(kind === 'ready_for_pickup');
      expect(text.includes('Pickup · 2026-12-15 11:00 – 2026-12-15 17:00 · America/Santiago'))
        .toBe(kind === 'ready_for_pickup');
      expect(text).not.toContain('CLP 1190');
      expect(text).not.toContain(terms);
    }
  });

  it('rejects header injection and credentials outside the exact storefront fragment', () => {
    const row = accepted();
    expect(projectMessageContext({ ...row, brand: 'Shop\r\nBcc: bad@example.invalid' })).toBeNull();
    const context = projectMessageContext(row)!;
    const forged = projectMessageContext({ ...row, summary: { ...row.summary, supportEmail: 'bad@example.invalid' } })!;
    expect(renderMessage(forged, 'payment_review', 'en', access).text).not.toContain('bad@example.invalid');
    for (const url of [access.replace(host, host + '.other.invalid'), access.replace('https:', 'http:'),
      access.replace('#', '?'), access.replace('/pedido', '/redirect'), access + '\n', access.slice(0, -1)]) {
      expect(() => renderMessage(context, 'cancelled', 'es', url)).toThrow(/^Invalid service notice$/);
    }
  });
});
