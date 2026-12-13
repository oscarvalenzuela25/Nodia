import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Matches, MaxLength } from 'class-validator';
import { noticeKinds, type NoticeKind } from '../notifications/message.js';
import { EcommerceOrderVersionDto } from './order-version.dto.js';
import { SettlementPageDto } from './settlement.dto.js';

export class NotificationPageDto extends OmitType(SettlementPageDto, ['connectionId'] as const) {}

export class ResendNotificationDto extends EcommerceOrderVersionDto {
  @ApiProperty() @MaxLength(500) @Matches(/^(?!.*\p{Cc})(?=.*\S).+$/u) reason: string;
}

export class ResendReceiptDto {
  @ApiProperty({ format: 'uuid' }) notificationId: string;
  @ApiProperty({ format: 'uuid' }) jobId: string;
  @ApiProperty() version: string;
  @ApiProperty({ enum: ['queued'] }) status: 'queued';
}

class NoticeDto {
  @ApiProperty() canResend: boolean;
  @ApiProperty({ format: 'uuid' }) notificationId: string;
  @ApiProperty({ enum: noticeKinds }) kind: NoticeKind;
  @ApiProperty({ format: 'uuid' }) sourceEventId: string;
  @ApiProperty() version: string;
  @ApiProperty() occurredAt: string;
  @ApiProperty({ nullable: true, type: String }) deliveredAt: string | null;
  @ApiProperty() attempts: number;
  @ApiProperty({ enum: ['queued', 'sending', 'submitted', 'delivered', 'bounced', 'failed', 'uncertain'] })
  status: string;
  @ApiProperty({ nullable: true, type: String }) recipient: string | null;
  @ApiProperty({ nullable: true, type: String }) reason: string | null;
  @ApiProperty({ nullable: true, type: String }) responsible: string | null;
  @ApiProperty({ nullable: true, type: String }) nextAction: string | null;
}

export class NotificationListDto {
  @ApiProperty({ type: [NoticeDto] }) items: NoticeDto[];
  @ApiProperty({ nullable: true, type: String }) nextCursor: string | null;
}
