import { z } from "zod";
import { accessDemoCvLinkedInContent, DemoStorageError } from "../../../demo/demoStorage";
import { readStoredDemoProfile } from "./demoProfiles";
import {
  linkedInContentSchema, linkedInContentWriteSchema, linkedInVariantsSchema, linkedinSavedVariants,
  linkedinSameVariants, type LinkedInContent, type LinkedInContentWrite,
} from "./linkedinContentSchema";

const storedLinkedInContent = z.strictObject({
  schema_version: z.literal(1),
  revision: z.int().positive().max(2_147_483_647),
  variants: linkedInVariantsSchema,
});

type ErrorKey = "invalid_linkedin_content" | "stale_linkedin_content" | "stale_profile";

export class DemoLinkedInContentError extends DemoStorageError {
  readonly key: `nodiaCv:${ErrorKey}`;

  constructor(key: ErrorKey, cause?: unknown) {
    super(key === "invalid_linkedin_content" ? "invalid" : "conflict", cause);
    this.key = `nodiaCv:${key}`;
  }
}

function readRecord(id: string, profiles: unknown, content: unknown): LinkedInContent {
  const profile = readStoredDemoProfile(profiles, id);
  const identity = {
    profile_id: profile.id,
    profile_revision: profile.revision,
    primary_language: profile.content_language ?? "es",
  } as const;
  if (content === undefined) return { ...identity, revision: 0, variants: {} };
  const stored = storedLinkedInContent.safeParse(content);
  if (!stored.success) throw new DemoStorageError("invalid", stored.error);
  const { revision, variants } = stored.data;
  const record = linkedInContentSchema.safeParse({ ...identity, revision, variants });
  if (!record.success) throw new DemoStorageError("invalid", record.error);
  return record.data;
}

export function readDemoLinkedInContent(profileId: string, signal?: AbortSignal): Promise<LinkedInContent> {
  return accessDemoCvLinkedInContent(profileId, "readonly", (profiles, content) => ({
    result: readRecord(profileId, profiles, content),
  }), signal);
}

export function writeDemoLinkedInContent(
  profileId: string, input: LinkedInContentWrite, signal?: AbortSignal,
): Promise<LinkedInContent> {
  const parsed = linkedInContentWriteSchema.safeParse(input);
  if (!parsed.success) return Promise.reject(new DemoLinkedInContentError("invalid_linkedin_content", parsed.error));
  const command = parsed.data;
  return accessDemoCvLinkedInContent(profileId, "readwrite", (profiles, content) => {
    const current = readRecord(profileId, profiles, content);
    if (current.profile_revision !== command.expected_profile_revision) throw new DemoLinkedInContentError("stale_profile");
    if (current.revision !== command.expected_revision) throw new DemoLinkedInContentError("stale_linkedin_content");
    const variants = linkedinSavedVariants(command, current.variants);
    if (linkedinSameVariants(current.variants, variants)) return { result: current };
    const revision = current.revision + 1;
    return {
      result: { ...current, revision, variants },
      next: { schema_version: 1, revision, variants },
    };
  }, signal);
}
