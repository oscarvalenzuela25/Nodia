import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type { OpenPrivacyRequestDto, PrivacyPageQueryDto, TransitionPrivacyRequestDto } from '../dto/privacy.dto.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { PrivacyPilot } from '../privacy/privacy-pilot.js';
import { listPrivacyRequests, openPrivacyRequest, readPrivacyRequest, transitionPrivacyRequest } from '../privacy/privacy-repository.js';

@Injectable()
export class PrivacyUseCase {
  constructor(private readonly authority: EcommerceAuthority, private readonly pilot: PrivacyPilot) {}

  list(actor: ActorReference, storeId: string, query: PrivacyPageQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'privacy:manage',
      scope => listPrivacyRequests(scope, query, this.pilot.enabled));
  }

  detail(actor: ActorReference, storeId: string, businessId: string, requestId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'privacy:manage',
      scope => readPrivacyRequest(scope, requestId, this.pilot.enabled));
  }

  open(actor: ActorReference, storeId: string, requestKey: string, input: OpenPrivacyRequestDto) {
    return this.authority.writePrivacy(actor, input.businessId, storeId, scope =>
      runEcommerceCommand(scope, { storeId, requestKey, operation: 'privacy_request_create', command: input }, async () => {
        this.requirePilot();
        return { storeId, result: await openPrivacyRequest(scope, input) };
      }));
  }

  transition(actor: ActorReference, storeId: string, requestId: string, requestKey: string, input: TransitionPrivacyRequestDto) {
    return this.authority.writePrivacy(actor, input.businessId, storeId, scope =>
      runEcommerceCommand(scope, { storeId, requestKey, operation: 'privacy_request_transition', command: { requestId, input } },
        async () => {
          this.requirePilot();
          return { storeId, result: await transitionPrivacyRequest(scope, requestId, input) };
        }));
  }

  private requirePilot() {
    if (!this.pilot.enabled) throw ecommerceError(503, 'PRIVACY_LAB_UNAVAILABLE', 'privacy_unavailable');
  }
}
