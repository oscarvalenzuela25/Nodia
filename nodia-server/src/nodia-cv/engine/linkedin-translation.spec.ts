import { describe, expect, it } from 'vitest';
import type { StartNodiaCvLinkedInTranslationDto } from '../dto/nodia-cv-linkedin-generation.dto.js';
import { linkedInTranslationIntent } from '../policies/nodia-cv-linkedin-translation.js';
import { cvParseGenerationResult } from '../policies/nodia-cv-generation.js';
import { prepareLinkedInTranslation } from './linkedin-translation.js';

const portfolio = 'https://example.invalid/private-portfolio';
const command = {
  request_key: '75db1b4d-3c36-4bb7-a254-bc53f1fcb91a',
  profile_revision: 1,
  content_revision: 0,
  source_language: 'es',
  base_draft_sha256: 'a'.repeat(64),
  selection: {
    connection_id: '1', mode: 'agentic', model_id: 'synthetic-model', effort_id: 'medium',
  },
  source: {
    headline: ' Ingeniera ',
    about: 'Diseño plataformas.\r\nLidero migraciones.',
    about_link: { label: ' Portafolio ', url: ` ${portfolio} ` },
  },
} as const satisfies StartNodiaCvLinkedInTranslationDto;

const intent = (input: StartNodiaCvLinkedInTranslationDto = command) => linkedInTranslationIntent('synthetic-profile', input);
const body = { headline: 'Engineer', about: 'I design platforms.', link_label: 'Portfolio' };

describe('LinkedIn translation', () => {
  it('freezes the selected model, content revision and normalized source in the intention', () => {
    const { requestHash } = intent();
    expect(intent({
      ...command,
      source: {
        headline: 'Ingeniera', about: 'Diseño plataformas.\nLidero migraciones.',
        about_link: { label: 'Portafolio', url: portfolio },
      },
    }).requestHash).toBe(requestHash);
    const changes = [
      { content_revision: 1 },
      { profile_revision: 2 },
      { source_language: 'en' } as const,
      { base_draft_sha256: 'b'.repeat(64) },
      { source: { headline: 'Otro titular' } },
      { selection: { ...command.selection, model_id: 'another-model' } },
    ];
    for (const change of changes)
      expect(intent({ ...command, ...change }).requestHash).not.toBe(requestHash);
    for (const source of [{}, { headline: ' ' }, { about: 'a'.repeat(2600), about_link: command.source.about_link }])
      expect(() => intent({ ...command, source })).toThrow(/invalid_linkedin_content/);
  });

  it('sends the draft texts and selected language direction and reattaches the original URL', () => {
    const prepared = prepareLinkedInTranslation(intent().stored);
    expect(JSON.parse(prepared.userPrompt)).toMatchObject({
      source_language: 'es',
      output_language: 'en',
      source: { headline: 'Ingeniera', about: 'Diseño plataformas.\nLidero migraciones.', link_label: 'Portafolio' },
    });
    expect(prepared.userPrompt + prepared.systemPrompt).not.toContain(portfolio);
    expect(cvParseGenerationResult(prepared, JSON.stringify({ language: 'en', translation: body })))
      .toEqual({
        state: 'linkedin',
        result: { translation: {
          headline: 'Engineer', about: body.about, about_link: { label: 'Portfolio', url: portfolio },
        } },
      });
    const reverse = prepareLinkedInTranslation(intent({
      ...command, source_language: 'en', source: { about: 'I design platforms.' },
    }).stored);
    expect(cvParseGenerationResult(reverse, JSON.stringify({ language: 'es', translation: { about: 'Diseño plataformas.' } })))
      .toEqual({ state: 'linkedin', result: { translation: { about: 'Diseño plataformas.' } } });
  });

  it('rejects the wrong locale, duplicate, missing and injected fields, and oversized copy', () => {
    const prepared = prepareLinkedInTranslation(intent().stored);
    const invalid = [
      { language: 'es', translation: body },
      { language: 'en', translation: { headline: 'Engineer' } },
      { language: 'en', translation: { ...body, url: 'https://example.invalid/substitute' } },
      { language: 'en', translation: { ...body, headline: 'First\nSecond' } },
      { language: 'en', translation: { ...body, about: 'x'.repeat(2600) } },
      { language: 'en', translation: { ...body, about: '<b>Injected</b>' } },
      { language: 'en', translation: { ...body, link_label: '🌱'.repeat(81) } },
    ];
    for (const output of invalid)
      expect(() => cvParseGenerationResult(prepared, JSON.stringify(output))).toThrow(/invalid_model_output/);
    expect(() => cvParseGenerationResult(prepared,
      '{"language":"en","translation":{"headline":"One","headline":"Two","about":"Text","link_label":"Portfolio"}}',
    )).toThrow(/invalid_model_output/);
  });
});
