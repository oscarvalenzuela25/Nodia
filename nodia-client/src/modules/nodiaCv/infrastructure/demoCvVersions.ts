import { z } from "zod";
import {
  DemoStorageError, demoCvVersionIndexKey, readDemoRecord, withVisitorAccess, writeDemoCvVersionIndex,
} from "../../../demo/demoStorage";
import i18n from "../../../translate";
import { cvPdfTemplateSchema } from "./generationSchema";
import { composeDemoCvPdf } from "./demoCvPdfDocument";
import { demoCvMarkdown, demoCvMarkdownDocument, normalizeDemoCvMarkdown } from "./demoCvMarkdown";
import { cvProfileForLanguage, cvProfileLanguages } from "./profileLocales";
import { cvVersionDefaultName, cvVersionNameSchema, normalizeCvVersionName } from "./versionNames";
import type { CvPdfDescription, CvPdfTemplate, CvVerifiedBytes } from "./pdfVersions";
import { profileRecordSchema, type ProfileRecord } from "./profileSchema";

const languageSchema = z.enum(["es", "en"]);
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const maxPdfBytes = 256 * 1024;
const profileIdentitySchema = z.object({ id: z.uuidv4(), revision: z.int().positive() });
const pdfSchema = z.custom<Blob>(value =>
  value instanceof Blob && value.type === "application/pdf" && value.size >= 5 && value.size <= maxPdfBytes
);
const descriptionSchema = z.object({
  format: z.literal("a4"),
  renderer: z.string().min(1).max(120),
  sha256: sha256Schema,
  page_count: z.int().min(1).max(12),
  extracted_text: z.string().min(1).max(64 * 1024).refine(text => !!text.trim()),
  missing_contact: z.boolean(),
});
const variantSchema = z.object({
  language: languageSchema,
  description: descriptionSchema,
  pdf: pdfSchema,
  markdown: z.string().max(48_000).optional(),
});
const saveReceiptSchema = z.object({
  profile_revision: z.int().positive(),
  language: languageSchema,
  sha256: sha256Schema,
  alternate_sha256: sha256Schema.optional(),
});
const summarySchema = z.object({
  id: z.uuidv4(),
  kind: z.literal("profile"),
  version_number: z.int().positive(),
  name: cvVersionNameSchema.optional(),
  request_name: cvVersionNameSchema.optional(),
  profile_id: z.uuidv4(),
  profile_revision: z.int().positive(),
  profile_name: z.string().min(1).max(240),
  vacancy_title: z.null(),
  vacancy_company: z.null(),
  template: cvPdfTemplateSchema,
  language: languageSchema,
  created_at: z.iso.datetime(),
  sha256: sha256Schema,
  byte_size: z.int().min(5).max(maxPdfBytes),
  available_languages: z.array(languageSchema).min(1).max(2).optional(),
  content_revision: z.int().positive().optional(),
  synced_at: z.iso.datetime().optional(),
  alternate_sha256: sha256Schema.optional(),
  duplicate_of: z.uuidv4().optional(),
  save_receipt: saveReceiptSchema.optional(),
}).refine(({ available_languages: languages, language, alternate_sha256, duplicate_of, save_receipt }) =>
  (!languages ? !alternate_sha256 : languages.length === new Set(languages).size &&
    languages.includes(language) && (languages.length === 2) === Boolean(alternate_sha256)) &&
  !(duplicate_of && save_receipt)
);
const versionSchema = summarySchema.safeExtend({
  ...descriptionSchema.shape,
  analysis: z.null(),
  profile: profileRecordSchema,
  pdf: pdfSchema,
  alternate: variantSchema.optional(),
  markdown: z.string().max(48_000).optional(),
}).refine(({ profile, profile_id, profile_revision, profile_name, pdf, byte_size, alternate, alternate_sha256, language, available_languages }) =>
  profile.id === profile_id && profile.revision === profile_revision &&
  profile.profile_name === profile_name && pdf.size === byte_size &&
  alternate?.description.sha256 === alternate_sha256 &&
  (!alternate || (alternate.language !== language && available_languages?.includes(alternate.language)))
);
const indexSchema = z.object({
  version: z.literal(1),
  last_version: z.int().nonnegative(),
  records: z.array(summarySchema),
  closed: z.array(z.uuidv4()),
}).refine(({ records, closed, last_version }) => {
  const ids = new Set([...closed, ...records.map(record => record.id)]);
  const numbers = new Set(records.map(record => record.version_number));
  return ids.size === closed.length + records.length && numbers.size === records.length &&
    records.every(record => record.version_number <= last_version);
});
const saveSchema = z.object({
  requestKey: z.uuidv4(),
  name: cvVersionNameSchema.optional(),
  profile: profileIdentitySchema,
  description: descriptionSchema,
  pdf: pdfSchema,
  template: cvPdfTemplateSchema,
  language: languageSchema,
  alternate: variantSchema.optional(),
});
const profileWorkspaceSchema = z.object({ version: z.literal(1), records: z.array(profileRecordSchema) });

