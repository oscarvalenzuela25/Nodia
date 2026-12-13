import { randomBytes, randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { cartView, type Cart, type CheckedLine } from './cart-catalog.js';
import { saveQuote, type Context } from './cart-repository.js';
import { readCheckoutConfig, type PublishedCheckoutConfig } from './config.js';
import { sealAddress } from './guest-session.js';
import { normalizeOrderInput, reviewOrder, type OrderInput } from './order-review.js';
import { deliveryOptions } from './quote-rules.js';

vi.mock('./cart-catalog.js', () => ({ cartView: vi.fn() }));
vi.mock('./config.js', () => ({ readCheckoutConfig: vi.fn() }));

const input: OrderInput = {
  quoteId: randomUUID(), cartVersion: '2',
  acceptedPolicyRevisionIds: { delivery: randomUUID(), tax: randomUUID(), terms: randomUUID() },
  contact: { name: ' Jose\u0301   Test ', email: 'Jose@EXAMPLE.INVALID', phone: '9 8765 4321' },
};

describe('checkout contact', () => {
  it('deduplicates equivalent Chilean numbers and Unicode while preserving mailbox case', () => {
    const result = normalizeOrderInput(input);
    expect(result.contact).toEqual({ name: 'Jos\u00e9 Test', email: 'Jose@example.invalid', phone: '+56987654321' });
    expect(normalizeOrderInput(result)).toEqual(result);
  });

  it('rejects control characters, invalid mailboxes, extensions and invalid local telephone numbers', () => {
    for (const bad of [{ name: '   ' }, { name: 'a\nb' }, { email: 'test' }, { phone: '123' },
      { phone: '+56 9 8765 4321 ext. 4' }]) {
      expect(() => normalizeOrderInput({ ...input, contact: { ...input.contact, ...bad } })).toThrow();
    }
  });
});

const now = new Date('2026-12-11T14:59:59Z');
const expiresAt = new Date('2026-12-11T20:00:00Z');
const civilNow = (at: Date) => at;
const address = { countryCode: 'CL', regionCode: 'R1', communeCode: 'C1', street: 'Private Street', houseNumber: '17' };

async function fixture(soldOut = false) {
  const cart: Cart = {
    cartId: randomUUID(), status: 'open', version: '2', expiresAt, activeAttemptId: null, lastAttemptId: null,
  };
  const line: CheckedLine = {
    variantId: randomUUID(), productId: '1', productVersion: '7', publicationId: randomUUID(), locationId: randomUUID(),
    quantity: 2, unitBaseMinor: '2290', unitEffectiveMinor: '1990', priceSource: 'offer', title: 'Item', optionValues: [],
  };
  const config: PublishedCheckoutConfig = {
    deliveryRevisionId: randomUUID(), taxRevisionId: randomUUID(),
    delivery: {
      currency: 'CLP', locationId: line.locationId, timeZone: 'America/Santiago', cutoff: '12:00',
      businessDates: ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16'], pickup: null,
      zones: [{
        id: randomUUID(), countryCode: 'CL', regionCode: 'R1', communeCodes: ['C1'], excludedVariantIds: [],
        feeMinor: '990', minDays: 1, maxDays: 2, startTime: '09:00', endTime: '18:00',
      }],
    },
    tax: {
      currency: 'CLP', priceMode: 'included', rounding: 'half_up_per_line', fiscalModel: 'lab', validationRef: 'lab',
      deliveryTaxBps: 1900, classes: [{ code: 'standard', rateBps: 1900, variantIds: [line.variantId] }],
    },
  };
  const terms = { termsRevisionId: input.acceptedPolicyRevisionIds.terms, sellerName: 'Test',
    termsText: 'Test', termsLocale: 'es' as const, supportEmail: 'test@test.invalid' };
  const { options } = deliveryOptions(config.delivery, [line], now, address, config.deliveryRevisionId);
  const query = vi.fn();
  const ctx: Context = {
    tx: { query, queryRunner: { isTransactionActive: true } } as unknown as EntityManager,
    scope: { businessId: randomUUID(), storeId: randomUUID(), host: 'a.test', currency: 'CLP', locale: 'es',
      catalogRevision: '2', contentRevision: '1', storeVersion: '3' },
    guest: { id: randomUUID(), secret: randomBytes(32).toString('hex'), expiresAt, fresh: false },
  };
  const summary = await saveQuote(ctx, cart, {
    cartVersion: cart.version, deliveryOptionId: options[0].deliveryOptionId, delivery: { kind: 'shipping', address },
  }, [line], config, terms, now, now);
  const values = query.mock.calls[0][1];
  const row = {
    snapshot: JSON.parse(values[11]), cartVersion: values[4], expiresAt: values[6], policyRevisionIds: JSON.parse(values[7]),
    deliveryRevisionId: values[8], taxRevisionId: values[9], fingerprint: values[10], sealed: values[12],
  };
  const args = normalizeOrderInput({ ...input, quoteId: summary.quoteId, acceptedPolicyRevisionIds: summary.policyRevisionIds });
  const clock = { now };
  query.mockResolvedValueOnce([row]).mockResolvedValueOnce([clock]);
  vi.mocked(readCheckoutConfig).mockResolvedValueOnce(config);
  vi.mocked(cartView).mockResolvedValueOnce({
    dto: { ...cart, lines: [{ ...line, availability: soldOut ? 'insufficient' : 'available' }], expiresAt: expiresAt.toISOString(),
      currency: 'CLP', subtotalMinor: '4580', discountMinor: '600' },
    checked: soldOut ? [] : [line],
  });
  return {
    review: () => reviewOrder(ctx, cart, args, terms, civilNow), terms, args, line, row, ctx, config, clock, summary,
  };
}

describe('order review', () => {
  it('accepts a stock-only revision and separates the private fields from the commercial snapshot', async () => {
    const { review, line, ctx, summary } = await fixture();
    line.productVersion = '8';
    ctx.scope.catalogRevision = '3';
    const result = await review();
    expect(result).toMatchObject({ changed: false, summary, customer: { address, contact: normalizeOrderInput(input).contact } });
    if (!result.changed) {
      expect(JSON.stringify(result.snapshot)).not.toContain(address.street);
      expect(JSON.stringify(result.snapshot)).not.toContain('Jose@');
    }
  });

  it('rejects changes to the fingerprint, encrypted address and commitment, without leaking their cause', async () => {
    for (const field of ['summary', 'authentication', 'commitment']) {
      const { review, row, ctx } = await fixture();
      if (field === 'summary') row.snapshot.summary.totals.totalMinor = '1';
      if (field === 'authentication') row.sealed[16] ^= 1;
      if (field === 'commitment') row.sealed = sealAddress(ctx.guest, row.fingerprint, { ...address, street: 'Other' });
      await expect(review()).rejects.toMatchObject({ status: 409, response: { code: 'QUOTE_EXPIRED' } });
      vi.resetAllMocks();
    }
  });

  it('requires a new acceptance when a price, policy or processing date changes or the quote expires', async () => {
    for (const field of ['text', 'price', 'tax', 'consent', 'cutoff', 'expiry']) {
      const { review, line, config, args, clock, row, summary, terms } = await fixture();
      if (field === 'text') terms.termsText = 'Edited';
      if (field === 'price') line.unitEffectiveMinor = '1989';
      if (field === 'tax') config.taxRevisionId = randomUUID();
      if (field === 'consent') args.acceptedPolicyRevisionIds.terms = randomUUID();
      if (field === 'cutoff') clock.now = new Date('2026-12-11T15:00:00Z');
      if (field === 'expiry') clock.now = row.expiresAt;
      const result = await review();
      expect(result).toMatchObject({ changed: true, quote: { quoteId: expect.any(String) } });
      if (result.changed) {
        expect(result.quote?.quoteId).not.toEqual(summary.quoteId);
        if (field === 'price') expect(result.quote?.totals.totalMinor).toBe('4968');
        if (field === 'tax') expect(result.quote?.policyRevisionIds.tax).toBe(config.taxRevisionId);
        if (field === 'cutoff') expect(result.quote?.delivery.promise.processingDate).toBe('2026-12-14');
      }
    }
  });

  it('returns only the affected identifiers when stock is insufficient after the lock', async () => {
    const { review, line } = await fixture(true);
    await expect(review()).rejects.toMatchObject({
      status: 409, response: { code: 'INVENTORY_UNAVAILABLE', variantIds: [line.variantId] },
    });
  });

  it('never substitutes an uncovered address or a missing tax class', async () => {
    const shipping = await fixture();
    shipping.config.delivery.zones = [];
    expect(await shipping.review()).toEqual({ changed: true });
    const fiscal = await fixture();
    fiscal.config.tax.classes[0].variantIds = [randomUUID()];
    expect(await fiscal.review()).toEqual({ changed: true });
  });
});
