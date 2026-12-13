import { describe, expect, it } from 'vitest';
import { catalogAttributeLabel } from './catalog-attribute-label.js';

describe('published attribute labels', () => {
  it('localizes the decimal separator and preserves quantity precision', () => {
    expect(catalogAttributeLabel('es-CL')('quantity', '1.25 L')).toBe('1,25 L');
    expect(catalogAttributeLabel('en-US')('quantity', '1.25 L')).toBe('1.25 L');
    expect(catalogAttributeLabel('es-CL')('quantity', '1.000001 kg')).toBe('1,000001 kg');
  });

  it('leaves editorial terms literal even when they match the quantity syntax', () => {
    expect(catalogAttributeLabel('es-CL')('term', '1.25 L')).toBe('1.25 L');
  });
});
