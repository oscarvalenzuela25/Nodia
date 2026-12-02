import {
  indexCvEvidence,
  minimizeCvText,
  normalizeCvText,
} from '../engine/evidence.js';
import type { CvEvidenceFact } from '../engine/types.js';
import type {
  CvPdfFactLinks,
  NodiaCvGenerationProfileSnapshot,
} from '../types/nodia-cv-profile.types.js';

export function presentationUrl(value?: string): string | undefined {
  if (!value || value.length > 2048 || !/^https?:\/\//iu.test(value))
    return undefined;
  try {
    const url = new URL(value);
    if (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    // A historical value can still be shown as plain text.
  }
}

const doiReference =
  /(?<![^\s([{\u201c])(?:doi(?:\s*:\s*|\s+))?(https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}(?:\.\d+)*\/[^\s<>"'\u201d]+)/giu;

function doiReferenceParts(value: string, resolver: boolean) {
  const identifier = value.replace(/[.,;\]}]+$/u, '');
  const closing = identifier.match(/\)/gu)?.length ?? 0;
  const opening = identifier.match(/\(/gu)?.length ?? 0;
  const excess = Math.min(
    Math.max(0, closing - opening),
    identifier.match(/\)+$/u)?.[0].length ?? 0,
  );
  const trimmed = identifier.slice(0, identifier.length - excess);
  try {
    const path = resolver
      ? decodeURIComponent(trimmed.split(/[?#]/u, 1)[0])
      : trimmed;
    if (path.endsWith('/') || /(?:^|\/)\.{1,2}(?:\/|$)/u.test(path))
      return undefined;
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const url = presentationUrl('https://doi.org/' + encoded);
    if (url) return { url, punctuation: value.slice(trimmed.length) };
  } catch {
    return undefined;
  }
}

function publicationReferences(value: string) {
  const urls = new Set<string>();
  const text = normalizeCvText(value).replace(
    doiReference,
    (reference, resolver: string | undefined, identifier: string) => {
      const parsed = doiReferenceParts(identifier, !!resolver);
      if (!parsed) return reference;
      urls.add(parsed.url);
      return parsed.punctuation;
    },
  );
  return {
    text: urls.size
      ? text
          .replace(/\(\s*\)|\[\s*\]|\{\s*\}/gu, '')
          .replace(/[^\S\n]+([.,;:])/gu, '$1')
          .replace(/[.,;:\s]+$/u, '')
          .trim()
      : text,
    urls: [...urls],
  };
}

export function cvPdfLinksForFacts(
  profile: NodiaCvGenerationProfileSnapshot,
  facts: CvEvidenceFact[],
  profileOnly = false,
): CvPdfFactLinks {
  const archived = profile.pdf_links;
  if (archived)
    return Object.fromEntries(
      facts.flatMap(({ id }) => (archived[id] ? [[id, archived[id]]] : [])),
    );
  if (
    !profile.certifications.some(({ verification_url }) => verification_url) &&
    !profile.additional_sections.length &&
    !(profileOnly && profile.projects.some(({ url }) => url))
  )
    return {};

  const selected = new Map(facts.map((fact) => [fact.id, fact]));
  const links: CvPdfFactLinks = {};
  const previousByGroup = new Map<string, CvEvidenceFact>();
  const minimize = profileOnly ? null : minimizeCvText(profile);
  const isSelected = (
    fact: CvEvidenceFact | undefined,
  ): fact is CvEvidenceFact => {
    if (!fact) return false;
    const entry = selected.get(fact.id);
    return (
      entry?.section === fact.section &&
      entry.groupId === fact.groupId &&
      entry.field === fact.field &&
      entry.text === fact.text
    );
  };

  indexCvEvidence(
    profile,
    minimize,
    ({ section, groupId, field, value, verificationUrl, fact }) => {
      if (section === 'project' && field === 'url' && isSelected(fact)) {
        const url = presentationUrl(value);
        if (url) links[fact.id] = { kind: 'verification', url };
      }
      if (section === 'certification' && field === 'name' && isSelected(fact)) {
        const url = presentationUrl(verificationUrl);
        if (url) links[fact.id] = { kind: 'verification', url };
      }

      if (section !== 'additional') return;
      const references =
        field === 'lines' ? publicationReferences(value) : undefined;
      const previous = previousByGroup.get(groupId);
      if (fact && (!references?.urls.length || references.text))
        previousByGroup.set(groupId, fact);
      else if (!references?.urls.length) previousByGroup.delete(groupId);
      if (!references?.urls.length) return;

      // A DOI URL on its own was redacted out of the evidence. It belongs to
      // the preceding citation (or the section title if it opens the section).
      const anchor = fact ?? (!references.text ? previous : undefined);
      if (!isSelected(anchor)) return;
      const existing = links[anchor.id];
      const text = fact
        ? minimize ? minimize(references.text) : references.text
        : existing?.kind === 'publication'
          ? existing.text
          : anchor.text;
      const urls =
        existing?.kind === 'publication'
          ? [...new Set([...existing.urls, ...references.urls])]
          : references.urls;
      links[anchor.id] = { kind: 'publication', text, urls };
    },
  );
  return links;
}
