import { z } from "zod";
import {
  DemoStorageError, demoCvVersionIndexKey, readDemoRecord, withVisitorAccess, writeDemoCvVersionIndex,
} from "../../../demo/demoStorage";
import i18n from "../../../translate";
import { cvPdfTemplateSchema } from "./generationSchema";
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
});
const versionSchema = summarySchema.extend({
  ...descriptionSchema.shape,
  analysis: z.null(),
  profile: profileRecordSchema,
  pdf: pdfSchema,
}).refine(({ profile, profile_id, profile_revision, profile_name, pdf, byte_size }) =>
  profile.id === profile_id && profile.revision === profile_revision &&
  profile.profile_name === profile_name && pdf.size === byte_size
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
});
const profileWorkspaceSchema = z.object({ version: z.literal(1), records: z.array(profileRecordSchema) });

export type DemoCvVersionSummary = z.output<typeof summarySchema>;
export type DemoCvVersion = z.output<typeof versionSchema> & { bytes: CvVerifiedBytes };
export type SaveDemoCvVersion = {
  requestKey: string;
  name?: string;
  profile: Pick<ProfileRecord, "id" | "revision">;
  description: CvPdfDescription;
  pdf: Blob;
  template: CvPdfTemplate;
  language: "es" | "en";
};

type ErrorKey = "version_not_found" | "profile_not_found" | "stale_profile" |
  "pdf_integrity_failed" | "request_key_conflict" | "request_closed" | "version_name_conflict";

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

    return writeDemoCvVersionIndex((value, profiles, store) => {
      const index = parseIndex(value);
      if (index.closed.includes(id)) throw new DemoCvVersionError("request_closed");
      const saved = index.records.find(record => record.id === id);
      if (saved) {
        if (saved.profile_id !== input.profile.id || saved.profile_revision !== input.profile.revision ||
            saved.template !== input.template || saved.language !== input.language ||
            saved.sha256 !== input.description.sha256 || saved.request_name !== input.name) {
          throw new DemoCvVersionError("request_key_conflict");
        }
        return { data: index, result: saved };
      }

      const profile = findProfile(profiles, input.profile);
      if (input.name !== undefined) assertNameAvailable(index.records, input.name);
      const summary = parse(summarySchema, {
        id,
        kind: "profile",
        version_number: index.last_version + 1,
        ...(input.name === undefined ? {} : { name: input.name, request_name: input.name }),
        profile_id: profile.id,
        profile_revision: profile.revision,
        profile_name: profile.profile_name,
        vacancy_title: null,
        vacancy_company: null,
        template: input.template,
        language: input.language,
        created_at: new Date().toISOString(),
        sha256: input.description.sha256,
        byte_size: input.pdf.size,
      });
      store.put({ ...summary, ...input.description, profile, pdf: input.pdf, analysis: null }, versionKey(id));
      return {
        data: { ...index, last_version: summary.version_number, records: [...index.records, summary] },
        result: summary,
      };
    }, scope);
  });
}

export async function renameDemoCvVersion(id: string, name: string, signal?: AbortSignal): Promise<DemoCvVersionSummary> {
  const key = parse(z.uuidv4(), id).toLowerCase();
  const nextName = parse(cvVersionNameSchema, name);
  const recordKey = versionKey(key);
  return writeDemoCvVersionIndex((value, record, store) => {
    const index = parseIndex(value);
    const current = index.records.find(version => version.id === key);
    if (!current) throw new DemoCvVersionError("version_not_found");
    const saved = parse(versionSchema, record);
    if (saved.id !== key || saved.sha256 !== current.sha256 || saved.name !== current.name ||
        saved.request_name !== current.request_name) throw new DemoStorageError("invalid");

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
