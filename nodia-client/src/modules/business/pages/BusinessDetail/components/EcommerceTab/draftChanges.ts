import type { DraftSections } from "./types";

export const sectionOrder = ["home", "products", "about", "contact", "faq"] as const;
type Section = typeof sectionOrder[number];
type Value = string | boolean | DraftSections["faq"]["items"];

const same = (a: unknown, b: unknown) => Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && JSON.stringify(a) === JSON.stringify(b));

export function rebaseSection<T extends object>(baseline: T, local: T, latest: T): T {
  const merged = { ...latest };
  for (const field of Object.keys(baseline) as (keyof T)[]) {
    if (!same(baseline[field], local[field])) merged[field] = local[field];
  }
  return merged;
}

export function rebaseSections(baseline: DraftSections, local: DraftSections, latest: DraftSections): DraftSections {
  return {
    home: rebaseSection(baseline.home, local.home, latest.home),
    products: rebaseSection(baseline.products, local.products, latest.products),
    about: rebaseSection(baseline.about, local.about, latest.about),
    contact: rebaseSection(baseline.contact, local.contact, latest.contact),
    faq: rebaseSection(baseline.faq, local.faq, latest.faq),
  };
}

export function changedDraftFields(baseline: DraftSections, local: DraftSections, latest: DraftSections) {
  const differences: { section: Section; field: string; local: Value; latest: Value }[] = [];
  for (const section of sectionOrder) {
    const before = baseline[section] as Record<string, Value>;
    const mine = local[section] as Record<string, Value>;
    const incoming = latest[section] as Record<string, Value>;
    for (const field of Object.keys(before)) {
      if (!same(before[field], incoming[field]) && !same(mine[field], incoming[field])) {
        differences.push({ section, field, local: mine[field], latest: incoming[field] });
      }
    }
  }
  return differences;
}
