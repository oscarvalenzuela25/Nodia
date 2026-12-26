import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { Injectable, Optional } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { InventoryScope } from '../inventory/inventory-policy.js';
import { FintocSandboxPilot } from './fintoc/sandbox-pilot.js';
import { fintocHostedOrigin } from './fintoc/session-contract.js';

export type AttemptConnection = {
  connectionId: string; credentialGeneration: number; destination: string; key: Buffer;
  provider?: 'fintoc';
};

@Injectable()
export class AttemptPilot {
  constructor(@Optional() private readonly sandbox?: FintocSandboxPilot) {}

  get automatic() { return !!this.sandbox?.config; }

  connection(scope: InventoryScope & { host?: string }): AttemptConnection | null {
    const config = this.sandbox?.config;
    if (!config || !this.sandbox?.matches(scope)) return null;
    const { connectionId, credentialGeneration, key } = config;
    return { connectionId, credentialGeneration, key, destination: fintocHostedOrigin, provider: 'fintoc' };
  }
}

export const syntheticDestination = 'https://payments.invalid/launch';
export const paymentPolicy = {
  version: 'lab-1', environment: 'lab', mode: 'synthetic', holdSeconds: 720, launchSeconds: 30,
  minimumHoldSeconds: 690, observationSeconds: 86400, observations: 12, guestSeconds: 86400,
} as const;

export function validConnection(c: AttemptConnection | null): c is AttemptConnection {
  return !!c && isUUID(c.connectionId) && Number.isSafeInteger(c.credentialGeneration)
    && c.credentialGeneration > 0 && c.credentialGeneration <= 2147483647
    && (c.destination === syntheticDestination || (c.provider === 'fintoc' && c.destination === fintocHostedOrigin))
    && Buffer.isBuffer(c.key) && c.key.length === 32;
}

function keyFor(c: AttemptConnection, purpose: string) {
  if (!validConnection(c)) throw new Error('checkout:invalid_connection');
  return createHmac('sha256', c.key).update(['lab', c.connectionId, c.credentialGeneration, purpose].join(':')).digest();
}

function seal(key: Buffer, id: string, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(id));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

function open(key: Buffer, id: string, sealed: Buffer) {
  const cipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([cipher.update(sealed.subarray(28)), cipher.final()]).toString('utf8');
}

export function sealFintocSession(c: AttemptConnection, attemptId: string, id: string) {
  return seal(keyFor(c, 'fintoc-session'), attemptId, id);
}

export function openFintocSession(c: AttemptConnection, attemptId: string, sealed: Buffer) {
  return open(keyFor(c, 'fintoc-session'), attemptId, sealed);
}

export function sealToken(c: AttemptConnection, attemptId: string, token: string) {
  return seal(keyFor(c, 'launch'), attemptId, token);
}

export function openToken(c: AttemptConnection, attemptId: string, sealed: Buffer) {
  return open(keyFor(c, 'launch'), attemptId, sealed);
}

export function sealCustomer(c: AttemptConnection, scope: InventoryScope, orderId: string, value: object) {
  return seal(keyFor(c, 'customer'), [scope.businessId, scope.storeId, orderId].join(':'), JSON.stringify(value));
}

export function openCustomer(c: AttemptConnection, scope: InventoryScope, orderId: string, sealed: Buffer): unknown {
  return JSON.parse(open(keyFor(c, 'customer'), [scope.businessId, scope.storeId, orderId].join(':'), sealed));
}

// Blind index for exact contact lookups. Separate both purpose and store, even if a key is reused.
export function contactEmailDigest(c: AttemptConnection, scope: InventoryScope, email: string) {
  const normalized = email.normalize('NFC').trim();
  const at = normalized.lastIndexOf('@');
  const address = normalized.slice(0, at) + normalized.slice(at).toLowerCase();
  return createHmac('sha256', keyFor(c, 'customer-email'))
    .update(JSON.stringify([scope.businessId, scope.storeId, address])).digest();
}

// Separate tag detects missing/rotated keys before an exact lookup could return a partial page.
export function contactEmailKey(c: AttemptConnection, scope: InventoryScope) {
  return createHmac('sha256', keyFor(c, 'customer-email-key'))
    .update(JSON.stringify([scope.businessId, scope.storeId])).digest();
}
