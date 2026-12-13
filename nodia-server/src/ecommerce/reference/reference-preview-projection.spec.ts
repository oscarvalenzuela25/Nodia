import { describe, expect, it } from 'vitest';
import { projectReferencePreview } from './reference-preview-projection.js';

const listingId = '63170cfe-8491-4f84-b876-55325772cddf';
const imageId = '4add1052-aa2e-4667-b657-77d2f584e39a';
const digest = 'a'.repeat(64);
const publication = {
  displayName: 'Vitrina privada', locale: 'es-CL', currency: 'CLP', timeZone: 'America/Santiago',
  templateKey: 'standard', templateVersion: 1,
  theme: { background: '#fffaf3', accent: '#933e27', objectKey: 'private-settings' },
  content: {
    home: { title: 'Portada', text: 'Presentación de prueba' },
    products: { title: 'Productos', text: '' },
    about: null,
  },
  credentials: 'never projected',
};

const listing = {
  id: listingId, title: 'Ficha disponible', summary: null, price: '0',
  cover: { path: `/media/${imageId}/${digest}`, storageKey: 'private-derivative' },
  productId: 'never projected',
};

describe('reference storefront projection', () => {
  it('projects only presentation data and retains zero prices', () => {
    expect(projectReferencePreview('2:1:2', publication, [listing])).toEqual({
      revision: '2:1:2', name: publication.displayName, description: publication.content.home.text,
      locale: publication.locale, theme: { background: '#fffaf3', accent: '#933e27' },
      products: [{ id: listingId, title: listing.title, description: '', price: 0, image: { id: imageId, digest } }],
      hasMore: false,
    });
  });

  it('discloses the preview page size without publishing the overflow', () => {
    const preview = projectReferencePreview('2:1:2', publication, Array.from({ length: 25 }, () => listing));
    expect(preview.products).toHaveLength(24);
    expect(preview.hasMore).toBe(true);
  });

  it.each([
    { price: 'NaN' }, { price: '' }, { price: '-1' }, { price: '2147483648' },
    { cover: { path: 'https://media.invalid/object.jpg' } },
  ])('rejects malformed catalogue values', (changes) => {
    expect(() => projectReferencePreview('2:1:2', publication, [{ ...listing, ...changes }])).toThrow();
  });
});
