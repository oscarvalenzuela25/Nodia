import { isCatalogId } from '../../common/dto/catalog-id.dto.js';

export type CatalogTransferFormat = 'nodia_catalog_v1' | 'shopify_products_v1';

export interface TransferIssue {
  code: string;
  field?: string;
  line?: number;
}

export interface TransferOption {
  name: string;
  value: string;
}

export interface TransferVariant {
  key: string;
  line: number;
  productId?: string;
  skuCode?: string;
  options: TransferOption[];
  active: boolean;
  weightGrams?: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  commercial?: { price?: string; cost?: string; barcode?: string; stock?: string };
}

export interface TransferGroup {
  key: string;
  lines: number[];
  slug: string;
  title: string;
  summary?: string;
  descriptionMarkdown?: string;
  seoTitle?: string;
  seoDescription?: string;
  currency: string;
  sourceCurrency?: string;
  listingVersion?: string;
  variants: TransferVariant[];
  mediaRefs: string[];
  issues: TransferIssue[];
  warnings: TransferIssue[];
}

export type CatalogExportListing = Pick<TransferGroup, 'key' | 'slug' | 'title' | 'currency' | 'mediaRefs' | 'listingVersion'> & {
  summary?: string | null;
  descriptionMarkdown?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

export type CatalogExportVariant = Pick<TransferVariant, 'key' | 'productId' | 'options' | 'active'> & {
  skuCode?: string | null;
  weightGrams?: number | null;
  lengthMm?: number | null;
  widthMm?: number | null;
  heightMm?: number | null;
};

type TransferMetadata = Pick<TransferGroup,
  'slug' | 'title' | 'summary' | 'descriptionMarkdown' | 'seoTitle' | 'seoDescription' | 'currency' | 'listingVersion'>;

export interface CatalogTransferRecord {
  key: string;
  metadata: Partial<TransferMetadata>;
  variant?: TransferVariant;
  media: string[];
}

const singleLine = /^[^\p{Cc}\p{Cs}]*$/u;
const multiline = /^(?:[^\p{Cc}\p{Cs}]|\t|\n)*$/u;
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const maxTransferOptions = 3;
export const maxTransferMediaRefs = 30;
export const invalidTransferRowPrefix = 'invalid-row:';

export function normalizeTransferLabel(value: string): string {
  return value.normalize('NFC').toLowerCase().normalize('NFC');
}

export class CatalogTransferRow {
  readonly issues: TransferIssue[] = [];
  readonly warnings: TransferIssue[] = [];

  constructor(readonly line: number, readonly read: (field: string) => string) {}

  issue(code: string, field: string): void {
    this.issues.push({ code, field, line: this.line });
  }

  warn(code: string, field: string): void {
    this.warnings.push({ code, field, line: this.line });
  }

  text(field: string, max: number, allowLines = false, content = this.read(field)): string | undefined {
    const value = content.normalize('NFC').trim();
    if (!value) return undefined;
    if ([...value].length > max || !(allowLines ? multiline : singleLine).test(value)) {
      this.issue('INVALID_FIELD', field);
      return undefined;
    }
    return value;
  }

  id(field: string): string | undefined {
    const value = this.read(field).trim();
    if (!value) return undefined;
    if (!isCatalogId(value)) {
      this.issue('INVALID_FIELD', field);
      return undefined;
    }
    return value;
  }

  positiveInt(field: string, invalid: 'error' | 'warning' = 'error'): number | undefined {
    const value = this.read(field).trim();
    if (!value) return undefined;
    if (/^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647) return Number(value);
    if (invalid === 'warning') this.warn('INVALID_FIELD', field);
    else this.issue('INVALID_FIELD', field);
    return undefined;
  }

  key(field: string): string {
    const value = this.text(field, 192);
    if (value && !value.startsWith(invalidTransferRowPrefix)) return value;
    this.issue('INVALID_IDENTITY', field);
    return invalidTransferRowPrefix + this.line;
  }

  slug(field: string): string | undefined {
    const value = this.text(field, 96)?.toLowerCase();
    if (!value || slugPattern.test(value)) return value;
    this.issue('INVALID_SLUG', field);
    return undefined;
  }

  optionPair(field: string, name: unknown, value: unknown): TransferOption | undefined {
    if (typeof name === 'string' && typeof value === 'string') {
      const cleanName = this.text(field, 120, false, name);
      const cleanValue = this.text(field, 120, false, value);
      if (cleanName && cleanValue) return { name: cleanName, value: cleanValue };
    }
    this.issue('INVALID_OPTION', field);
    return undefined;
  }

  mediaRef(field: string, raw: unknown, shopify = false): string | undefined {
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (value.length <= 2048 && value && singleLine.test(value)) {
      if (!shopify && /^nodia-media:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
        return value.toLowerCase();
      }
      if (!shopify && /^\/media\/[0-9a-f-]{36}\/[0-9a-f]{64}$/i.test(value)) return value;
      if (shopify && /^https?:\/\//i.test(value)) {
        try {
          const url = new URL(value);
          if (!url.username && !url.password) return value;
        } catch {
          this.warn('INVALID_MEDIA_REFERENCE', field);
          return undefined;
        }
      }
    }
    this.warn('INVALID_MEDIA_REFERENCE', field);
    return undefined;
  }
}
