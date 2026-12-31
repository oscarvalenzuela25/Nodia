import type { TFunction } from "i18next";
import { cvDocumentSectionOrder, cvIsMainStack } from "../../infrastructure/draftReview";
import { cvDocumentMonthPeriod, cvExperiencePresentation, type CvDocumentPeriod } from "../../infrastructure/experiencePresentation";
import type { CvDraftFact, CvRequirement } from "../../infrastructure/generationSchema";
import type { CvGenerationView } from "../../infrastructure/useCvGenerationWorkflow";

export type CvPreviewPart = {
  id: string;
  text: string;
  factIds: string[];
  requirementIds?: string[];
  before?: string;
  emphasis?: boolean;
};

export type CvPreviewLine = { id: string; parts: CvPreviewPart[]; prefix?: string };
type FactGroup = { section: CvDraftFact["section"]; facts: CvDraftFact[] };
type Technology = { key: string; name: string; factIds: string[]; requirementIds: string[] };
type SkillPlacement = { name?: string; technologies: Technology[] };
type Detail = { kind: "text"; line: CvPreviewLine } | { kind: "bullets"; id: string; lines: CvPreviewLine[] };

const defaultSectionOrder: readonly CvDraftFact["section"][] = [
  "profile", "experience", "project", "skills", "education", "certification", "language", "additional",
];
const headingFields = {
  profile: [],
  experience: [],
  project: ["name", "role"],
  education: ["title", "institution"],
  certification: ["name", "issuer"],
  language: ["language", "level"],
  additional: ["title"],
} satisfies Record<Exclude<CvDraftFact["section"], "skills">, string[]>;
const metadataFields: Partial<Record<CvDraftFact["section"], readonly string[]>> = {
  experience: ["location"],
  project: ["status", "validation_context"],
};
const achievementFields = new Set(["highlights", "contributions"]);
const titleFields = new Set(["professional_title", "second_title"]);

const factPart = (fact: CvDraftFact): CvPreviewPart => ({ id: fact.id, text: fact.text, factIds: [fact.id] });

function factLine(facts: CvDraftFact[], separator: string, prefix?: string): CvPreviewLine | undefined {
  const [first] = facts;
  return first && {
    id: first.id,
    prefix,
    parts: facts.map((fact, index) => ({ ...factPart(fact), before: index ? separator : undefined })),
  };
}

function groupPeriod(group: FactGroup, t: TFunction<"nodiaCv">): CvDocumentPeriod | undefined {
  const field = (name: string) => group.facts.find((fact) => fact.field === name);
  if (group.section === "project") {
    return cvDocumentMonthPeriod(field("start_month"), field("end_month"), t);
  }
  if (group.section !== "education" && group.section !== "certification") return undefined;

  const start = field("start_year");
  const end = field(group.section === "education" ? "end_year" : "year");
  if (start && end) return { text: start.text + " - " + end.text, factIds: [start.id, end.id] };
  if (start) return { text: t("document_experience.start", { date: start.text }), factIds: [start.id] };
  if (end) return { text: end.text, factIds: [end.id] };
}

function groupDetails(section: CvDraftFact["section"], facts: CvDraftFact[], t: TFunction<"nodiaCv">): Detail[] {
  const metadata = metadataFields[section] ?? [];
  const metadataLine = factLine(facts.filter(({ field }) => metadata.includes(field)), " · ");
  const technologies = facts.filter((fact) => fact.field === "technologies");
  const technologyLine = technologies.length ? factLine(technologies, ", ", t("fields.technologies") + ": ") : undefined;
  const details: Detail[] = metadataLine ? [{ kind: "text", line: metadataLine }] : [];
  for (const fact of facts) {
    if (metadata.includes(fact.field)) continue;
    if (fact.field === "technologies") {
      if (technologyLine?.id === fact.id) details.push({ kind: "text", line: technologyLine });
      continue;
    }
    const line = { id: fact.id, parts: [factPart(fact)] };
    if (achievementFields.has(fact.field)) {
      const previous = details.at(-1);
      if (previous?.kind === "bullets") previous.lines.push(line);
      else details.push({ kind: "bullets", id: fact.id, lines: [line] });
    } else {
      details.push({ kind: "text", line });
    }
  }
  return details;
}

