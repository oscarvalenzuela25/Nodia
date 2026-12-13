import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { NotificationPilot, senderFor, verifiedSender, verifiedStatus, type Sender } from './notification-pilot.js';

const scope = { businessId: randomUUID(), storeId: randomUUID() };
const host = 'test.example.invalid';
const sender: Sender = {
  ...scope,
  host,
  locale: 'es',
  sender: 'order@shop.invalid',
  replyTo: 'support@shop.invalid',
  bounce: 'return@shop.invalid',
  verified: true,
  accountId: randomUUID(),
  secret: randomBytes(32),
  suppressed: false,
};

describe('service mail boundary', () => {
  it('rejects a missing profile, mismatched identity, real mailbox and invalid verification material', () => {
    const pilot = new NotificationPilot();
    expect(senderFor(pilot, scope)).toBeNull();
    pilot.profile = () => {
      throw new Error('unavailable');
    };
    expect(senderFor(pilot, scope)).toBeNull();
    expect(verifiedSender(sender, scope, host)).toBe(true);
    for (const change of [
      { verified: false },
      { businessId: randomUUID() },
      { storeId: randomUUID() },
      { host: 'other.invalid' },
      { secret: randomBytes(31) },
      { bounce: 'external@example.com' },
      { replyTo: 'return@shop.invalid\nmore' },
    ]) {
      expect(verifiedSender({ ...sender, ...change }, scope, host)).toBe(false);
    }
  });

  it('binds signed delivery to a single account, job and outcome even after another explicit resend', () => {
    const reference = randomUUID();
    const signature = createHmac('sha256', sender.secret)
      .update([sender.accountId, reference, 'delivered'].join(':'))
      .digest('hex');
    const event = { accountId: sender.accountId, reference, status: 'delivered' as const, signature };
    expect(verifiedStatus(sender, reference, event)).toBe('delivered');
    expect(verifiedStatus(sender, randomUUID(), event)).toBeUndefined();
    expect(verifiedStatus({ ...sender, accountId: randomUUID() }, reference, event)).toBeUndefined();
    expect(verifiedStatus(sender, reference, { ...event, status: 'bounced' })).toBeUndefined();
    expect(verifiedStatus(sender, reference, { ...event, signature: '' })).toBeUndefined();
    expect(verifiedStatus(sender, reference, null)).toBeUndefined();
  });
});
