import { isEmail } from 'class-validator';
import type { EcommerceStoreSettingsDto } from './dto/ecommerce-store-admin.dto.js';
import type { CreateEcommerceStoreDto } from './dto/ecommerce-create-store.dto.js';
import { type EcommerceSectionsDto, templateKey, templateVersion } from './dto/ecommerce-content.dto.js';
import { ecommerceError } from './ecommerce-errors.js';
import type { EcommerceStore } from './entities/ecommerce-store.entity.js';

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

function normalizeLocale(value: string): string | undefined {
  try {
    const [locale] = Intl.getCanonicalLocales(value);
    if (locale && locale.length <= 16 && Intl.DateTimeFormat.supportedLocalesOf(locale).length) return locale;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return undefined;
}

function normalizeTimeZone(value: string): string | undefined {
  try {
    const timeZone = new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
    if (/^[A-Za-z][A-Za-z_+0-9/-]*$/.test(timeZone) && timeZone.length <= 64) return timeZone;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return undefined;
}

export function normalizeEcommerceStoreInput(dto: CreateEcommerceStoreDto) {
  const fields: Record<string, string> = {};
  const defaultLocale = normalizeLocale(dto.defaultLocale);
  const timeZone = normalizeTimeZone(dto.timeZone);
  const baseCurrency = dto.baseCurrency.toUpperCase();
  if (defaultLocale === undefined) fields.defaultLocale = 'business:ecommerce.invalid_locale';
  if (!currencies.has(baseCurrency)) fields.baseCurrency = 'business:ecommerce.invalid_currency';
  if (timeZone === undefined) fields.timeZone = 'business:ecommerce.invalid_time_zone';
  if (!defaultLocale || !timeZone || Object.keys(fields).length) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', fields);
  }
  return { displayName: dto.displayName, defaultLocale, baseCurrency, timeZone, templateKey: dto.templateKey };
}

export function normalizeEcommerceStoreSettings(settings: EcommerceStoreSettingsDto): EcommerceStoreSettingsDto {
  const { displayName, defaultLocale, timeZone, templateKey } = settings;
  if ([displayName, defaultLocale, timeZone, templateKey].every(field => field === undefined)) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', { changes: 'business:ecommerce.invalid_input' });
  }
  const fields: Record<string, string> = {};
  const locale = defaultLocale === undefined ? undefined : normalizeLocale(defaultLocale);
  const zone = timeZone === undefined ? undefined : normalizeTimeZone(timeZone);
  if (defaultLocale !== undefined && !locale) fields['changes.defaultLocale'] = 'business:ecommerce.invalid_locale';
  if (timeZone !== undefined && !zone) fields['changes.timeZone'] = 'business:ecommerce.invalid_time_zone';
  if (Object.keys(fields).length) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', fields);
  return { displayName, defaultLocale: locale, timeZone: zone, templateKey };
}

export function requireEcommerceStorePublicSettings(store: EcommerceStore): asserts store is EcommerceStore & {
  default_locale: string;
  base_currency: string;
  time_zone: string;
  template_key: typeof templateKey;
  template_version: typeof templateVersion;
} {
  const { default_locale: locale, base_currency: currency, time_zone: timeZone } = store;
  if (!locale || !normalizeLocale(locale) || !currency || !currencies.has(currency)
      || !timeZone || !normalizeTimeZone(timeZone)) {
    throw ecommerceError(409, 'STORE_NOT_CONFIGURED', 'store_not_configured');
  }
  if (store.template_key !== ecommerceTemplate.key || store.template_version !== ecommerceTemplate.version) {
    throw ecommerceError(409, 'UNSUPPORTED_TEMPLATE', 'unsupported_template');
  }
}

export function isEcommerceContactPhone(phone: string): boolean {
  return phone === '' || (/^\+?[0-9 ()-]+$/.test(phone) && /^[0-9]{5,15}$/.test(phone.replace(/\D/g, '')));
}

export function normalizeDraftSections(sections: EcommerceSectionsDto): EcommerceSectionsDto {
  const email = sections.contact.email.trim();
  const phone = sections.contact.phone.trim();
  const fields: Record<string, string> = {};
  if (email && !isEmail(email)) fields['sections.contact.email'] = 'business:ecommerce.invalid_email';
  if (!isEcommerceContactPhone(phone)) {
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