export type DemoCvVersionSummary = z.output<typeof summarySchema>;
export type DemoCvVersion = z.output<typeof versionSchema> & { bytes: CvVerifiedBytes };
type DemoVariant = z.output<typeof variantSchema>;
export type SaveDemoCvVersion = {
  requestKey: string;
  name?: string;
  profile: Pick<ProfileRecord, "id" | "revision">;
  description: CvPdfDescription;
  pdf: Blob;
  template: CvPdfTemplate;
  language: "es" | "en";
  alternate?: DemoVariant;
};

type ErrorKey = "version_not_found" | "profile_not_found" | "stale_profile" |
  "pdf_integrity_failed" | "request_key_conflict" | "request_closed" | "version_name_conflict" |
  "stale_version" | "profile_language_unavailable";

export class DemoCvVersionError extends DemoStorageError {
  readonly key: `nodiaCv:${ErrorKey}`;

  constructor(key: ErrorKey) {
    super(key === "pdf_integrity_failed" ? "invalid" : "conflict");
    this.key = `nodiaCv:${key}`;
  }
}

function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new DemoStorageError("invalid", parsed.error);
  return parsed.data;
}

function saveReceipt(summary: DemoCvVersionSummary): z.output<typeof saveReceiptSchema> {
  return summary.save_receipt ?? {
    profile_revision: summary.profile_revision,
    language: summary.language,
    sha256: summary.sha256,
    alternate_sha256: summary.alternate_sha256,
  };
}

function parseIndex(value: unknown): z.output<typeof indexSchema> {
  return value === undefined ? { version: 1, last_version: 0, records: [], closed: [] } : parse(indexSchema, value);
}

function assertNameAvailable(records: DemoCvVersionSummary[], name: string, currentId?: string): void {
  const requested = name.toLowerCase();
  const taken = records.some(record => {
    if (record.id === currentId) return false;
    if (record.name) return record.name.toLowerCase() === requested;
    return (["es", "en"] as const).some(language => {
      const t = i18n.getFixedT(language, "nodiaCv");
      return normalizeCvVersionName(cvVersionDefaultName(record.version_number, t("generation_mode_general"), t))
        .toLowerCase() === requested;
    });
  });
  if (taken) throw new DemoCvVersionError("version_name_conflict");
}

function versionKey(id: string): string {
  return `cv-version:${id}`;
}

function findProfile(value: unknown, identity: z.output<typeof profileIdentitySchema>): ProfileRecord {
  const workspace = value === undefined ? null : parse(profileWorkspaceSchema, value);
  const profile = workspace?.records.find(record => record.id === identity.id);
  if (!profile) throw new DemoCvVersionError("profile_not_found");
  if (profile.revision !== identity.revision) throw new DemoCvVersionError("stale_profile");
  return profile;
}

async function verifyBytes(pdf: Blob, expectedHash: string, signal: AbortSignal): Promise<CvVerifiedBytes> {
  try {
    const buffer = await pdf.arrayBuffer();
    signal.throwIfAborted();
    if (new TextDecoder().decode(new Uint8Array(buffer, 0, 5)) !== "%PDF-") {
      throw new DemoCvVersionError("pdf_integrity_failed");
    }
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    signal.throwIfAborted();
    const sha256 = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    if (sha256 !== expectedHash) throw new DemoCvVersionError("pdf_integrity_failed");
    return { buffer, sha256 };
  } catch {
    signal.throwIfAborted();
    throw new DemoCvVersionError("pdf_integrity_failed");
  }
}

