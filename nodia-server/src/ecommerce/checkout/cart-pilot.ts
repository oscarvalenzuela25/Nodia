import { Injectable, Optional } from '@nestjs/common';
import { isEmail, isUUID } from 'class-validator';
import type { EntityManager } from 'typeorm';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { FintocSandboxPilot } from './fintoc/sandbox-pilot.js';

type Terms = { termsText: string; supportEmail: string; termsLocale: 'es' | 'en' };
export type CheckoutTerms = Terms & { termsRevisionId: string; sellerName: string };

export async function resolveCheckoutTerms(
  pilot: CartPilot,
  { tx, scope }: { tx: EntityManager; scope: CatalogScope },
): Promise<CheckoutTerms> {
  let terms: Terms | null;
  try {
    terms = pilot.termsFor(scope);
  } catch {
    terms = null;
  }
  const termsRevisionId = pilot.termsRevisionId;
  if (
    !termsRevisionId ||
    !isUUID(termsRevisionId) ||
    !terms ||
    typeof terms.termsText !== 'string' ||
    !terms.termsText.trim() ||
    /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(terms.termsText.replace(/\r?\n|\t/g, ' ')) ||
    terms.termsText.length > 8000 ||
    !['es', 'en'].includes(terms.termsLocale) ||
    !isEmail(terms.supportEmail) ||
    !terms.supportEmail.endsWith('.invalid')
  ) {
    throw ecommerceError(409, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
  }
  const [store] = await tx.query<{ seller: string }[]>(
    'SELECT display_name AS seller FROM ecommerce_stores WHERE business_id=$1 AND id=$2 FOR SHARE',
    [scope.businessId, scope.storeId],
  );
  if (!store?.seller?.trim() || /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(store.seller)) {
    throw ecommerceError(409, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
  }
  return {
    termsRevisionId,
    sellerName: store.seller,
    termsText: terms.termsText,
    supportEmail: terms.supportEmail,
    termsLocale: terms.termsLocale,
  };
}

@Injectable()
export class CartPilot {
  constructor(@Optional() private readonly sandbox?: FintocSandboxPilot) {}

  get enabled() { return !!this.sandbox?.config; }
  get termsRevisionId() { return this.sandbox?.config?.termsRevisionId ?? null; }

  termsFor(scope: CatalogScope): Terms | null {
    if (!this.sandbox?.matches(scope)) return null;
    return { termsLocale: 'es', supportEmail: 'soporte@market-piloto.invalid',
      termsText: 'Compra de prueba de Market Piloto Ecommerce. Usa datos ficticios. El pago de prueba no genera un cobro ni un despacho real.' };
  }

  businessNow(observedAt: Date): Date {
    return observedAt;
  }
}

export const sessionSeconds = 24 * 60 * 60;
export const cartSeconds = 12 * 60 * 60;
export const quoteSeconds = 5 * 60;
