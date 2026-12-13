import { ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  currentActor,
  lockAuthority,
  type ActorReference,
} from '../../authorization/authority-transaction.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { readReferencePreviewState } from './reference-preview.repository.js';
import { readReferenceScenario, writeReferenceScenario } from './reference-scenario.repository.js';
import {
  validateReferenceScenarioCommand,
  type ReferenceScenario,
  type ReferenceScenarioCommand,
} from './reference-scenario.js';
import type { ReferenceSettingsDto } from './reference-settings.dto.js';

@Injectable()
export class EcommerceReferenceSettingsUseCase {
  constructor(private readonly source: DataSource) {}

  read(actor: ActorReference): Promise<ReferenceSettingsDto> {
    return this.run(actor, 'REPEATABLE READ', async (manager, actorId) => ({
      reference: await readReferencePreviewState(manager, actorId),
      scenario: await readReferenceScenario(manager, actorId),
    }));
  }

  updateScenario(
    actor: ActorReference, requestKey: string | undefined, command: ReferenceScenarioCommand,
  ): Promise<ReferenceScenario> {
    const key = ecommerceRequestKey(requestKey);
    validateReferenceScenarioCommand(command);
    return this.run(actor, 'READ COMMITTED', (manager, actorId) =>
      writeReferenceScenario(manager, actorId, key, command),
    );
  }

  private async run<T>(
    actor: ActorReference,
    isolation: 'READ COMMITTED' | 'REPEATABLE READ',
    work: (manager: EntityManager, actorId: string) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.source.transaction(isolation, async manager => {
        await lockAuthority(manager, false, actor?.statementTimeoutMs);
        const current = await currentActor(manager, actor);
        if (!current.isSuperAdmin) throw new ForbiddenException('core:module_access_required');
        return work(manager, current.actorId);
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error &&
          (error.code === '55P03' || error.code === '57014')) {
        throw ecommerceError(503, 'TEMPORARILY_UNAVAILABLE', 'busy');
      }
      throw error;
    }
  }
}