export async function listDemoCvVersions(signal?: AbortSignal): Promise<DemoCvVersionSummary[]> {
  const index = parseIndex(await readDemoRecord("cvProfiles", demoCvVersionIndexKey, signal));
  return index.records.sort((left, right) => right.version_number - left.version_number);
}

export async function nextDemoCvVersionNumber(signal?: AbortSignal): Promise<number> {
  const index = parseIndex(await readDemoRecord("cvProfiles", demoCvVersionIndexKey, signal));
  return index.last_version + 1;
}

export function readDemoCvVersion(id: string, signal?: AbortSignal): Promise<DemoCvVersion> {
  return withVisitorAccess(signal, async scope => {
    const key = parse(z.uuidv4(), id).toLowerCase();
    const value = await readDemoRecord("cvProfiles", versionKey(key), scope);
    if (value === undefined) throw new DemoCvVersionError("version_not_found");
    const version = parse(versionSchema, value);
    if (version.id !== key) throw new DemoStorageError("invalid");
    return { ...version, bytes: await verifyBytes(version.pdf, version.sha256, scope) };
  });
}

export function saveDemoCvVersion(command: SaveDemoCvVersion, signal?: AbortSignal): Promise<DemoCvVersionSummary> {
  return withVisitorAccess(signal, async scope => {
    const input = parse(saveSchema, command);
    const id = input.requestKey.toLowerCase();
    await verifyBytes(input.pdf, input.description.sha256, scope);
    if (input.alternate) {
      if (input.alternate.language === input.language) throw new DemoCvVersionError("profile_language_unavailable");
      await verifyBytes(input.alternate.pdf, input.alternate.description.sha256, scope);
    }

    return writeDemoCvVersionIndex((value, profiles, store) => {
      const index = parseIndex(value);
      if (index.closed.includes(id)) throw new DemoCvVersionError("request_closed");
      const saved = index.records.find(record => record.id === id);
      if (saved) {
        const receipt = saveReceipt(saved);
        if (saved.duplicate_of || saved.profile_id !== input.profile.id || receipt.profile_revision !== input.profile.revision ||
            saved.template !== input.template || receipt.language !== input.language ||
            receipt.sha256 !== input.description.sha256 || saved.request_name !== input.name ||
            receipt.alternate_sha256 !== input.alternate?.description.sha256) {
          throw new DemoCvVersionError("request_key_conflict");
        }
        return { data: index, result: saved };
      }

      const profile = findProfile(profiles, input.profile);
      const languages = cvProfileLanguages(profile);
      const requested = input.alternate ? [input.language, input.alternate.language] : [input.language];
      if (languages.length !== requested.length || !languages.every(language => requested.includes(language))) {
        throw new DemoCvVersionError("profile_language_unavailable");
      }
      if (input.name !== undefined) assertNameAvailable(index.records, input.name);
      const receipt = {
        profile_revision: input.profile.revision,
        language: input.language,
        sha256: input.description.sha256,
        alternate_sha256: input.alternate?.description.sha256,
      };
      const summary = parse(summarySchema, {
        id,
        kind: "profile",
        version_number: index.last_version + 1,
        ...(input.name === undefined ? {} : { name: input.name, request_name: input.name }),
        profile_id: profile.id,
        ...receipt,
        save_receipt: receipt,
        profile_name: profile.profile_name,
        vacancy_title: null,
        vacancy_company: null,
        template: input.template,
        created_at: new Date().toISOString(),
        byte_size: input.pdf.size,
        available_languages: requested,
        content_revision: 1,
        synced_at: new Date().toISOString(),
      });
      store.put({ ...summary, ...input.description, profile, pdf: input.pdf, alternate: input.alternate, analysis: null }, versionKey(id));
      return {
        data: { ...index, last_version: summary.version_number, records: [...index.records, summary] },
        result: summary,
      };
    }, scope);
  });
}

function readIndexedVersion(record: unknown, summary: DemoCvVersionSummary) {
  const saved = parse(versionSchema, record);
  if (JSON.stringify(parse(summarySchema, saved)) !== JSON.stringify(summary)) {
    throw new DemoStorageError("invalid");
  }
  return saved;
}

