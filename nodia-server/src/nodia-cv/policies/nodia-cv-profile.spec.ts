import {
  BadRequestException,
  HttpException,
  ValidationPipe,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreateNodiaCvProfileDto } from '../dto/nodia-cv-profile.dto.js';
import { readNodiaCvProfile, withNodiaCvEntryIds } from './nodia-cv-profile.js';
import { cvProfileForLanguage, cvProfileLanguages } from './nodia-cv-profile-locales.js';

const key = 'bbdc205f-8c03-49fb-9739-a4dbe61e0645';
const experience = '7841784a-42a4-4462-91cc-258ec32d79d4';
const other = '586e93a3-782e-4729-9195-ea04d28f5c6c';
const sample = {
  profile_name: '  Ingeniería ',
  full_name: 'Elena Muñoz',
  experiences: [
    {
      company: 'Taller Norte',
      position: 'Desarrolladora',
      start_month: '2024-04',
      end_month: '2026-02',
      technologies: [' C++ ', 'C#'],
    },
  ],
};

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

async function parse(profile: unknown): Promise<CreateNodiaCvProfileDto> {
  return pipe.transform(
    { request_key: key, profile },
    {
      metatype: CreateNodiaCvProfileDto,
      type: 'body',
    },
  );
}

describe('Nodia CV profile normalization and identity', () => {
  it('keeps precise dates, normalizes equivalents, and preserves source ordering', async () => {
    const a = readNodiaCvProfile((await parse(sample)).profile);
    const b = readNodiaCvProfile(
      (
        await parse({
          full_name: 'Elena Muñoz',
          profile_name: 'Ingeniería',
          contact: {},
          main_stack: [],
          experiences: [
            {
              technologies: ['C++', 'C#'],
              end_month: '2026-02',
              start_month: '2024-04',
              position: 'Desarrolladora',
              company: 'Taller Norte',
              highlights: [],
            },
          ],
        })
      ).profile,
    );
    expect(a.requestHash).toBe(b.requestHash);
    expect(a.profile.data.experiences[0]).toMatchObject({
      start_month: '2024-04',
      end_month: '2026-02',
      technologies: ['C++', 'C#'],
    });
  });

  it.each([
    {
      ...sample,
      experiences: [{ ...sample.experiences[0], start_month: '2025-13' }],
    },
    {
      ...sample,
      experiences: [{ ...sample.experiences[0], end_month: '2025-01-01' }],
    },
    {
      ...sample,
      experiences: [{ ...sample.experiences[0], owner_user_id: '42' }],
    },
    {
      ...sample,
      contact: { linkedin_url: 'https://user:secret@example.com/profile' },
    },
    { ...sample, full_name: 'Elena\u0000' },
    { ...sample, full_name: '\uD800' },
    { ...sample, full_name: '   ' },
    { ...sample, contact: null },
    { ...sample, contact: { whatsapp_enabled: 'true' } },
    { ...sample, contact: { whatsapp_enabled: null } },
    { ...sample, include_main_stack: 'false' },
    { ...sample, contact: { include_github_url: null } },
    { ...sample, contact: { include_portfolio_url: 1 } },
    { ...sample, experiences: [{ ...sample.experiences[0], include_technologies: 'false' }] },
    { ...sample, translations: { en: { projects: [{ name: 'Example', include_technologies: null }] } } },
    { ...sample, experiences: [sample.experiences] },
    { ...sample, languages: Array(26).fill({ language: 'Inglés' }) },
    { ...sample, work_references: [{ full_name: 'Referencia' }] },
    {
      ...sample,
      work_references: [{ full_name: 'Referencia', phone: 'Tel. 2125550110' }],
    },
    {
      ...sample,
      work_references: [{ full_name: 'Referencia', phone: '+(123)' }],
    },
    {
      ...sample,
      work_references: [{
        full_name: 'Referencia',
        phone: '2125550110',
        include_in_general_cv: 'false',
      }],
    },
  ])(
    'rejects malformed or unauthorized input before normalization',
    async (input) => {
      await expect(parse(input)).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([
    {
      ...sample,
      experiences: [{ ...sample.experiences[0], status: 'current' }],
    },
    {
      ...sample,
      projects: [
        { name: 'Demo', start_month: '2026-01', end_month: '2025-12' },
      ],
    },
    {
      ...sample,
      education: [
        {
          title: 'Ingeniería',
          institution: 'Escuela',
          start_year: '2026',
          end_year: '2025',
        },
      ],
    },
  ])('rejects inconsistent date ranges', async (input) => {
    const validated = await parse(input);
    expect(() => readNodiaCvProfile(validated.profile)).toThrow(HttpException);
  });

  it('caps the aggregate by UTF-8 byte length as well as collection sizes', async () => {
    const validated = await parse({
      ...sample,
      languages: Array.from({ length: 25 }, () => ({
        language: 'Español',
        usage: 'ñ'.repeat(4000),
      })),
    });
    expect(() => readNodiaCvProfile(validated.profile)).toThrow(
      'profile_too_large',
    );
  });

  it('adds fresh IDs for a new profile and accepts only owned, unique IDs on edits', async () => {
    const input = readNodiaCvProfile((await parse(sample)).profile).profile
      .data;
    const first = withNodiaCvEntryIds(input, undefined, () => experience);
    const copy = withNodiaCvEntryIds(input, undefined, () => other);
    const existing = { ...input.experiences[0], id: experience };
    const edit = { ...input, experiences: [input.experiences[0], existing] };

    expect(copy.experiences[0].id).not.toBe(first.experiences[0].id);
    expect(
      withNodiaCvEntryIds(edit, first, () => other).experiences.map(
        ({ id }) => id,
      ),
    ).toEqual([other, experience]);
    expect(() => withNodiaCvEntryIds(edit, copy)).toThrow(
      'invalid_profile_entry',
    );
    expect(() => withNodiaCvEntryIds(edit)).toThrow('invalid_profile_entry');
    expect(() =>
      withNodiaCvEntryIds(
        { ...input, experiences: [existing, existing] },
        first,
      ),
    ).toThrow('invalid_profile_entry');
  });

  it('normalizes references without changing old create hashes or opting contacts in', async () => {
    const normalize = async (profile: unknown) =>
      readNodiaCvProfile((await parse(profile)).profile);
    const empty = await normalize({ ...sample, work_references: [] });
    expect(empty.requestHash).toBe((await normalize(sample)).requestHash);
    expect(empty.profile.data).not.toHaveProperty('work_references');

    const reference = { full_name: ' Referencia de prueba ', phone: ' +1 (212) 555-0111 ' };
    const { requestHash, profile: first } = await normalize({
      ...sample,
      work_references: [reference],
    });
    expect(first.data.work_references).toEqual([{
      full_name: 'Referencia de prueba',
      phone: '+1 (212) 555-0111',
      include_in_general_cv: false,
    }]);
    const explicitPrivate = await normalize({
      ...sample,
      work_references: [{ ...reference, include_in_general_cv: false }],
    });
    expect(explicitPrivate.requestHash).toBe(requestHash);

    const previous = withNodiaCvEntryIds(first.data, undefined, () => other);
    const edited = await normalize({
      ...sample,
      work_references: [{ ...reference, id: other, include_in_general_cv: true }],
    });
    expect(withNodiaCvEntryIds(edited.profile.data, previous).work_references)
      .toEqual([{ ...first.data.work_references![0], id: other, include_in_general_cv: true }]);
    expect(() => withNodiaCvEntryIds(edited.profile.data)).toThrow('invalid_profile_entry');
  });

  it('preserves legacy phones and request identity when WhatsApp is off', async () => {
    const contact = { phone: 'Fono 222-5555, anexo 11' };
    const legacy = readNodiaCvProfile((await parse({ ...sample, contact })).profile);
    const disabled = readNodiaCvProfile((await parse({
      ...sample, contact: { ...contact, whatsapp_enabled: false },
    })).profile);
    expect(disabled.profile.data.contact).toEqual(contact);
    expect(disabled.requestHash).toBe(legacy.requestHash);
  });

  it.each([undefined, '2025550111', '+1 123 456 7890', '+1 202 555 0111 ext. 2'])(
    'requires an international number for WhatsApp in a locale: %s',
    async (phone) => {
      const validated = await parse({
        ...sample, translations: { en: { contact: { phone, whatsapp_enabled: true } } },
      });
      expect(() => readNodiaCvProfile(validated.profile)).toThrow(
        expect.objectContaining({ response: {
          message: 'nodiaCv:invalid_whatsapp_phone', field: 'translations.en.contact.phone',
        } }),
      );
    },
  );
});

it('stores presentation choices alongside the original profile values per language', async () => {
  const contact = {
    github_url: 'https://github.com/cv-example',
    portfolio_url: 'https://example.test/cv',
    include_github_url: false,
    include_portfolio_url: false,
  };
  const { profile } = readNodiaCvProfile((await parse({
    ...sample,
    include_main_stack: false,
    main_stack: ['Docker'],
    contact,
    experiences: [{ ...sample.experiences[0], include_technologies: false }],
    translations: { en: {
      main_stack: ['TypeScript'],
      projects: [{ name: 'Technical project', technologies: ['Kubernetes'], include_technologies: false }],
    } },
  })).profile);
  const data = withNodiaCvEntryIds(profile.data, undefined, () => experience);
  expect(data).toMatchObject({
    include_main_stack: false,
    main_stack: ['Docker'],
    contact,
    experiences: [{ technologies: ['C++', 'C#'], include_technologies: false }],
  });
  expect(data.translations?.en).toMatchObject({
    main_stack: ['TypeScript'],
    projects: [{ technologies: ['Kubernetes'], include_technologies: false }],
  });
  expect(data.translations?.en).not.toHaveProperty('include_main_stack');
});

it('keeps saved inclusion choices when an older client edits the profile', async () => {
  const previous = withNodiaCvEntryIds(readNodiaCvProfile((await parse({
    ...sample, include_main_stack: false,
    contact: { include_github_url: false, include_portfolio_url: false },
    experiences: [{ ...sample.experiences[0], include_technologies: false }],
    translations: { en: { include_main_stack: false, projects: [{ name: 'Project', include_technologies: false }] } },
  })).profile).profile.data, undefined, () => experience);
  const legacy = await parse({
    ...sample, summary: 'Actualización desde una pestaña anterior',
    contact: { location: 'Chile' },
    experiences: [{ ...sample.experiences[0], id: previous.experiences[0].id }],
    translations: { en: { summary: 'New summary', projects: [{ name: 'Project', id: previous.translations?.en?.projects[0].id }] } },
  });
  const updated = withNodiaCvEntryIds(readNodiaCvProfile(legacy.profile).profile.data, previous);
  expect(updated).toMatchObject({
    include_main_stack: false,
    summary: 'Actualización desde una pestaña anterior',
    contact: { location: 'Chile', include_github_url: false, include_portfolio_url: false },
    experiences: [{ include_technologies: false }],
    translations: { en: { include_main_stack: false, projects: [{ include_technologies: false }] } },
  });
  const explicitlyEnabled = await parse({
    ...legacy.profile, include_main_stack: true,
    contact: { ...legacy.profile.contact, include_github_url: true },
    experiences: [{ ...legacy.profile.experiences?.[0], include_technologies: true }],
  });
  const reenabled = withNodiaCvEntryIds(readNodiaCvProfile(explicitlyEnabled.profile).profile.data, updated);
  expect(reenabled).toMatchObject({
    include_main_stack: true,
    contact: { include_github_url: true, include_portfolio_url: false },
    experiences: [{ include_technologies: true }],
  });
});

it('validates and keeps both language variants by locale when the primary locale changes', async () => {
  const valid = await parse({
    ...sample,
    summary: 'Resumen original',
    contact: { phone: '+1 202 555 0111' },
    translations: { en: {
      contact: { phone: '+1 (212) 555-0111', whatsapp_enabled: true },
      experiences: [{ company: 'North Workshop', position: 'Developer' }],
    } },
  });
  const ids = [experience, other];
  const data = withNodiaCvEntryIds(readNodiaCvProfile(valid.profile).profile.data, undefined, () => ids.shift()!);
  const detail = {
    ...data, id: key, revision: 1, schema_version: 1, created_at: new Date(0), updated_at: new Date(0),
    profile_name: 'Ingeniería', full_name: 'Elena Muñoz',
  };
  expect(cvProfileLanguages(detail)).toEqual(['es', 'en']);
  expect(cvProfileForLanguage(detail, 'es')?.experiences[0].id).toBe(experience);
  expect(cvProfileForLanguage(detail, 'es')?.contact).toEqual({ phone: '+1 202 555 0111' });
  const english = cvProfileForLanguage(detail, 'en');
  expect(english?.experiences[0]).toMatchObject({ id: other, position: 'Developer' });
  expect(english?.contact).toEqual({ phone: '+1 (212) 555-0111', whatsapp_enabled: true });
  expect(english).not.toHaveProperty('translations');
  expect(english).not.toHaveProperty('summary');

  const update = await parse({
    profile_name: detail.profile_name,
    full_name: detail.full_name,
    content_language: 'en',
    translations: {},
    contact: english?.contact,
    experiences: english?.experiences,
  });
  const promoted = withNodiaCvEntryIds(readNodiaCvProfile(update.profile).profile.data, data);
  expect(promoted.experiences[0].id).toBe(other);
  expect(promoted.contact).toEqual(english?.contact);
  expect(cvProfileLanguages(promoted)).toEqual(['en']);
  expect(cvProfileForLanguage({ ...detail, ...promoted, translations: promoted.translations }, 'es')).toBeUndefined();
});

it('rejects unsupported, duplicated and invalid nested profile language variants', async () => {
  await expect(parse({ ...sample, content_language: 'fr' })).rejects.toBeInstanceOf(BadRequestException);
  await expect(parse({ ...sample, translations: { fr: {} } })).rejects.toBeInstanceOf(BadRequestException);
  await expect(parse({ ...sample, translations: { en: { full_name: 'Changed identity' } } })).rejects.toBeInstanceOf(BadRequestException);
  const invalid = await parse({ ...sample, content_language: 'es', translations: { es: {} } });
  expect(() => readNodiaCvProfile(invalid.profile)).toThrow('invalid_profile_language');
});
