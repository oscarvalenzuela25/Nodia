import { isEmail } from 'class-validator';
import type { CreateEcommerceStoreDto } from './dto/ecommerce-create-store.dto.js';
import { type EcommerceSectionsDto, templateKey, templateVersion } from './dto/ecommerce-content.dto.js';
import { ecommerceError } from './ecommerce-errors.js';

const currencies = new Set(Intl.supportedValuesOf('currency'));

export const ecommerceTemplate = {
  key: templateKey,
  version: templateVersion,
  createDraft(): EcommerceSectionsDto {
    return {
      home: { title: '', text: '' },
      products: { title: '', text: '' },
      about: { enabled: false, title: '', text: '' },
      contact: { enabled: false, title: '', text: '', email: '', phone: '', address: '', hours: '' },
      faq: { enabled: false, title: '', items: [] },
    };
  },
} as const;

export function normalizeEcommerceStoreInput(dto: CreateEcommerceStoreDto) {
  const fields: Record<string, string> = {};
  let defaultLocale = dto.defaultLocale;
  let timeZone = dto.timeZone;
  const baseCurrency = dto.baseCurrency.toUpperCase();

  try {
    [defaultLocale] = Intl.getCanonicalLocales(dto.defaultLocale);
    if (!defaultLocale || defaultLocale.length > 16 || !Intl.DateTimeFormat.supportedLocalesOf(defaultLocale).length) {
      fields.defaultLocale = 'business:ecommerce.invalid_locale';
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    fields.defaultLocale = 'business:ecommerce.invalid_locale';
  }

  if (!currencies.has(baseCurrency)) {
    fields.baseCurrency = 'business:ecommerce.invalid_currency';
  }

  try {
    timeZone = new Intl.DateTimeFormat('en', { timeZone: dto.timeZone }).resolvedOptions().timeZone;
    if (!/^[A-Za-z][A-Za-z_+0-9/-]*$/.test(timeZone) || timeZone.length > 64) {
      fields.timeZone = 'business:ecommerce.invalid_time_zone';
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    fields.timeZone = 'business:ecommerce.invalid_time_zone';
  }

  if (Object.keys(fields).length) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', fields);
  return { displayName: dto.displayName, defaultLocale, baseCurrency, timeZone, templateKey: dto.templateKey };
}

export function normalizeDraftSections(sections: EcommerceSectionsDto): EcommerceSectionsDto {
  const email = sections.contact.email.trim();
  const phone = sections.contact.phone.trim();
  const fields: Record<string, string> = {};
  if (email && !isEmail(email)) fields['sections.contact.email'] = 'business:ecommerce.invalid_email';
  if (phone && (!/^\+?[0-9 ()-]+$/.test(phone) || !/^[0-9]{5,15}$/.test(phone.replace(/\D/g, '')))) {
    fields['sections.contact.phone'] = 'business:ecommerce.invalid_phone';
  }
  const seen = new Set<string>();
  const items = sections.faq.items.map(({ id, question, answer }, index) => {
    const itemId = id.toLowerCase();
    if (seen.has(itemId)) fields[`sections.faq.items.${index}.id`] = 'business:ecommerce.faq_duplicate_id';
    seen.add(itemId);
    return { id: itemId, question, answer };
  });
  if (Object.keys(fields).length) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', fields);
  return { ...sections, contact: { ...sections.contact, email, phone }, faq: { ...sections.faq, items } };
}
