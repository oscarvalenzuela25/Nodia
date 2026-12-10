import { templateKey, templateVersion } from '../dto/ecommerce-content.dto.js';
import {
  storefrontColorPattern, storefrontTextMaxLength, storefrontTitleMaxLength,
  type StorefrontPublicationDto, type StorefrontTextSectionDto,
} from '../dto/storefront-bootstrap.dto.js';

const currencies = new Set(Intl.supportedValuesOf('currency'));
const displayNamePattern = /^[^\p{Cc}\p{Cs}]+$/u;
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

export function parseStorefrontPublication(value: unknown): StorefrontPublicationDto | null {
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

  return {
    displayName, locale, currency, timeZone, templateKey, templateVersion,
    theme: { background, accent },
    content: { home, products, about },
  };
}