export async function renameDemoCvVersion(id: string, name: string, signal?: AbortSignal): Promise<DemoCvVersionSummary> {
  const key = parse(z.uuidv4(), id).toLowerCase();
  const nextName = parse(cvVersionNameSchema, name);
  const recordKey = versionKey(key);
  return writeDemoCvVersionIndex((value, record, store) => {
    const index = parseIndex(value);
    const current = index.records.find(version => version.id === key);
    if (!current) throw new DemoCvVersionError("version_not_found");
    const saved = readIndexedVersion(record, current);

    assertNameAvailable(index.records, nextName, key);
    if (current.name === nextName) return { data: index, result: current };
    const renamed = { ...current, name: nextName };
    store.put({ ...saved, name: nextName }, recordKey);
    return {
      data: { ...index, records: index.records.map(version => version.id === key ? renamed : version) },
      result: renamed,
    };
  }, signal, recordKey);
}

export async function deleteDemoCvVersion(id: string, signal?: AbortSignal): Promise<void> {
  const key = parse(z.uuidv4(), id).toLowerCase();
  return writeDemoCvVersionIndex((value, _profiles, store) => {
    const index = parseIndex(value);
    if (index.closed.includes(key)) return { data: index, result: undefined };
    if (!index.records.some(record => record.id === key)) throw new DemoCvVersionError("version_not_found");
    store.delete(versionKey(key));
    return {
      data: { ...index, records: index.records.filter(record => record.id !== key), closed: [...index.closed, key] },
      result: undefined,
    };
  }, signal);
}

function bytesAsPdf(bytes: CvVerifiedBytes) {
  return new Blob([bytes.buffer], { type: "application/pdf" });
}

async function renderDemoCvVariant(
  profile: ProfileRecord, language: DemoVariant["language"], template: CvPdfTemplate, signal?: AbortSignal, markdown?: string,
) {
  const { generateDemoCvPdf } = await import("./demoCvPdf");
  const document = markdown === undefined
    ? composeDemoCvPdf(profile, language, template)
    : demoCvMarkdownDocument(markdown, language, template);
  return generateDemoCvPdf(profile, { template, language, signal, document });
}

function profileLocale(profile: ProfileRecord, language: DemoVariant["language"]): ProfileRecord {
  const localized = cvProfileForLanguage(profile, language);
  if (!localized) throw new DemoCvVersionError("profile_language_unavailable");
  return localized;
}

export async function renderDemoCvLocales(profile: ProfileRecord, template: CvPdfTemplate, signal?: AbortSignal) {
  const languages = cvProfileLanguages(profile);
  const language = languages.includes("es") ? "es" : languages[0]!;
  const other = languages.find(candidate => candidate !== language);
  const primary = await renderDemoCvVariant(profileLocale(profile, language), language, template, signal);
  let alternate: DemoVariant | undefined;
  if (other) {
    const result = await renderDemoCvVariant(profileLocale(profile, other), other, template, signal);
    alternate = { language: other, description: result.description, pdf: bytesAsPdf(result.bytes) };
  }
  return { language, ...primary, alternate };
}

function savedVariant(version: DemoCvVersion, language: DemoVariant["language"]): DemoVariant {
  if (language === version.language) {
    return { language, description: version, pdf: version.pdf, markdown: version.markdown };
  }
  if (version.alternate?.language !== language) throw new DemoCvVersionError("profile_language_unavailable");
  return version.alternate;
}

function savedProfileLocale(version: DemoCvVersion, language: DemoVariant["language"]): ProfileRecord {
  // Before localized profiles, a saved CV could use English headings over Spanish profile text.
  if (!version.available_languages && !version.profile.content_language && !version.profile.translations) return version.profile;
  return profileLocale(version.profile, language);
}

export function readDemoCvMarkdown(version: DemoCvVersion, language: DemoVariant["language"]) {
  const variant = savedVariant(version, language);
  if (variant.markdown !== undefined) return variant.markdown;
  return demoCvMarkdown(composeDemoCvPdf(savedProfileLocale(version, language), language, "classic"));
}

export function readDemoCvPreview(version: DemoCvVersion, language: DemoVariant["language"], template: CvPdfTemplate, signal: AbortSignal) {
  return withVisitorAccess(signal, async scope => {
    const variant = savedVariant(version, language);
    if (template === version.template) {
      return { description: variant.description, bytes: await verifyBytes(variant.pdf, variant.description.sha256, scope) };
    }
    return renderDemoCvVariant(savedProfileLocale(version, language), language, template, scope, variant.markdown);
  });
}

