import { Controller, HttpCode, HttpException, Param, Post, Req } from '@nestjs/common';
import { ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { Public } from '../../../auth/auth.guard.js';
import { FintocInbox } from './fintoc-inbox.js';

// Mounted only by the loopback lab, with a bounded raw JSON parser before Nest's JSON middleware.
@ApiTags('Ecommerce')
@Controller('ecommerce/payment-callbacks/fintoc')
export class FintocWebhookController {
  constructor(private readonly inbox: FintocInbox) {}

  @Public()
  @Post(':connectionRef/webhooks')
  @ApiHeader({ name: 'Fintoc-Signature', required: true })
  @ApiNoContentResponse()
  @HttpCode(204)
  async receive(@Param('connectionRef') reference: string, @Req() req: Request) {
    const signature = req.headers['fintoc-signature'];
    if (!isUUID(reference, '4') || typeof signature !== 'string' || !Buffer.isBuffer(req.body)
        || !req.is('application/json')) throw new HttpException('invalid_delivery', 400);
    const result = await this.inbox.receive(reference, req.body, signature);
    if (result !== 'accepted')
      throw new HttpException('delivery_not_accepted', result === 'retry' ? 503 : result === 'conflict' ? 409 : 400);
  }
}
