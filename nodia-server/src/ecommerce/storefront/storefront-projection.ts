import { isEmail } from 'class-validator';
import { PRODUCT_IMAGE_LIMITS } from '../../product-image/product-image-content.js';
import { maxEcommerceFaqItems, templateKey, templateVersion } from '../dto/ecommerce-content.dto.js';
import {
  storefrontColorPattern, storefrontCompositionVersion, storefrontImagePathPattern, storefrontTextMaxLength,
  storefrontTitleMaxLength, type StorefrontImageDto, type StorefrontPublicationDto, type StorefrontTextSectionDto,
} from '../dto/storefront-bootstrap.dto.js';
import { isEcommerceContactPhone } from '../ecommerce-template.js';
import { validMediaAlt } from '../media/ecommerce-media-policy.js';

export const STOREFRONT_COMPOSITION_HEADER = 'x-nodia-storefront-composition';

const currencies = new Set(Intl.supportedValuesOf('currency'));
const displayNamePattern = /^[^\p{Cc}\p{Cs}]+$/u;
const singleLinePattern = /^[^\p{Cc}\p{Cs}]*$/u;
const sectionTextPattern = /^(?:[^\p{Cc}\p{Cs}]|[\r\n\t])*$/u;
const timeZonePattern = /^[A-Za-z][A-Za-z_+0-9/-]*$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isPlainText(value: unknown, maxLength: number, pattern: RegExp): value is string {
  return typeof value === 'string' && value.length <= maxLength * 2
    && [...value].length <= maxLength && pattern.test(value);
}

function isThemeColor(value: unknown): value is string {
  return typeof value === 'string' && storefrontColorPattern.test(value);
}

function isLocale(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 16) return false;
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(value).length === 1;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return false;
  }
}

function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64 || !timeZonePattern.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return false;
  }
}

function parseTextSection(value: unknown): StorefrontTextSectionDto | null {
  if (!isObject(value)) return null;
  const { title, text } = value;
  if (
    !isPlainText(title, storefrontTitleMaxLength, sectionTextPattern) || !title.trim()
    || !isPlainText(text, storefrontTextMaxLength, sectionTextPattern)
  ) return null;
  return { title, text };
}

function isImageEdge(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= PRODUCT_IMAGE_LIMITS.outputEdge;
}

function parseImage(value: unknown): StorefrontImageDto | null {
  if (!isObject(value)) return null;
  const { path, altText, width, height } = value;
  if (typeof path !== 'string' || !storefrontImagePathPattern.test(path) || !validMediaAlt(altText) ||
      !isImageEdge(width) || !isImageEdge(height)) return null;
  return { path, altText, width, height };
}

type StorefrontContent = StorefrontPublicationDto['content'];

function parseContact(value: unknown): NonNullable<StorefrontContent['contact']> | null {
  if (!isObject(value)) return null;
  const section = parseTextSection(value);
  const { email, phone, address, hours } = value;
  if (!section ||
      !isPlainText(email, 254, singleLinePattern) || (email !== '' && !isEmail(email)) ||
      !isPlainText(phone, 40, singleLinePattern) || !isEcommerceContactPhone(phone) ||
      !isPlainText(address, 250, sectionTextPattern) || !isPlainText(hours, 250, sectionTextPattern)) {
    return null;
  }
  return { ...section, email, phone, address, hours };
}

function parseFaq(value: unknown): NonNullable<StorefrontContent['faq']> | null {
  if (!isObject(value)) return null;
  const { title, items } = value;
  if (!isPlainText(title, storefrontTitleMaxLength, sectionTextPattern) || !title.trim() ||
      !Array.isArray(items) || items.length > maxEcommerceFaqItems) return null;
  const resolved: NonNullable<StorefrontContent['faq']>['items'] = [];
  for (const item of items as unknown[]) {
    if (!isObject(item) || !isPlainText(item.question, 200, sectionTextPattern) || !item.question.trim() ||
        !isPlainText(item.answer, 2000, sectionTextPattern) || !item.answer.trim()) return null;
    resolved.push({ question: item.question, answer: item.answer });
  }
  return { title, items: resolved };
}

function parseOptional<T>(value: unknown, parse: (input: unknown) => T | null): T | null | undefined {
  if (value === null || value === undefined) return null;
  return parse(value) ?? undefined;
}

export function parseStorefrontPublication(value: unknown, includeComposition = true): StorefrontPublicationDto | null {
  if (!isObject(value)) return null;
  const { displayName, locale, currency, timeZone, theme, content } = value;
  if (
    value.templateKey !== templateKey || value.templateVersion !== templateVersion
    || !isPlainText(displayName, storefrontTitleMaxLength, displayNamePattern) || !displayName.trim()
    || !isLocale(locale) || typeof currency !== 'string' || !currencies.has(currency) || !isTimeZone(timeZone)
    || !isObject(theme) || !isObject(content)
  ) return null;

  const { background, accent } = theme;
  if (!isThemeColor(background) || !isThemeColor(accent)) return null;
  const home = parseTextSection(content.home);
  const products = parseTextSection(content.products);
  const about = parseTextSection(content.about);
  if (!home || !products || (content.about !== null && !about)) return null;

  const base: StorefrontPublicationDto = {
    displayName, locale, currency, timeZone, templateKey, templateVersion,
    theme: { background, accent },
    content: { home, products, about },
  };

  // Only an explicitly published new composition can make these extra fields public.
  if (value.compositionVersion === undefined || !includeComposition) return base;
  if (value.compositionVersion !== storefrontCompositionVersion || !isObject(content.home)) return null;
  const logo = parseOptional(theme.logo, parseImage);
  const hero = parseOptional(content.home.hero, parseImage);
  const contact = parseOptional(content.contact, parseContact);
  const faq = parseOptional(content.faq, parseFaq);
  if (logo === undefined || hero === undefined || contact === undefined || faq === undefined) return null;
  return { ...base, theme: { ...base.theme, logo }, content: { home: { ...home, hero }, products, about, contact, faq } };
}
