import { timingSafeEqual } from 'node:crypto';
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { envs } from '../../config/envs.config.js';
import { ecommerceError } from '../ecommerce-errors.js';

export const STOREFRONT_KEY_HEADER = 'x-nodia-storefront-key';
export const STOREFRONT_HOST_HEADER = 'x-nodia-storefront-host';
export const storefrontKeyPattern = /^[0-9a-fA-F]{64}$/;

@Injectable()
export class StorefrontAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const configured = envs.NODIA_STOREFRONT_INTERNAL_TOKEN;
    if (!storefrontKeyPattern.test(configured)) {
      throw ecommerceError(503, 'STOREFRONT_UNAVAILABLE', 'storefront_unavailable');
    }
    const request = context.switchToHttp().getRequest<Request>();
    const supplied = request.headers[STOREFRONT_KEY_HEADER];
    if (
      typeof supplied !== 'string' || !storefrontKeyPattern.test(supplied)
      || !timingSafeEqual(Buffer.from(configured, 'hex'), Buffer.from(supplied, 'hex'))
    ) {
      throw ecommerceError(403, 'STOREFRONT_ACCESS_DENIED', 'storefront_access_denied');
    }
    return true;
  }
}
