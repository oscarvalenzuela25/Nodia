import { beforeEach, expect, it, vi } from "vitest";
import { accessDemoCvLinkedInContent } from "../../../../demo/demoStorage";
import { readDemoLinkedInContent, writeDemoLinkedInContent } from "../../../../modules/nodiaCv/infrastructure/demoLinkedinContent";
import type { LinkedInContentWrite } from "../../../../modules/nodiaCv/infrastructure/linkedinContentSchema";
import { emptyProfile, profileEditorSchema } from "../../../../modules/nodiaCv/infrastructure/profileSchema";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../demo/demoStorage")>(),
  accessDemoCvLinkedInContent: vi.fn(),
}));

const profileId = "00000000-0000-4000-8000-000000000333";
const profile = {
  ...profileEditorSchema.parse({ ...emptyProfile, profile_name: "Perfil local", full_name: "Persona sintética" }),
  id: profileId, revision: 1, schema_version: 1, created_at: "2026-12-17T12:00:00.000Z", updated_at: "2026-12-17T12:00:00.000Z",
};

const command: LinkedInContentWrite = {
  expected_revision: 0, expected_profile_revision: 1,
  variants: {
    es: { headline: "Ingeniera", about: "" },
    en: { headline: "", about: "", about_link: { label: "Work", url: "https://example.test" } },
  },
  reviewed_languages: [],
};

let profiles: { version: 1; records: (typeof profile)[]; receipts: [] };
let content: unknown;

beforeEach(() => {
  profiles = { version: 1, records: [profile], receipts: [] };
  content = undefined;
  vi.mocked(accessDemoCvLinkedInContent).mockImplementation(async (_id, mode, access) => {
    const { result, next } = access(profiles, content);
    if (mode === "readwrite" && next !== undefined) content = next;
    return result;
  });
});

it("starts from the historical profile language, initializes review per variant and rejects stale revisions", async () => {
  expect(await readDemoLinkedInContent(profileId)).toMatchObject({ revision: 0, profile_revision: 1, primary_language: "es", variants: {} });
  expect(await writeDemoLinkedInContent(profileId, command)).toMatchObject({
    revision: 1,
    variants: { es: { reviewed_profile_revision: 1 }, en: { reviewed_profile_revision: 1 } },
  });
  await expect(writeDemoLinkedInContent(profileId, command)).rejects.toMatchObject({ key: "nodiaCv:stale_linkedin_content" });
  profiles.records = [{ ...profile, revision: 2 }];
  await expect(writeDemoLinkedInContent(profileId, { ...command, expected_revision: 1 }))
    .rejects.toMatchObject({ key: "nodiaCv:stale_profile" });
  expect(await readDemoLinkedInContent(profileId)).toMatchObject({
    revision: 1, profile_revision: 2, variants: { es: { reviewed_profile_revision: 1 }, en: { reviewed_profile_revision: 1 } },
  });
  const edit = { ...command, expected_revision: 1, expected_profile_revision: 2, reviewed_languages: ["es" as const] };
  expect(await writeDemoLinkedInContent(profileId, edit)).toMatchObject({
    revision: 2, variants: { es: { reviewed_profile_revision: 2 }, en: { reviewed_profile_revision: 1 } },
  });
  const before = content;
  expect(await writeDemoLinkedInContent(profileId, { ...edit, expected_revision: 2 })).toHaveProperty("revision", 2);
  expect(content).toBe(before);
});

it("removes an omitted variant and cannot write content for a profile that was deleted or reset", async () => {
  await writeDemoLinkedInContent(profileId, command);
  const edit = { ...command, expected_revision: 1, variants: { es: { headline: "", about: "" } } };
  expect((await writeDemoLinkedInContent(profileId, edit)).variants).toEqual({
    es: { headline: "", about: "", reviewed_profile_revision: 1 },
  });
  profiles.records = [];
  await expect(readDemoLinkedInContent(profileId)).rejects.toMatchObject({ key: "nodiaCv:profile_not_found" });
  await expect(writeDemoLinkedInContent(profileId, { ...edit, expected_revision: 2 }))
    .rejects.toMatchObject({ key: "nodiaCv:profile_not_found" });
});

it("leaves corrupt local content available for recovery rather than replacing it with empty data", async () => {
  const damaged = { schema_version: 7, revision: 1, variants: {} };
  content = damaged;
  await expect(readDemoLinkedInContent(profileId)).rejects.toMatchObject({ code: "invalid" });
  await expect(writeDemoLinkedInContent(profileId, command)).rejects.toMatchObject({ code: "invalid" });
  expect(content).toBe(damaged);
});