function groupPresentation(group: FactGroup, t: TFunction<"nodiaCv">, placement?: SkillPlacement) {
  const { section, facts } = group;
  if (section === "skills") {
    const name = facts.find((fact) => fact.field === "name");
    const items = facts.filter((fact) => fact !== name);
    const parts = items.map(factPart);
    const byName = new Map(parts.map(part => [part.text.toLowerCase(), part]));
    for (const technology of placement?.technologies ?? []) {
      const existing = byName.get(technology.name.toLowerCase());
      if (existing) existing.requirementIds = technology.requirementIds;
      else parts.push({ id: `technology:${technology.key}`, text: technology.name, factIds: [], requirementIds: technology.requirementIds });
    }
    const skills = parts.length
      ? { id: parts[0].id, parts: parts.map((part, index) => ({ ...part, before: index ? ", " : undefined })) }
      : undefined;
    const area = name ? factPart(name) : placement?.name
      ? { id: "area-name", text: placement.name, factIds: [] }
      : undefined;
    if (skills && area) {
      skills.parts[0].before = ": ";
      skills.parts.unshift({ ...area, emphasis: true, before: undefined });
    }
    const details: Detail[] = skills ? [{ kind: "text", line: skills }] : [];
    return { heading: !skills && name ? factLine([name], "") : undefined, period: undefined, details };
  }

  if (section === "experience") {
    const { heading, period, lines } = cvExperiencePresentation(facts, t);
    return { heading: factLine(heading, " - "), period, details: groupDetails(section, lines, t) };
  }

  const lead = headingFields[section].flatMap((field) => {
    const fact = facts.find((candidate) => candidate.field === field);
    return fact ? [fact] : [];
  });
  const period = groupPeriod(group, t);
  const represented = new Set([...lead.map(({ id }) => id), ...(period?.factIds ?? [])]);
  return {
    heading: factLine(lead, " - "),
    period,
    details: groupDetails(section, facts.filter(({ id }) => !represented.has(id)), t),
  };
}

