import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiAcceptedResponse, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../auth/auth.guard.js';
import { AttemptReceiptDto, EcommerceCreateAttemptDto } from '../dto/create-attempt.dto.js';
import { STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard } from '../storefront/storefront-access.guard.js';
import { CreateAttemptUseCase } from '../use-case/create-attempt.use-case.js';
import { headers, PrivateCartHeaders } from './guest-cart.controller.js';

@ApiTags('Ecommerce')
@ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true })
@ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true })
@UseGuards(PrivateCartHeaders, StorefrontAccessGuard)
@Controller('ecommerce/storefront')
export class CreateAttemptController {
  constructor(private readonly attempts: CreateAttemptUseCase) {}

  @Public()
  @Post('checkout/attempts')
  @HttpCode(202)
  @ApiHeader({ name: 'Origin', required: true })
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiAcceptedResponse({ type: AttemptReceiptDto })
  create(@Req() req: Request, @Body() body: EcommerceCreateAttemptDto) {
    return this.attempts.execute(headers(req), body);
  }
}
