import { profileRecordSchema, type ProfileRecord } from "./profileSchema";
import { cvIncludedContactLinks } from "./profileLocales";
import type { CvPdfTemplate } from "./pdfVersions";

// Match the profile-only document limits and error messages in nodia-cv-pdf-contract.ts.
export const demoCvPdfLimits = { blocks: 384, textUnits: 24_000, pages: 12, bytes: 256 * 1024 };
export type CvPdfLanguage = "es" | "en";
export type CvPdfBlock = {
  kind: "title" | "subtitle" | "contact" | "section" | "group" | "body";
  text: string;
  url?: string;
  keepWithNext?: boolean;
  bullet?: boolean;
  trailingDate?: boolean;
};
export type CvPdfDocument = { language: CvPdfLanguage; blocks: CvPdfBlock[]; missing_contact: boolean };

export class DemoCvPdfError extends Error {
  readonly code: "invalid_cv_markdown" | "pdf_limits" | "pdf_render_failed" | "pdf_read_failed" | "pdf_no_text" | "pdf_text_mismatch";

  constructor(code: DemoCvPdfError["code"]) {
    super(code);
    this.name = "DemoCvPdfError";
    this.code = code;
  }
}

const labels = {
  es: {
    summary: "Resumen profesional", technologies: "Habilidades técnicas", experience: "Experiencia profesional",
    projects: "Proyectos", skills: "Competencias", education: "Formación", certifications: "Certificaciones",
    languages: "Idiomas", additional: "Información adicional", references: "Referencias laborales",
    entryTechnologies: "Tecnologías", start: "Inicio", end: "Fin", current: "Actualidad", finished: "Finalizado",
  },
  en: {
    summary: "Professional summary", technologies: "Technical skills", experience: "Professional experience",
    projects: "Projects", skills: "Skills", education: "Education", certifications: "Certifications",
    languages: "Languages", additional: "Additional information", references: "Professional references",
    entryTechnologies: "Technologies", start: "Start", end: "End", current: "Present", finished: "Finished",
  },
} as const;
type DocumentLabels = typeof labels[CvPdfLanguage];

function joined(values: (string | undefined)[], separator = " · ") {
  return values.filter(Boolean).join(separator);
}

function period(start: string | undefined, end: string | undefined, text: DocumentLabels, status?: "current" | "finished") {
  const startDisplay = start?.replace(/^(\d{4})-(\d{2})$/, "$2/$1");
  const endDisplay = end?.replace(/^(\d{4})-(\d{2})$/, "$2/$1");
  if (startDisplay && endDisplay) return startDisplay + " - " + endDisplay;
  if (startDisplay && status === "current") return startDisplay + " - " + text.current;
  return joined([
    startDisplay && text.start + ": " + startDisplay,
    endDisplay && text.end + ": " + endDisplay,
    !endDisplay && status ? text[status] : undefined,
  ]);
}

type ProfileEntry = {
  title: string;
  date?: string;
  details: (string | undefined)[];
  highlights?: string[];
  technologies?: string[];
  url?: string;
};

export function composeDemoCvPdf(profile: ProfileRecord, language: CvPdfLanguage, template: CvPdfTemplate): CvPdfDocument {
  const parsed = profileRecordSchema.safeParse(profile);
  if (!parsed.success) throw new DemoCvPdfError("pdf_render_failed");
  const source = parsed.data;
  const text = labels[language];
  const { contact } = source;
  const links = cvIncludedContactLinks(contact);
  const blocks: CvPdfBlock[] = [];

  const push = (kind: CvPdfBlock["kind"], value?: string, options: Omit<CvPdfBlock, "kind" | "text"> = {}) => {
    const normalized = value?.normalize("NFC").replace(/\s+/gu, " ").trim();
    if (normalized) blocks.push({ kind, text: normalized, ...options });
  };
  const section = (title: string) =>
    push("section", template === "professional" ? title.toLocaleUpperCase(language) : title, { keepWithNext: true });
  const entries = (title: string, rows: ProfileEntry[]) => {
    if (!rows.length) return;
    section(title);
    for (const row of rows) {
      const start = blocks.length;
      push("group", row.title);
      const date = blocks.length;
      push("body", row.date, { trailingDate: true });
      for (const detail of row.details) push("body", detail);
      for (const line of row.highlights ?? []) push("body", line, { bullet: true });
      if (row.technologies?.length) push("body", text.entryTechnologies + ": " + row.technologies.join(", "));
      if (row.url) push("body", row.url, { url: row.url });
      if (blocks.length > start + 1) blocks[start].keepWithNext = true;
      if (row.date && blocks.length > date + 1) blocks[date].keepWithNext = true;
    }
  };

  push("title", source.full_name);
  push("subtitle", joined([source.professional_title, source.second_title], " - "));
  push("contact", joined([contact.location, contact.email, contact.phone]));
  for (const url of links) push("contact", url, { url });
  for (const block of blocks.slice(0, -1)) block.keepWithNext = true;
  if (source.summary) {
    section(text.summary);
    push("body", source.summary);
  }
  if (source.include_main_stack !== false && source.main_stack.length) {
    section(text.technologies);
    push("body", source.main_stack.join(", "));
  }
  entries(text.experience, source.experiences.map(row => ({
    title: joined([row.position, row.company]), details: [row.location],
    date: period(row.start_month, row.end_month, text, row.status),
    highlights: row.highlights, technologies: row.include_technologies === false ? undefined : row.technologies,
  })));
  entries(text.projects, source.projects.map(row => ({
    title: joined([row.name, row.role]), date: period(row.start_month, row.end_month, text),
    details: [row.status, row.validation_context], highlights: row.contributions,
    technologies: row.include_technologies === false ? undefined : row.technologies, url: row.url,
  })));
  entries(text.skills, source.skill_areas.map(row => ({ title: row.name, details: [row.skills.join(", ")] })));
  entries(text.education, source.education.map(row => ({
    title: joined([row.title, row.institution]), date: period(row.start_year, row.end_year, text), details: [row.details],
  })));
  entries(text.certifications, source.certifications.map(row => ({
    title: joined([row.name, row.issuer]), date: row.year, details: [row.credential_id], url: row.verification_url,
  })));
  entries(text.languages, source.languages.map(row => ({
    title: joined([row.language, row.level]), details: [row.usage],
  })));
  entries(text.additional, source.additional_sections.map(row => ({ title: row.title, details: [], highlights: row.lines })));
  entries(text.references, (source.work_references ?? []).filter(row => row.include_in_general_cv).map(row => ({
    title: row.full_name, details: [joined([row.relationship, row.phone])],
  })));

  if (blocks.length > demoCvPdfLimits.blocks || blocks.reduce((total, block) => total + block.text.length, 0) > demoCvPdfLimits.textUnits) {
    throw new DemoCvPdfError("pdf_limits");
  }
  return {
    language,
    blocks,
    missing_contact: !(contact.email || contact.phone || links.length),
  };
}
