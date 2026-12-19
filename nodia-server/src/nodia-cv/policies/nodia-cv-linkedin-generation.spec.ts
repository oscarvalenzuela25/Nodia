import { describe, expect, it } from 'vitest';
import type { StartNodiaCvLinkedInGenerationDto } from '../dto/nodia-cv-linkedin-generation.dto.js';
import { linkedInPromptCatalog } from '../engine/linkedin-generation.js';
import {
  linkedInEditorialText,
  linkedInIntent,
} from './nodia-cv-linkedin-generation.js';

const base = {
  request_key: '75db1b4d-3c36-4bb7-a254-bc53f1fcb91a',
  profile_revision: 1,
  language: 'en',
  target: 'about',
  base_target_sha256: 'a'.repeat(64),
  selection: {
    connection_id: '1',
    mode: 'agentic',
    model_id: 'a-dynamic-model',
    effort_id: 'medium',
  },
  include_profile: true,
  prompt_mode: 'mixed',
  prompt_text: 'Primer párrafo.\r\nSegundo párrafo.',
  default_prompt_version: linkedInPromptCatalog.about.version,
  about_link: { label: ' Portafolio ', url: ' https://example.invalid/work ' },
} as const satisfies StartNodiaCvLinkedInGenerationDto;

describe('LinkedIn generation intent', () => {
  it('treats equivalent normalized requests alike and distinguishes changes to the dispatch', () => {
    const { requestHash } = linkedInIntent('profile-1', base);
    const equivalent = {
      ...base,
      prompt_text: ' Primer párrafo.\nSegundo párrafo. ',
      about_link: { label: 'Portafolio', url: 'https://example.invalid/work' },
    };
    expect(linkedInIntent('profile-1', equivalent).requestHash).toBe(
      requestHash,
    );
    expect(linkedInIntent('profile-2', base).requestHash).not.toBe(requestHash);
    for (const change of [
      { profile_revision: 2 },
      { language: 'es' as const },
      { base_target_sha256: 'b'.repeat(64) },
      { include_profile: false },
      { about_link: null },
      { prompt_text: ' Otro énfasis ' },
      { selection: { ...base.selection, effort_id: 'high' } },
    ]) {
      expect(
        linkedInIntent('profile-1', { ...base, ...change }).requestHash,
      ).not.toBe(requestHash);
    }
  });

  it('uses the selected editorial mode and validates the client version for the base modes', () => {
    const custom = {
      ...base,
      prompt_mode: 'custom' as const,
      default_prompt_version: undefined,
    };
    const builtIn = {
      ...base,
      prompt_mode: 'default' as const,
      prompt_text: undefined,
    };
    expect(linkedInEditorialText(linkedInIntent('profile-1', custom))).toBe(
      'Primer párrafo.\nSegundo párrafo.',
    );
    expect(linkedInEditorialText(linkedInIntent('profile-1', builtIn))).toBe(
      linkedInPromptCatalog.about.text,
    );
    expect(linkedInEditorialText(linkedInIntent('profile-1', base))).toBe(
      'Primer párrafo.\nSegundo párrafo.',
    );
    expect(() =>
      linkedInEditorialText(
        linkedInIntent('profile-1', {
          ...base,
          default_prompt_version: 'linkedin-about.v99',
        }),
      ),
    ).toThrow('linkedin_prompt_changed');
  });

  it('rejects contradictions in the request before a provider is accessed', () => {
    for (const change of [
      { target: 'headline' as const },
      {
        prompt_mode: 'default' as const,
        prompt_text: undefined,
        include_profile: false,
      },
      { prompt_mode: 'default' as const },
      { prompt_mode: 'custom' as const },
      { prompt_text: ' \n ' },
      { prompt_text: 'invalid\u0000prompt' },
    ]) {
      expect(() => linkedInIntent('profile-1', { ...base, ...change })).toThrow(
        'linkedin_generation_invalid_input',
      );
    }
  });
});
