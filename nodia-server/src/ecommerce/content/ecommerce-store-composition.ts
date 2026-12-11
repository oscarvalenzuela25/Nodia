import type { EcommerceAppearanceDto, EcommerceSectionsDto } from '../dto/ecommerce-content.dto.js';
import type { StorefrontImageDto, StorefrontPublicationDto } from '../dto/storefront-bootstrap.dto.js';

export const defaultStorefrontAppearance: Readonly<EcommerceAppearanceDto> = {
  background: '#fbfaf7',
  accent: '#424037',
  logoId: null,
  heroId: null,
};
export const brandImageFields = ['logoId', 'heroId'] as const;
export const brandImageIssue = 'business:ecommerce.brand_image_unavailable';
export const storefrontContentTooLarge = 'business:ecommerce.content_too_large';
const requiredContent = 'business:ecommerce.required_visible_content';

export function normalizeStorefrontAppearance(appearance: EcommerceAppearanceDto): EcommerceAppearanceDto {
  return {
    background: appearance.background.toLowerCase(),
    accent: appearance.accent.toLowerCase(),
    logoId: appearance.logoId?.toLowerCase() ?? null,
    heroId: appearance.heroId?.toLowerCase() ?? null,
  };
}

type StorefrontIdentity = Pick<StorefrontPublicationDto,
  'displayName' | 'locale' | 'currency' | 'timeZone' | 'templateKey' | 'templateVersion'>;

export function composeStorefrontContent(
  store: StorefrontIdentity,
  sections: EcommerceSectionsDto,
  appearance: EcommerceAppearanceDto,
  availableImages: ReadonlyMap<string, StorefrontImageDto>,
) {
  const issues: Record<string, string> = {};
  const spanish = store.locale.toLowerCase().startsWith('es');
  const requireText = (value: string, field: string) => {
    if (!value.trim()) issues[field] = requiredContent;
  };
  const textSection = (section: { title: string; text: string }, key: string, label: string) => {
    requireText(section.title, `sections.${key}.title`);
    return { title: section.title.trim() || label, text: section.text };
  };
  const home = textSection(sections.home, 'home', store.displayName);
  const products = textSection(sections.products, 'products', spanish ? 'Productos' : 'Products');

  const about = sections.about.enabled ? textSection(sections.about, 'about', spanish ? 'Nosotros' : 'About') : null;
  if (about) requireText(about.text, 'sections.about.text');
  const { enabled, title, text, email, phone, address, hours } = sections.contact;
  const contact = enabled
    ? { ...textSection({ title, text }, 'contact', spanish ? 'Contacto' : 'Contact'), email, phone, address, hours }
    : null;
  if (contact && ![text, email, phone, address, hours].some(value => value.trim())) requireText('', 'sections.contact.text');
  let faq: StorefrontPublicationDto['content']['faq'] = null;
  if (sections.faq.enabled) {
    requireText(sections.faq.title, 'sections.faq.title');
    if (!sections.faq.items.length) requireText('', 'sections.faq.items');
    const items = sections.faq.items.flatMap(({ question, answer }, index) => {
      requireText(question, `sections.faq.items.${index}.question`);
      requireText(answer, `sections.faq.items.${index}.answer`);
      return question.trim() && answer.trim() ? [{ question, answer }] : [];
    });
    faq = { title: sections.faq.title.trim() || (spanish ? 'Preguntas frecuentes' : 'Frequently asked questions'), items };
  }

  const image = (slot: typeof brandImageFields[number]) => {
    const id = appearance[slot];
    if (id === null) return null;
    const value = availableImages.get(id);
    if (!value) issues[`appearance.${slot}`] = brandImageIssue;
    return value ?? null;
  };
  const projection: StorefrontPublicationDto = {
    ...store,
    theme: { background: appearance.background, accent: appearance.accent, logo: image('logoId') },
    content: { home: { ...home, hero: image('heroId') }, products, about, contact, faq },
  };
  return { projection, issues };
}