export function cvPreviewPresentation(view: CvGenerationView, t: TFunction<"nodiaCv">) {
  const { draft, review, technology_options: options, technology_destinations: destinations } = view.receipt;
  if (!draft) return null;

  const indexed = new Map([...draft.selectedFacts, ...draft.remainingFacts].map((fact) => [fact.id, fact]));
  const included = review?.included_fact_ids ?? draft.selectedFacts.map((fact) => fact.id);
  const includedFacts = included.flatMap((id) => {
    const fact = indexed.get(id);
    return fact ? [fact] : [];
  });

  const profileTitle = view.profile.professional_title ?? includedFacts.find(
    (fact) => fact.section === "profile" && fact.field === "professional_title",
  )?.text;
  const primaryFacts = [...indexed.values()].filter((fact) =>
    fact.section === "profile" && fact.field === "professional_title" && fact.text === profileTitle,
  );
  const secondaryFact = includedFacts.find((fact) => fact.section === "profile" && fact.field === "second_title");
  const titles: CvPreviewPart[] = profileTitle
    ? [{ id: "professional_title", text: profileTitle, factIds: primaryFacts.map(({ id }) => id) }]
    : [];
  if (secondaryFact) {
    titles.push({ ...factPart(secondaryFact), before: titles.length ? " - " : undefined });
  }

  const renderedFactIds = new Set(titles.flatMap(({ factIds }) => factIds));
  const technologyLinks = new Map(options?.map(({ name, requirement_ids }) => [name, requirement_ids]));
  const allTechnologies: Technology[] = review?.technologies?.included.map((name) => ({
    key: name, name, factIds: [], requirementIds: technologyLinks.get(name) ?? [],
  })) ?? [];
  const placementIds = new Map(review?.technologies?.placements?.map(({ name, destination_id }) => [name, destination_id]));
  const technologies: Technology[] = [];
  const skillAreas = new Map<string, SkillPlacement>(destinations?.map(({ id, name }) => [id, { name, technologies: [] }]));
  for (const technology of allTechnologies) {
    const location = placementIds.get(technology.name);
    if (!location || location === "main_stack") technologies.push(technology);
    else skillAreas.get(location)?.technologies.push(technology);
  }
  const groups = new Map<string, FactGroup>();
  for (const fact of includedFacts) {
    if (fact.section === "profile" && titleFields.has(fact.field)) continue;
    if (cvIsMainStack(fact)) {
      if (!review?.technologies) {
        technologies.push({ key: fact.id, name: fact.text, factIds: [fact.id], requirementIds: [] });
        renderedFactIds.add(fact.id);
      }
      continue;
    }
    const { section } = fact;
    const key = section + ":" + fact.groupId;
    const group = groups.get(key) ?? { section, facts: [] };
    group.facts.push(fact);
    groups.set(key, group);
  }
  for (const [id, placement] of skillAreas) {
    const key = `skills:${id}`;
    if (placement.technologies.length && !groups.has(key)) groups.set(key, { section: "skills", facts: [] });
  }

  const explicitOrder = review?.section_order?.length ? review.section_order : undefined;
  const sectionOrder = explicitOrder ? cvDocumentSectionOrder(explicitOrder) : defaultSectionOrder;
  const technicalSkills = { section: "technical-skills", groups: [] } as const;
  const bySection = sectionOrder.flatMap((section) => {
    const presentedGroups = [...groups].filter(([, group]) => group.section === section).map(([id, group]) => {
      const placement = section === "skills" ? skillAreas.get(id.slice("skills:".length)) : undefined;
      const { heading, period, details } = groupPresentation(group, t, placement);
      const lines = details.flatMap((detail) => detail.kind === "text" ? [detail.line] : detail.lines);
      if (heading) lines.push(heading);
      for (const line of lines) {
        for (const part of line.parts) part.factIds.forEach((factId) => renderedFactIds.add(factId));
      }
      period?.factIds.forEach((factId) => renderedFactIds.add(factId));
      return { id, heading, period, details };
    });
    const result = presentedGroups.length > 0 ? [{ section, groups: presentedGroups }] : [];
    if (!technologies.length) return result;
    if (explicitOrder && section === "skills") return [technicalSkills, ...result];
    if (!explicitOrder && section === "profile") return [...result, technicalSkills];
    return result;
  });

  const includedTechnologyNames = new Set(allTechnologies.map(({ name }) => name));
  const confirmed = [
    ...(review?.evidence ?? []).map((item) => ({
      key: item.requirement_id, source: item.source, detail: item.detail, requirementIds: [item.requirement_id],
    })),
    ...(review?.technologies?.additions ?? []).flatMap((item) =>
      item.status === "confirmed" && includedTechnologyNames.has(item.name) && item.source && item.detail
        ? [{ key: `technology:${item.name}`, source: item.name + " · " + item.source, detail: item.detail,
            requirementIds: technologyLinks.get(item.name) ?? [] }]
        : [],
    ),
  ];
  const confirmedRequirements = new Set(confirmed.flatMap(({ requirementIds }) => requirementIds));
  const linkedRequirements = new Set([...confirmedRequirements, ...allTechnologies.flatMap(({ requirementIds }) => requirementIds)]);
  for (const requirement of draft.requirements) {
    if (requirement.evidenceIds.some((id) => renderedFactIds.has(id))) linkedRequirements.add(requirement.id);
  }
  return { titles, bySection, technologies, confirmed, confirmedRequirements, linkedRequirements };
}

export type CvPreviewPresentation = NonNullable<ReturnType<typeof cvPreviewPresentation>>;

export function cvPreviewCoverage(requirement: CvRequirement, presentation: Pick<CvPreviewPresentation, "confirmedRequirements" | "linkedRequirements">) {
  if (presentation.confirmedRequirements.has(requirement.id)) return "supported";
  if (requirement.coverage === "supported" || requirement.coverage === "omitted") {
    return presentation.linkedRequirements.has(requirement.id) ? "supported" : "omitted";
  }
  return requirement.coverage;
}
