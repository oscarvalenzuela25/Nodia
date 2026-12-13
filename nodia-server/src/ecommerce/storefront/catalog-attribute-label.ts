import type { CatalogAttributeKind } from './storefront-catalog.types.js';

const canonicalQuantity = /^(\d+(?:\.\d{1,6})?) (kg|g|mL|L|un)$/u;

export function catalogAttributeLabel(locale: string) {
  let numberFormat: Intl.NumberFormat | undefined;
  return (kind: CatalogAttributeKind, label: string): string => {
    if (kind === 'term') return label;
    const quantity = canonicalQuantity.exec(label);
    if (!quantity) throw new Error('Invalid published quantity label');
    numberFormat ??= new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
    return numberFormat.format(Number(quantity[1])) + ' ' + quantity[2];
  };
}
