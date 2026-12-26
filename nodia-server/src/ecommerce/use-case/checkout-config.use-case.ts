import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import {
  readConfigState, readDeliveryLocations, saveConfigState, validateConfigScope, type CheckoutConfigKind,
} from '../checkout/config.js';
import { validateDeliveryConfig, validateTaxConfig } from '../checkout/quote-rules.js';
import type {
  EcommercePublishCheckoutConfigDto, EcommerceSaveDeliveryConfigDto, EcommerceSaveTaxConfigDto,
} from '../dto/checkout-config.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceStoreConfigured, assertEcommerceVersion } from '../ecommerce-store-scope.js';

type ConfigCommand =
  | { action: 'save'; body: EcommerceSaveDeliveryConfigDto | EcommerceSaveTaxConfigDto }
  | { action: 'publish'; body: EcommercePublishCheckoutConfigDto };

@Injectable()
export class CheckoutConfigUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  read(actor: ActorReference, businessId: string, storeId: string, kind: CheckoutConfigKind) {
    return this.authority.readStore(actor, businessId, storeId, 'store:manage', scope => readConfigState(scope, kind));
  }

  readDeliveryLocations(actor: ActorReference, businessId: string, storeId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'store:manage', readDeliveryLocations);
  }

  mutate(actor: ActorReference, storeId: string, kind: CheckoutConfigKind, requestKey: string, command: ConfigCommand) {
    const { businessId, expectedVersion } = command.body;
    return this.authority.writeStore(actor, businessId, storeId, scope => {
      const { store } = scope;
      const operation = `${command.action}_${kind}_config`;
      const parse = kind === 'delivery' ? validateDeliveryConfig : validateTaxConfig;
      const submitted = command.action === 'save' ? parse(command.body.config) : null;
      return runEcommerceCommand(scope, {
        storeId: store.id, requestKey, operation,
        command: submitted ? { expectedVersion, config: submitted } : { expectedVersion },
      }, async () => {
        if (store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
        assertEcommerceStoreConfigured(store);
        const current = await readConfigState(scope, kind);
        assertEcommerceVersion(current.version, expectedVersion);
        if (command.action === 'publish' && !current.draft) {
          throw ecommerceError(409, 'CHECKOUT_CONFIG_MISSING', 'checkout_config_missing');
        }
        const draft = submitted ?? parse(current.draft);
        await validateConfigScope(scope, draft);
        const result = await saveConfigState(scope, kind, draft, current, command.action === 'publish');
        await writeEcommerceAudit(scope.manager, {
          businessId: scope.businessId, storeId: store.id, actorId: scope.actorId, action: operation,
          resourceType: 'store', resourceId: store.id, version: result.version,
          changes: { kind, publishedRevisionId: result.publishedRevisionId },
        });
        return { storeId: store.id, result };
      });
    });
  }
}
