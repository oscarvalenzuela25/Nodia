import { Injectable } from '@nestjs/common';
import { isEmail, isUUID } from 'class-validator';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { InventoryScope } from '../inventory/inventory-policy.js';

export type Sender = InventoryScope & {
  host: string;
  locale: 'es' | 'en';
  sender: string;
  replyTo: string;
  bounce: string;
  verified: boolean;
  accountId: string;
  secret: Buffer;
  suppressed: boolean;
};
export type Envelope = {
  accountId: string;
  reference: string;
  from: string;
  to: string;
  replyTo: string;
  bounce: string;
  subject: string;
  text: string;
};
type Submission = { reference: string; status: 'submitted' | 'failed' | 'uncertain' };
type Reference = Pick<Envelope, 'accountId' | 'reference'>;
type Observation = Reference & {
  status: 'submitted' | 'delivered' | 'bounced' | 'failed';
  signature: string;
};

// Only the isolated Nest lab overrides this port. No credential lookup or network transport.
@Injectable()
export class NotificationPilot {
  profile(_scope: InventoryScope): Sender | null {
    return null;
  }
  async send(_message: Envelope): Promise<Submission> {
    throw new Error('mail:disabled');
  }
  async observe(_ref: Reference): Promise<Observation | null> {
    return null;
  }
}

export function labMailbox(address: string) {
  return isEmail(address) && address.endsWith('.invalid') && address.length <= 254;
}

export function senderFor(pilot: NotificationPilot, { businessId, storeId }: InventoryScope) {
  try {
    return pilot.profile({ businessId, storeId });
  } catch {
    return null;
  }
}

export function verifiedSender(profile: Sender | null, scope: InventoryScope, host: string): profile is Sender {
  return (
    !!profile &&
    profile.businessId === scope.businessId &&
    profile.storeId === scope.storeId &&
    profile.host === host &&
    profile.verified === true &&
    ['es', 'en'].includes(profile.locale) &&
    isUUID(profile.accountId) &&
    Buffer.isBuffer(profile.secret) &&
    profile.secret.length === 32 &&
    [profile.sender, profile.replyTo, profile.bounce].every(labMailbox)
  );
}

export function verifiedStatus(sender: Sender, reference: string, event: Observation | null) {
  if (
    !event ||
    sender.accountId !== event.accountId ||
    event.reference !== reference ||
    typeof event.signature !== 'string' ||
    !/^[a-f0-9]{64}$/.test(event.signature) ||
    !['submitted', 'delivered', 'bounced', 'failed'].includes(event.status)
  )
    return;
  const expected = createHmac('sha256', sender.secret)
    .update([sender.accountId, reference, event.status].join(':'))
    .digest();
  if (timingSafeEqual(expected, Buffer.from(event.signature, 'hex'))) return event.status;
}
