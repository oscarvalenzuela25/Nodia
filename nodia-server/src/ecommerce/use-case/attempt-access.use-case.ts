import { Injectable } from '@nestjs/common';
import { AttemptScope, type AttemptContext } from '../checkout/attempt-scope.js';
import { redeemOrderAccess } from '../checkout/attempt-access.js';
import {
  navigationCsrf, observationPath, projectAttempt, syntheticForm, type Navigation,
} from '../checkout/attempt-access-policy.js';
import { lockLaunch, markLaunched, readAttempt } from '../checkout/attempt-access-repository.js';
import { AttemptPilot, openToken, validConnection } from '../checkout/attempt-pilot.js';
import { fintocHostedOrigin, sessionId } from '../checkout/fintoc/session-contract.js';
import { readGuestOrder } from '../checkout/guest-order.js';
import { CartPilot } from '../checkout/cart-pilot.js';
import { consumeBudget, lockGuest, requireCsrf, type GuestHeaders } from '../checkout/guest-session.js';
import type { AttemptObservationDto } from '../dto/attempt-access.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';

@Injectable()
export class AttemptAccessUseCase {
  constructor(private readonly attempts: AttemptScope, private readonly cart: CartPilot, private readonly pilot: AttemptPilot) {}

  redeem(headers: GuestHeaders, token: string) {
    return this.attempts.execute(headers, 'redeem', ({ tx, scope }) => redeemOrderAccess(tx, scope, token));
  }

  order(headers: GuestHeaders, orderId: string) {
    return this.attempts.execute(headers, 'observe', ({ tx, scope }) =>
      readGuestOrder(tx, scope, orderId, headers.cookie));
  }

  observe(headers: GuestHeaders, attemptId: string): Promise<AttemptObservationDto> {
    return this.attempts.execute(headers, 'observe', async context =>
      (await this.current(context, attemptId, headers.cookie)).body);
  }

  async launch(headers: GuestHeaders, attemptId: string, input: Navigation):
    Promise<{ location: string } | ReturnType<typeof syntheticForm>> {
    const csrf = navigationCsrf(input, headers.csrf);
    const token = await this.attempts.execute(headers, 'launch', async context => {
      const { tx, scope } = context;
      const guest = await lockGuest(tx, scope, headers.cookie, false);
      requireCsrf(guest, csrf);
      await consumeBudget(tx, 'session:' + guest.id, 120);
      await lockLaunch(tx, scope, attemptId, guest);
      const current = await this.current(context, attemptId, headers.cookie);
      if (!current.original) throw ecommerceError(404, 'ATTEMPT_NOT_FOUND', 'attempt_not_found');
      if (current.issued) return null;
      if (!current.body.continueUrl || !current.token)
        throw ecommerceError(409, 'LAUNCH_UNAVAILABLE', 'launch_unavailable');
      await markLaunched(tx, scope, attemptId, current.hosted);
      return { token: current.token, hosted: current.hosted };
    });
    // The transaction has committed before any form can be rendered.
    if (token === null) return { location: observationPath(attemptId) };
    return token.hosted ? { location: fintocHostedOrigin + '/' + token.token } : syntheticForm(token.token);
  }

  private async current({ tx, scope, active }: AttemptContext, attemptId: string, cookie?: string) {
    const facts = await readAttempt(tx, scope, attemptId, cookie);
    const connection = this.pilot.connection(scope);
    let token: string | undefined;
    const hosted = facts.fintoc && facts.hosted && connection?.destination === fintocHostedOrigin;
    if (validConnection(connection) && facts.sealed && facts.mode === 'synthetic' && facts.environment === 'lab' &&
        connection.connectionId === facts.connectionId && connection.credentialGeneration === facts.credentialGeneration &&
        connection.destination === facts.destination) {
      try {
        const value = openToken(connection, facts.attemptId, facts.sealed);
        if (hosted ? sessionId(value) : !facts.fintoc && /^[a-f0-9]{64}$/.test(value)) token = value;
      } catch {
        // An unreadable token cannot be launched or assumed recoverable.
      }
    }
    const enabled = active && scope.currency === 'CLP' && this.cart.enabled && !!this.cart.termsRevisionId;
    return {
      body: projectAttempt(facts, enabled, token !== undefined || (facts.fintoc && facts.status === 'uncertain'
        && !!connection && validConnection(connection) && connection.provider === 'fintoc'
        && connection.connectionId === facts.connectionId && connection.credentialGeneration === facts.credentialGeneration)),
      original: facts.original, issued: facts.issued, token, hosted,
    };
  }
}
