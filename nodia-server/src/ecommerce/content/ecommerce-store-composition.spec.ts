import { describe, expect, it } from 'vitest';
import { ecommerceTemplate } from '../ecommerce-template.js';
import { composeStorefrontContent, defaultStorefrontAppearance } from './ecommerce-store-composition.js';

const store = {
  displayName: 'Almacén Naranjo',
  locale: 'es-CL',
  currency: 'CLP',
  timeZone: 'America/Santiago',
  templateKey: 'standard',
  templateVersion: 1,
} as const;

const photoId = '35dc9498-41ed-4a79-88e8-f88c17ec428f';
const photo = { path: '/media/' + photoId + '/' + 'a'.repeat(64), altText: 'Pan local', width: 300, height: 190 };

describe('storefront composition from a saved draft', () => {
  it('identifies missing titles in a preview and keeps switched-off content private', () => {
    const draft = ecommerceTemplate.createDraft();
    draft.about.text = 'Texto interno pendiente';
    draft.contact.email = 'editor@example.invalid';
    draft.faq.items.push({ id: photoId, question: 'Privado', answer: 'Texto guardado' });

    const result = composeStorefrontContent(store, draft, defaultStorefrontAppearance, new Map());

    expect(result.issues).toEqual({
      'sections.home.title': 'business:ecommerce.required_visible_content',
      'sections.products.title': 'business:ecommerce.required_visible_content',
    });
    expect(result.projection.content).toEqual({
      home: { title: 'Almacén Naranjo', text: '', hero: null },
      products: { title: 'Productos', text: '' },
      about: null, contact: null, faq: null,
    });
    expect(draft.contact.email).toBe('editor@example.invalid');
  });

  it('emits only the visitor FAQ fields and public derivative metadata', () => {
    const draft = ecommerceTemplate.createDraft();
    draft.home.title = 'Bienvenida';
    draft.products.title = 'Catálogo';
    draft.faq = { enabled: true, title: 'Preguntas', items: [{ id: photoId, question: '¿Dónde?', answer: 'En Santiago.' }] };
    const result = composeStorefrontContent(store, draft, {
      ...defaultStorefrontAppearance, heroId: photoId,
    }, new Map([[photoId, photo]]));
    expect(result.issues).toEqual({});
    expect(result.projection.content.faq).toEqual({ title: 'Preguntas', items: [{ question: '¿Dónde?', answer: 'En Santiago.' }] });
    expect(result.projection.content.home.hero).toEqual(photo);
  });

  it('reports the unavailable logo and incomplete enabled sections before publication', () => {
    const draft = ecommerceTemplate.createDraft();
    draft.home.title = 'Bienvenida';
    draft.products.title = 'Catálogo';
    draft.contact.enabled = true;
    draft.faq = { enabled: true, title: 'Preguntas', items: [{ id: photoId, question: '?', answer: '  ' }] };
    const result = composeStorefrontContent(store, draft, {
      ...defaultStorefrontAppearance, logoId: photoId,
    }, new Map());
    expect(result.issues).toEqual({
      'appearance.logoId': 'business:ecommerce.brand_image_unavailable',
      'sections.contact.title': 'business:ecommerce.required_visible_content',
      'sections.contact.text': 'business:ecommerce.required_visible_content',
      'sections.faq.items.0.answer': 'business:ecommerce.required_visible_content',
    });
    expect(result.projection.theme.logo).toBeNull();
    expect(result.projection.content.faq?.items).toEqual([]);
  });
});
