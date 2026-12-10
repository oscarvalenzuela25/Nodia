import { describe, expect, it } from 'vitest';
import { normalizeStorefrontHost } from './storefront-host.js';
import { parseStorefrontPublication } from './storefront-projection.js';

const home = { title: 'Bienvenidos', text: 'Compra en tu barrio.' };
const products = { title: 'Productos', text: '' };
const publication = {
  displayName: 'Almacén Naranjo',
  locale: 'es-CL',
  currency: 'CLP',
  timeZone: 'America/Santiago',
  templateKey: 'standard',
  templateVersion: 1,
  theme: { background: '#fffafa', accent: '#995312' },
  content: { home, products, about: null },
};

describe('storefront host', () => {
  it.each([
    ['A.ECOMMERCE.TEST.', 'a.ecommerce.test'],
    ['xn--caf-dma.example', 'xn--caf-dma.example'],
  ])('uses the canonical DNS name for %s', (host, canonical) => {
    expect(normalizeStorefrontHost(host)).toBe(canonical);
  });

  it.each([
    ['a.ecommerce.test:443'], ['a.ecommerce.test,b.ecommerce.test'], ['a.ecommerce.test..'],
    [' a.ecommerce.test'], ['https://a.ecommerce.test/'], ['a_ecommerce.test'], ['xn--a.example'],
    ['127.0.0.1'], ['0x7f.0x1'], ['[::1]'], ['-a.ecommerce.test'], ['a.ecommerce.test\n'],
    [['a.ecommerce.test', 'b.ecommerce.test']], [`${'a'.repeat(64)}.test`],
  ])('rejects an ambiguous or malformed host %j', (host) => {
    expect(normalizeStorefrontHost(host)).toBeNull();
  });
});

describe('published storefront projection', () => {
  it('retains only the storefront allowlist at every level', () => {
    expect(parseStorefrontPublication({
      ...publication,
      businessId: 'private business scope',
      theme: { ...publication.theme, privateSetting: true },
      content: {
        ...publication.content,
        home: { ...home, internalNotes: 'draft' },
        contact: { email: 'private@example.invalid' },
      },
    })).toEqual(publication);
  });

  it.each([
    { templateVersion: 2 },
    { locale: 'ecommerce' },
    { currency: 'ABC' },
    { timeZone: '+01:00' },
    { displayName: '   ' },
    { theme: { ...publication.theme, accent: 'url(https://example.invalid)' } },
    { content: { home, products } },
    { content: { home, products, about: { title: '', text: 'Hidden content' } } },
    { content: { home: { ...home, text: 'a'.repeat(4001) }, products, about: null } },
  ])('rejects an invalid projection %j', (changes) => {
    expect(parseStorefrontPublication({ ...publication, ...changes })).toBeNull();
  });
});
