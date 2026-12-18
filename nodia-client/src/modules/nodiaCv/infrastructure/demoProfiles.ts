import { z } from "zod";
import { DemoStorageError, demoLinkedInContentKey, readDemoRecord, writeDemoAggregate } from "../../../demo/demoStorage";
import {
  profileEditorSchema, profileRecordSchema,
  type CvContentLanguage, type ProfileInput, type ProfileLocaleInput, type ProfileLocaleRecord, type ProfileRecord,
} from "./profileSchema";
import type { ProfileWrite } from "./profiles";

export const demoCvProfilesKey = ["demo", "cv-profiles"] as const;

const receiptSchema = z.object({
  requestKey: z.uuidv4(),
  profileId: z.uuidv4(),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
});
const workspaceSchema = z.object({
  version: z.literal(1),
  records: z.array(profileRecordSchema),
  receipts: z.array(receiptSchema),
});

type Workspace = z.infer<typeof workspaceSchema>;
type ProfileErrorKey = "profile_not_found" | "stale_profile" | "invalid_profile_entry" | "request_closed" | "request_key_conflict";

export class DemoProfileError extends DemoStorageError {
  readonly key: `nodiaCv:${ProfileErrorKey}`;

  constructor(key: ProfileErrorKey) {
    super(key === "invalid_profile_entry" ? "invalid" : "conflict");
    this.key = `nodiaCv:${key}`;
  }
}

function parseWorkspace(value: unknown): Workspace {
  if (value === undefined) return { version: 1, records: [], receipts: [] };
  const state = workspaceSchema.safeParse(value);
  if (!state.success) throw new DemoStorageError("invalid", state.error);
  const ids = new Set(state.data.records.map(profile => profile.id));
  const requests = new Set(state.data.receipts.map(receipt => receipt.requestKey));
  if (ids.size !== state.data.records.length || requests.size !== state.data.receipts.length) throw new DemoStorageError("invalid");
  return state.data;
}

function assignEntryIds<T extends { id?: string }>(rows: T[], previous: readonly { id: string }[]): (T & { id: string })[] {
  const availableIds = new Set(previous.map(row => row.id));
  return rows.map(row => {
    const existingId = row.id?.toLowerCase();
    if (existingId !== undefined && !availableIds.delete(existingId)) throw new DemoProfileError("invalid_profile_entry");
    return { ...row, id: existingId ?? crypto.randomUUID() };
  });
}

function withLocaleEntryIds(input: ProfileLocaleInput, previous?: ProfileLocaleRecord): ProfileLocaleRecord {
  return {
    ...input,
    experiences: assignEntryIds(input.experiences, previous?.experiences ?? []),
    projects: assignEntryIds(input.projects, previous?.projects ?? []),
    skill_areas: assignEntryIds(input.skill_areas, previous?.skill_areas ?? []),
    education: assignEntryIds(input.education, previous?.education ?? []),
    certifications: assignEntryIds(input.certifications, previous?.certifications ?? []),
    languages: assignEntryIds(input.languages, previous?.languages ?? []),
    additional_sections: assignEntryIds(input.additional_sections, previous?.additional_sections ?? []),
    work_references: input.work_references && assignEntryIds(input.work_references, previous?.work_references ?? []),
  };
}


function nextRecord(input: ProfileInput, previous?: ProfileRecord): ProfileRecord {
  const { content_language, translations, profile_name, full_name, ...primary } = input;
  const legacy = content_language === undefined && translations === undefined;
  const previousLanguage = previous?.content_language ?? "es";
  const language = legacy ? previousLanguage : content_language ?? "es";
  const secondary = language === "es" ? "en" : "es";
  const previousLocale = (locale: CvContentLanguage) =>
    locale === previousLanguage ? previous : previous?.translations?.[locale];
  const translation = legacy ? previous?.translations?.[secondary] : translations?.[secondary];

  const now = new Date().toISOString();
  return {
    profile_name, full_name,
    ...withLocaleEntryIds(primary, previousLocale(language)),
    ...(language === "en" ? { content_language: language } : {}),
    ...(translation ? { translations: { [secondary]: withLocaleEntryIds(translation, previousLocale(secondary)) } } : {}),
    id: previous?.id ?? crypto.randomUUID(),
    schema_version: 1,
    revision: previous ? previous.revision + 1 : 1,
    created_at: previous?.created_at ?? now,
    updated_at: now,
  };
}

