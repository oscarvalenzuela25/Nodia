import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiConsumes, ApiHeader, ApiOkResponse, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GuestOrderDto } from '../dto/guest-order.dto.js';
import type { Request, Response } from 'express';
import { Public } from '../../auth/auth.guard.js';
import {
  AttemptObservationDto, EcommerceLaunchDto, EcommerceOrderAccessDto, OrderAccessDto,
} from '../dto/attempt-access.dto.js';
import {
  STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard,
} from '../storefront/storefront-access.guard.js';
import { AttemptAccessUseCase } from '../use-case/attempt-access.use-case.js';
import { observationCookie, observationSeconds } from './attempt-access.js';
import { headers, PrivateCartHeaders } from './guest-cart.controller.js';

const origin = ApiHeader({ name: 'Origin', required: true });
const id = new ParseUUIDPipe({ version: '4' });

@ApiTags('Ecommerce')
@ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true })
@ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true })
@UseGuards(PrivateCartHeaders, StorefrontAccessGuard)
@Controller('ecommerce/storefront')
export class AttemptAccessController {
  constructor(private readonly access: AttemptAccessUseCase) {}

  @Public()
  @Get('orders/:orderId')
  @ApiOkResponse({ type: GuestOrderDto })
  order(@Req() req: Request, @Param('orderId', id) orderId: string) {
    return this.access.order(headers(req), orderId.toLowerCase());
  }

  @Public()
  @Get('checkout/attempts/:attemptId')
  @ApiOkResponse({ type: AttemptObservationDto })
  observe(@Req() req: Request, @Param('attemptId', id) attemptId: string) {
    return this.access.observe(headers(req), attemptId.toLowerCase());
  }

  @Public()
  @Post('checkout/attempts/:attemptId/launch')
  @HttpCode(200)
  @origin
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiHeader({ name: 'X-CSRF-Token', required: false, description: 'Required when csrfToken is absent' })
  @ApiOkResponse({ content: { 'text/html': { schema: { type: 'string' } } } })
  @ApiResponse({ status: 303, description: 'Open Fintoc test checkout or observe the original attempt' })
  async launch(@Req() req: Request, @Res({ passthrough: true }) res: Response,
    @Param('attemptId', id) attemptId: string, @Body() input: EcommerceLaunchDto) {
    const result = await this.access.launch(headers(req), attemptId.toLowerCase(), {
      form: !!req.is('application/x-www-form-urlencoded'), csrfToken: input.csrfToken,
      mode: req.get('Sec-Fetch-Mode'), destination: req.get('Sec-Fetch-Dest'),
      site: req.get('Sec-Fetch-Site'), user: req.get('Sec-Fetch-User'),
    });
    if ('location' in result) {
      res.status(303).location(result.location);
      return;
    }
    res.type('html').set('Content-Security-Policy', result.csp).set('X-Content-Type-Options', 'nosniff');
    return result.html;
  }

  @Public()
  @Post('order-access/redeem')
  @HttpCode(200)
  @origin
  @ApiOkResponse({ type: OrderAccessDto })
  async redeem(@Req() req: Request, @Res({ passthrough: true }) res: Response,
    @Body() input: EcommerceOrderAccessDto) {
    const { orderId, secret } = await this.access.redeem(headers(req), input.token);
    res.cookie(observationCookie, secret, {
      path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: observationSeconds * 1000,
    });
    return { orderId };
  }
}
