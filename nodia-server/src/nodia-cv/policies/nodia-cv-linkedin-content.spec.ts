import { describe, expect, it } from 'vitest';
import type { ReplaceNodiaCvLinkedInContent } from '../types/nodia-cv-linkedin-content.types.js';
import { replaceLinkedInVariants } from './nodia-cv-linkedin-content.js';

const sample: ReplaceNodiaCvLinkedInContent = {
  expected_revision: 0,
  expected_profile_revision: 5,
  variants: { es: { headline: '  Ingeniería de software ', about: ' Primera\r\n\rsegunda  ' } },
  reviewed_languages: [],
};

describe('replaceLinkedInVariants', () => {
  it('normalizes text and tracks review independently of future profile changes', () => {
    const first = replaceLinkedInVariants({
      ...sample, variants: { ...sample.variants, en: { headline: '', about: '' } },
    }, {}, 5);
    expect(first).toEqual({
      es: { headline: 'Ingeniería de software', about: 'Primera\n\nsegunda', reviewed_profile_revision: 5 },
      en: { headline: '', about: '', reviewed_profile_revision: null },
    });
    expect(replaceLinkedInVariants(sample, first, 6)).toEqual({ es: first.es });
    expect(replaceLinkedInVariants({ ...sample, reviewed_languages: ['es'] }, first, 6)).toEqual({
      es: { ...first.es, reviewed_profile_revision: 6 },
    });
  });

  it('counts code points and includes the link in the length of copied text', () => {
    const about_link = { label: 'Portafolio', url: 'https://example.invalid/' };
    const copyOverhead = about_link.label.length + about_link.url.length + 4;
    const item = {
      headline: '🚀'.repeat(220),
      about: 'á'.repeat(2600 - copyOverhead),
      about_link,
    };
    const input = { ...sample, variants: { es: item } };
    expect(replaceLinkedInVariants(input, {}, 5).es?.headline).toBe(item.headline);
    expect(() => replaceLinkedInVariants({
      ...input, variants: { es: { ...item, about: item.about + 'á' } },
    }, {}, 5)).toThrow('nodiaCv:invalid_linkedin_content');
  });

  it.each(['https://example.invalid/\t', 'https:///example.invalid', 'javascript:alert(1)', 'https://user@example.invalid/'])(
    'rejects a link with an unsupported scheme, missing authority, controls or credentials',
    url => {
      expect(() => replaceLinkedInVariants({
        ...sample,
        variants: { es: { headline: '', about: '', about_link: { label: 'Portfolio', url } } },
      }, {}, 5)).toThrow('nodiaCv:invalid_linkedin_content');
    },
  );

  it('rejects lines and storage-invalid text in single-line fields', () => {
    for (const headline of ['Uno\u2028Dos', 'Uno\nDos', 'Uno\u0000Dos', 'Uno\uD800Dos']) {
      expect(() => replaceLinkedInVariants({
        ...sample, variants: { es: { headline, about: '' } },
      }, {}, 5)).toThrow('nodiaCv:invalid_linkedin_content');
    }
  });
});