async function fingerprint(input: ProfileInput): Promise<string> {
  // Retain the canonical field order and default Spanish used by historical receipts.
  const { content_language, translations, ...primary } = input;
  const bytes = new TextEncoder().encode(JSON.stringify({
    ...primary,
    ...(content_language === "en" ? { content_language } : {}),
    ...(translations?.es || translations?.en ? { translations } : {}),
  }));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

function requireProfile(records: ProfileRecord[], id: string): ProfileRecord {
  const profile = records.find(record => record.id === id);
  if (!profile) throw new DemoProfileError("profile_not_found");
  return profile;
}

export async function readDemoProfiles(signal?: AbortSignal): Promise<ProfileRecord[]> {
  const { records } = parseWorkspace(await readDemoRecord("cvProfiles", "current", signal));
  return records.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.id.localeCompare(a.id));
}

export function readStoredDemoProfile(value: unknown, id: string): ProfileRecord {
  return requireProfile(parseWorkspace(value).records, id);
}

export async function readDemoProfile(id: string, signal?: AbortSignal): Promise<ProfileRecord> {
  return readStoredDemoProfile(await readDemoRecord("cvProfiles", "current", signal), id);
}

export async function writeDemoProfile(command: ProfileWrite, signal?: AbortSignal): Promise<ProfileRecord | undefined> {
  signal?.throwIfAborted();
  if (command.kind === "delete") {
    return writeDemoAggregate("cvProfiles", (current, transaction) => {
      const data = parseWorkspace(current);
      const profile = requireProfile(data.records, command.id);
      if (profile.revision !== command.revision) throw new DemoProfileError("stale_profile");
      data.records = data.records.filter(record => record.id !== profile.id);
      transaction.objectStore("cvProfiles").delete(demoLinkedInContentKey(profile.id));
      for (const receipt of data.receipts) {
        if (receipt.profileId === profile.id) receipt.fingerprint = null;
      }
      return { data, result: undefined };
    }, signal);
  }

  const validated = profileEditorSchema.safeParse(command.input);
  if (!validated.success) throw new DemoStorageError("invalid", validated.error);
  const input = validated.data;

  if (command.kind === "update") {
    return writeDemoAggregate("cvProfiles", current => {
      const data = parseWorkspace(current);
      const previous = requireProfile(data.records, command.id);
      if (previous.revision !== command.revision) throw new DemoProfileError("stale_profile");
      const profile = nextRecord(input, previous);
      data.records = data.records.map(record => record.id === profile.id ? profile : record);
      return { data, result: profile };
    }, signal);
  }

  const request = z.uuidv4().safeParse(command.requestKey);
  if (!request.success) throw new DemoStorageError("invalid", request.error);
  const requestKey = request.data.toLowerCase();
  const inputHash = await fingerprint(input);
  return writeDemoAggregate("cvProfiles", current => {
    const data = parseWorkspace(current);
    const receipt = data.receipts.find(existing => existing.requestKey === requestKey);
    if (receipt) {
      if (receipt.fingerprint === null) throw new DemoProfileError("request_closed");
      if (receipt.fingerprint !== inputHash) throw new DemoProfileError("request_key_conflict");
      return { data, result: requireProfile(data.records, receipt.profileId) };
    }
    const profile = nextRecord(input);
    data.records.push(profile);
    data.receipts.push({ requestKey, profileId: profile.id, fingerprint: inputHash });
    return { data, result: profile };
  }, signal);
}
