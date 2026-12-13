import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { AttemptPilot } from '../checkout/attempt-pilot.js';
import type { EcommerceFiscalDocumentDto, FiscalReceiptDto } from '../dto/fiscal.dto.js';
import type { NotificationPageDto, ResendNotificationDto, ResendReceiptDto } from '../dto/notification.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { FiscalService } from '../fiscal/fiscal.js';
import { listNotifications, resend } from '../notifications/notification-admin.js';
import { NotificationPilot } from '../notifications/notification-pilot.js';

@Injectable()
export class CommunicationUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly keys: AttemptPilot,
    private readonly pilot: NotificationPilot,
    private readonly fiscal: FiscalService,
  ) {}

  notifications(actor: ActorReference, storeId: string, orderId: string, query: NotificationPageDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'notifications:read', (scope) =>
      listNotifications(scope, orderId, query, this.keys, this.pilot),
    );
  }

  resend(
    actor: ActorReference,
    storeId: string,
    orderId: string,
    notificationId: string,
    requestKey: string,
    input: ResendNotificationDto,
  ) {
    const { businessId } = input;
    return this.authority.writeCommunication(actor, businessId, storeId, 'notifications:resend', (scope) =>
      runEcommerceCommand<ResendReceiptDto>(
        scope,
        {
          storeId,
          requestKey,
          operation: 'notification_resend',
          command: { orderId, notificationId, input },
        },
        async () => {
          const result = await resend(scope, orderId, notificationId, input, this.keys, this.pilot);
          await writeEcommerceAudit(scope.manager, {
            businessId,
            storeId,
            actorId: scope.actorId,
            action: 'notification_resend',
            resourceType: 'order',
            resourceId: orderId,
            version: result.version,
            changes: { notificationId, jobId: result.jobId },
          });
          return { storeId, result };
        },
      ),
    );
  }

  documents(actor: ActorReference, storeId: string, orderId: string, businessId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'fiscal:read', (scope) =>
      this.fiscal.list(scope, orderId),
    );
  }

  register(
    actor: ActorReference,
    storeId: string,
    orderId: string,
    requestKey: string,
    input: EcommerceFiscalDocumentDto,
  ) {
    const { businessId } = input;
    return this.authority.writeCommunication(actor, businessId, storeId, 'fiscal:register', (scope) =>
      runEcommerceCommand<FiscalReceiptDto>(
        scope,
        {
          storeId,
          requestKey,
          operation: 'fiscal_register',
          command: { orderId, input },
        },
        async () => {
          const result = await this.fiscal.register(scope, orderId, input);
          await writeEcommerceAudit(scope.manager, {
            businessId,
            storeId,
            actorId: scope.actorId,
            action: 'fiscal_register',
            resourceType: 'order',
            resourceId: orderId,
            version: result.version,
            changes: { documentId: result.documentId, obligationId: result.obligationId },
          });
          return { storeId, result };
        },
      ),
    );
  }
}
