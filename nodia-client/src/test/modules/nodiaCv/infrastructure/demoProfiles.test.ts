import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readDemoRecord, writeDemoAggregate } from "../../../../demo/demoStorage";
import { readDemoProfile, readDemoProfiles, writeDemoProfile } from "../../../../modules/nodiaCv/infrastructure/demoProfiles";
import { emptyProfile, profileEditorSchema, profileEditorValues } from "../../../../modules/nodiaCv/infrastructure/profileSchema";
import { cvAddProfileLanguage, cvProfileForLanguage, cvProfileLanguages, cvRemoveProfileLanguage } from "../../../../modules/nodiaCv/infrastructure/profileLocales";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../demo/demoStorage")>(),
  readDemoRecord: vi.fn(),
  writeDemoAggregate: vi.fn(),
}));

const firstRequest = "00000000-0000-4000-8000-000000000001";
const copyRequest = "00000000-0000-4000-8000-000000000002";
const profileInput = profileEditorSchema.parse({
  ...emptyProfile,
  profile_name: "Perfil local",
  full_name: "Persona de prueba",
  experiences: [
    { company: "Primera", position: "Ingeniería", highlights: [], technologies: [] },
    { company: "Segunda", position: "Diseño", highlights: [], technologies: [] },
  ],
  work_references: [{ full_name: "Persona de referencia", phone: "+1 202 555 0100", include_in_general_cv: true }],
});

let persisted: unknown;
const deleteExtraRecord = vi.fn();

beforeEach(() => {
  persisted = undefined;
  vi.stubGlobal("crypto", webcrypto);
  vi.mocked(readDemoRecord).mockImplementation(async () => persisted);
  vi.mocked(writeDemoAggregate).mockImplementation(async (_store, update) => {
    const committed = update(persisted, {
      objectStore: vi.fn(() => ({ delete: deleteExtraRecord })),
    } as unknown as IDBTransaction);
    persisted = committed.data;
    return committed.result;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("preserves row IDs and order during an edit and assigns different IDs to a copied profile", async () => {
  const created = await writeDemoProfile({ kind: "create", requestKey: firstRequest, input: profileInput });
  if (!created) throw new Error("Expected a profile");
  const edited = await writeDemoProfile({
    kind: "update", id: created.id, revision: created.revision,
    input: {
      ...profileInput,
      experiences: [...created.experiences].reverse(),
      work_references: created.work_references,
    },
  });
  if (!edited) throw new Error("Expected an updated profile");
  expect(edited.revision).toBe(2);
  expect((await readDemoProfile(edited.id)).experiences.map(row => row.id)).toEqual(created.experiences.map(row => row.id).reverse());
  expect(edited.work_references?.[0]?.id).toBe(created.work_references?.[0]?.id);

  const copyInput = profileEditorSchema.parse(profileEditorValues(edited, "Copia local"));
  const copied = await writeDemoProfile({ kind: "create", requestKey: copyRequest, input: copyInput });
  expect(copied?.id).not.toBe(edited.id);
  expect(copied?.experiences.map(row => row.company)).toEqual(["Segunda", "Primera"]);
  expect(copied?.experiences.every(row => !edited.experiences.some(source => source.id === row.id))).toBe(true);
  expect(copied?.work_references?.[0]).toMatchObject({ full_name: "Persona de referencia", include_in_general_cv: true });
  expect(copied?.work_references?.[0]?.id).not.toBe(edited.work_references?.[0]?.id);
});

it("keeps create idempotent across retries and refuses a stale delete or replay after removal", async () => {
  const create = { kind: "create" as const, requestKey: firstRequest, input: profileInput };
  const profile = await writeDemoProfile(create);
  if (!profile) throw new Error("Expected a profile");
  expect(await writeDemoProfile(create)).toEqual(profile);
  await expect(writeDemoProfile({ ...create, input: { ...profileInput, full_name: "Otra persona" } }))
    .rejects.toMatchObject({ key: "nodiaCv:request_key_conflict" });
  await expect(writeDemoProfile({ kind: "delete", id: profile.id, revision: profile.revision + 1 }))
    .rejects.toMatchObject({ key: "nodiaCv:stale_profile" });
  expect(await readDemoProfiles()).toEqual([profile]);

  await writeDemoProfile({ kind: "delete", id: profile.id, revision: profile.revision });
  expect(deleteExtraRecord).toHaveBeenCalledExactlyOnceWith("linkedin-content:v1:" + profile.id);
  await expect(writeDemoProfile(create)).rejects.toMatchObject({ key: "nodiaCv:request_closed" });
  expect(await readDemoProfiles()).toEqual([]);
});

it("reports invalid persisted data and leaves it available for recovery", async () => {
  const damaged = { version: 1, records: [{ id: "broken" }], receipts: [] };
  persisted = damaged;
  await expect(readDemoProfiles()).rejects.toMatchObject({ code: "invalid" });
  expect(persisted).toBe(damaged);
});

it("persists independent locale entries and keeps the English IDs after removing Spanish", async () => {
  const created = await writeDemoProfile({ kind: "create", requestKey: firstRequest, input: profileInput });
  if (!created) throw new Error("Expected a profile");
  const bilingual = cvAddProfileLanguage(profileEditorValues(created), "en");
  const translation = bilingual.translations?.en;
  if (!translation) throw new Error("Expected a translation");
  translation.experiences[0].position = "Engineer";

  const edited = await writeDemoProfile({
    kind: "update", id: created.id, revision: created.revision, input: profileEditorSchema.parse(bilingual),
  });
  if (!edited) throw new Error("Expected an updated profile");
  const restored = await readDemoProfile(edited.id);
  expect(cvProfileLanguages(restored)).toEqual(["es", "en"]);
  expect(restored.experiences[0]).toMatchObject({ id: created.experiences[0].id, position: "Ingeniería" });
  const translated = cvProfileForLanguage(restored, "en")?.experiences[0];
  expect(translated?.position).toBe("Engineer");
  expect(translated?.id).not.toBe(restored.experiences[0].id);

  const englishOnly = cvRemoveProfileLanguage(profileEditorValues(restored), "es");
  await writeDemoProfile({
    kind: "update", id: restored.id, revision: restored.revision, input: profileEditorSchema.parse(englishOnly),
  });
  const reloaded = await readDemoProfile(restored.id);
  expect(cvProfileLanguages(reloaded)).toEqual(["en"]);
  expect(cvProfileForLanguage(reloaded, "es")).toBeUndefined();
  expect(reloaded.experiences[0]).toEqual(translated);
});
