import {
  Body, Controller, Delete, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put, Req, Res, UseGuards,
  type CanActivate, type ExecutionContext,
} from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiExtraModels, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../auth/auth.guard.js';
import {
  CartResponseDto, EcommerceCreateQuoteDto, DeliveryChoicesDto, EcommerceDeliveryOptionsDto, PickupDto, QuoteDto, EcommerceSetCartItemDto, ShippingDto,
} from '../dto/guest-cart.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import {
  STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard,
} from '../storefront/storefront-access.guard.js';
import { GuestCartUseCase, type GuestResult } from '../use-case/guest-cart.use-case.js';
import { sessionSeconds } from './cart-pilot.js';
import { cartCookie } from './guest-session.js';

@Injectable()
export class PrivateCartHeaders implements CanActivate {
  canActivate(context: ExecutionContext) {
    const res = context.switchToHttp().getResponse<Response>();
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    return true;
  }
}

export function headers(req: Request) {
  return {
    host: req.get(STOREFRONT_HOST_HEADER), origin: req.get('Origin'), cookie: req.get('Cookie'),
    csrf: req.get('X-CSRF-Token'), requestKey: req.get('Idempotency-Key'), ifMatch: req.get('If-Match'),
  };
}

function respond(res: Response, result: GuestResult) {
  if (result.newSecret) res.cookie(cartCookie, result.newSecret, {
    path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: sessionSeconds * 1000,
  });
  if (result.csrf) res.setHeader('X-CSRF-Token', result.csrf);
  if ('cart' in result.body && result.body.cart) res.setHeader('ETag', '"' + result.body.cart.version + '"');
  if (result.created) res.status(201);
  return result.body;
}

const csrf = ApiHeader({ name: 'X-CSRF-Token', required: true });
const origin = ApiHeader({ name: 'Origin', required: true });
const match = ApiHeader({ name: 'If-Match', required: true });
const key = ApiHeader({ name: 'Idempotency-Key', required: true });
const variantPipe = new ParseUUIDPipe({ version: '4' });

@ApiTags('Ecommerce')
@ApiExtraModels(ShippingDto, PickupDto)
@ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true })
@ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true })
@UseGuards(PrivateCartHeaders, StorefrontAccessGuard)
@Controller('ecommerce/storefront')
export class GuestCartController {
  constructor(private readonly cart: GuestCartUseCase) {}

  @Public()
  @Get('cart')
  @ApiOkResponse({ type: CartResponseDto })
  async read(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return respond(res, await this.cart.execute(headers(req), { kind: 'read' }));
  }

  @Public()
  @Post('cart')
  @HttpCode(200)
  @origin @csrf @key
  @ApiBody({ schema: { type: 'object', additionalProperties: false }, required: false })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiCreatedResponse({ type: CartResponseDto })
  async create(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown) {
    if (body !== undefined && (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length))
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
    return respond(res, await this.cart.execute(headers(req), { kind: 'start' }));
  }

  @Public()
  @Put('cart/items/:variantId')
  @origin @csrf @match
  @ApiOkResponse({ type: CartResponseDto })
  async put(@Req() req: Request, @Res({ passthrough: true }) res: Response,
    @Param('variantId', variantPipe) variantId: string, @Body() body: EcommerceSetCartItemDto) {
    return respond(res, await this.cart.execute(headers(req), {
      kind: 'edit', variantId: variantId.toLowerCase(), quantity: body.quantity,
    }));
  }

  @Public()
  @Delete('cart/items/:variantId')
  @origin @csrf @match
  @ApiOkResponse({ type: CartResponseDto })
  async remove(@Req() req: Request, @Res({ passthrough: true }) res: Response,
    @Param('variantId', variantPipe) variantId: string) {
    return respond(res, await this.cart.execute(headers(req), {
      kind: 'edit', variantId: variantId.toLowerCase(), quantity: null,
    }));
  }

  @Public()
  @Post('checkout/delivery-options')
  @HttpCode(200)
  @origin @csrf
  @ApiOkResponse({ type: DeliveryChoicesDto })
  async options(@Req() req: Request, @Body() input: EcommerceDeliveryOptionsDto) {
    return (await this.cart.execute(headers(req), { kind: 'options', input })).body;
  }

  @Public()
  @Post('checkout/quotes')
  @origin @csrf @key
  @ApiCreatedResponse({ type: QuoteDto })
  async quote(@Req() req: Request, @Body() input: EcommerceCreateQuoteDto) {
    return (await this.cart.execute(headers(req), { kind: 'quote', input })).body;
  }
}