export function duplicateDemoCvVersion(id: string, requestKey: string, signal?: AbortSignal) {
  const sourceId = parse(z.uuidv4(), id).toLowerCase();
  const sourceKey = versionKey(sourceId);
  const copyId = parse(z.uuidv4(), requestKey).toLowerCase();
  return writeDemoCvVersionIndex((value, record, store) => {
    const index = parseIndex(value);
    if (index.closed.includes(copyId)) throw new DemoCvVersionError("request_closed");
    const existing = index.records.find(row => row.id === copyId);
    if (existing) {
      if (existing.duplicate_of !== sourceId) throw new DemoCvVersionError("request_key_conflict");
      return { data: index, result: existing };
    }
    const original = index.records.find(row => row.id === sourceId);
    if (!original) throw new DemoCvVersionError("version_not_found");
    const source = readIndexedVersion(record, original);
    const summary = parse(summarySchema, {
      ...source, id: copyId, duplicate_of: sourceId, name: undefined, request_name: undefined, save_receipt: undefined,
      version_number: index.last_version + 1, created_at: new Date().toISOString(), content_revision: 1,
    });
    store.put({ ...source, ...summary }, versionKey(copyId));
    return { data: { ...index, last_version: summary.version_number, records: [...index.records, summary] }, result: summary };
  }, signal, sourceKey);
}

function writeDemoCvRevision(
  version: DemoCvVersion, update: Partial<z.output<typeof versionSchema>>,
  signal: AbortSignal, syncProfile?: ProfileRecord,
) {
  const key = versionKey(version.id);
  return writeDemoCvVersionIndex((value, source, store) => {
    const index = parseIndex(value);
    const current = index.records.find(row => row.id === version.id);
    if (!current) throw new DemoCvVersionError("version_not_found");
    if ((current.content_revision ?? 1) !== (version.content_revision ?? 1)) throw new DemoCvVersionError("stale_version");
    const snapshot = syncProfile
      ? version
      : readIndexedVersion(source, current);
    if (syncProfile) findProfile(source, syncProfile);
    const updated = parse(versionSchema, {
      ...snapshot, ...current, ...update, content_revision: (current.content_revision ?? 1) + 1,
      save_receipt: current.duplicate_of ? undefined : saveReceipt(current),
    });
    const summary = parse(summarySchema, updated);
    store.put(updated, key);
    return {
      data: { ...index, records: index.records.map(row => row.id === version.id ? summary : row) },
      result: summary,
    };
  }, signal, syncProfile ? "current" : key);
}

export function syncDemoCvVersion(version: DemoCvVersion, signal?: AbortSignal) {
  return withVisitorAccess(signal, async scope => {
    const rawProfiles = await readDemoRecord("cvProfiles", "current", scope);
    const workspace = rawProfiles === undefined ? undefined : parse(profileWorkspaceSchema, rawProfiles);
    const profile = workspace?.records.find(row => row.id === version.profile_id);
    if (!profile) throw new DemoCvVersionError("profile_not_found");
    const { language, description, bytes, alternate } = await renderDemoCvLocales(profile, version.template, scope);
    return writeDemoCvRevision(version, {
      ...description, profile, profile_revision: profile.revision, profile_name: profile.profile_name,
      language, pdf: bytesAsPdf(bytes), byte_size: bytes.buffer.byteLength, alternate, markdown: undefined,
      alternate_sha256: alternate?.description.sha256, available_languages: alternate ? [language, alternate.language] : [language],
      synced_at: new Date().toISOString(),
    }, scope, profile);
  });
}

export function saveDemoCvMarkdown(version: DemoCvVersion, language: DemoVariant["language"], markdown: string, signal?: AbortSignal) {
  return withVisitorAccess(signal, async scope => {
    const variant = savedVariant(version, language);
    const normalized = normalizeDemoCvMarkdown(markdown);
    const profile = savedProfileLocale(version, language);
    const { description, bytes } = await renderDemoCvVariant(profile, language, version.template, scope, normalized);
    const pdf = bytesAsPdf(bytes);
    const update = variant.language === version.language
      ? { ...description, markdown: normalized, pdf, byte_size: pdf.size }
      : { alternate: { ...variant, description, markdown: normalized, pdf }, alternate_sha256: description.sha256 };
    return writeDemoCvRevision(version, update, scope);
  });
}
