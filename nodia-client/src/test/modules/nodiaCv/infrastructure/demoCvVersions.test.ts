import { Blob as NodeBlob } from "node:buffer";
import { createHash, webcrypto } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  demoCvVersionIndexKey, readDemoRecord, withVisitorAccess, writeDemoCvVersionIndex,
} from "../../../../demo/demoStorage";
import {
  deleteDemoCvVersion, duplicateDemoCvVersion, listDemoCvVersions, nextDemoCvVersionNumber, readDemoCvMarkdown,
  readDemoCvVersion, renameDemoCvVersion, saveDemoCvMarkdown, saveDemoCvVersion, syncDemoCvVersion, type SaveDemoCvVersion,
} from "../../../../modules/nodiaCv/infrastructure/demoCvVersions";
import { generateDemoCvPdf } from "../../../../modules/nodiaCv/infrastructure/demoCvPdf";
import { emptyProfile, profileRecordSchema } from "../../../../modules/nodiaCv/infrastructure/profileSchema";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../demo/demoStorage")>(),
  readDemoRecord: vi.fn(),
  withVisitorAccess: vi.fn(),
  writeDemoCvVersionIndex: vi.fn(),
}));
vi.mock("../../../../modules/nodiaCv/infrastructure/demoCvPdf", () => ({ generateDemoCvPdf: vi.fn() }));

const firstId = "00000000-0000-4000-8000-000000000001";
const secondId = "00000000-0000-4000-8000-000000000002";
const profileId = "00000000-0000-4000-8000-000000000010";
const newProfileId = "00000000-0000-4000-8000-000000000011";
const profile = profileRecordSchema.parse({
  ...emptyProfile,
  id: profileId, schema_version: 1, revision: 1,
  profile_name: "Perfil local", full_name: "Persona de prueba",
  created_at: "2026-12-08T14:00:00.000Z", updated_at: "2026-12-08T14:00:00.000Z",
});

function candidate(requestKey = firstId, contents = "%PDF-1.4\nPDF de prueba para esta transacción"): SaveDemoCvVersion {
  return {
    requestKey, profile, language: "es", template: "professional",
    description: {
      format: "a4", renderer: "test", sha256: createHash("sha256").update(contents).digest("hex"),
      page_count: 1, extracted_text: "Persona de prueba", missing_contact: true,
    },
    pdf: new Blob([contents], { type: "application/pdf" }),
  };
}

let store: Map<IDBValidKey, unknown>;
function replaceProfile(overrides: Partial<typeof profile>) {
  store.set("current", { version: 1, records: [{ ...profile, ...overrides }] });
}

beforeEach(() => {
  store = new Map();
  replaceProfile({});
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal("crypto", webcrypto);
  vi.mocked(readDemoRecord).mockImplementation(async (_name, key) => store.get(key));
  vi.mocked(generateDemoCvPdf).mockImplementation(async (_source, options) => {
    const document = options.document;
    if (!document) throw new Error("Expected a composed PDF document");
    const text = document.blocks.map(block => block.text).join("\n");
    const rendered = new TextEncoder().encode("%PDF-1.4\n" + text);
    const sha256 = createHash("sha256").update(rendered).digest("hex");
    return {
      description: {
        format: "a4", renderer: "test", page_count: 1, extracted_text: text,
        missing_contact: document.missing_contact, sha256,
      },
      bytes: { sha256, buffer: rendered.buffer },
      // The document content is asserted through the bytes and description.
    };
  });
  vi.mocked(withVisitorAccess).mockImplementation(async (signal, run) => {
    signal?.throwIfAborted();
    return run(signal ?? new AbortController().signal);
  });
  vi.mocked(writeDemoCvVersionIndex).mockImplementation(async (update, signal, relatedKey = "current") => {
    signal?.throwIfAborted();
    const next = new Map(store);
    const txn = {
      put: (value: unknown, key: IDBValidKey) => next.set(key, value),
      delete: (key: IDBValidKey) => next.delete(key),
    } as unknown as IDBObjectStore;
    const commit = update(store.get(demoCvVersionIndexKey), store.get(relatedKey), txn);
    next.set(demoCvVersionIndexKey, commit.data);
    store = next;
    return commit.result;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("reopens the exact reviewed bytes and frozen profile after the source profile changes", async () => {
  expect(await listDemoCvVersions()).toEqual([]);
  const input = candidate();
  const saved = await saveDemoCvVersion(input);
  expect(saved).toMatchObject({
    id: firstId, kind: "profile", version_number: 1, profile_name: "Perfil local",
    template: "professional", language: "es", sha256: input.description.sha256,
  });
  expect(await listDemoCvVersions()).toEqual([saved]);
  expect(await listDemoCvVersions()).not.toHaveProperty("0.pdf");
  replaceProfile({ revision: 2, profile_name: "Nombre actualizado" });

  const opened = await readDemoCvVersion(saved.id);
  expect(opened.profile).toEqual(profile);
  expect(opened.extracted_text).toBe("Persona de prueba");
  expect(opened.bytes).toEqual({ buffer: await input.pdf.arrayBuffer(), sha256: input.description.sha256 });
});

it("replays the same save once, refuses a different PDF for the same request, and never restores deleted bytes on replay", async () => {
  const command = candidate();
  const [saved, replayed] = await Promise.all([saveDemoCvVersion(command), saveDemoCvVersion(command)]);
  expect(replayed).toEqual(saved);
  expect(await listDemoCvVersions()).toHaveLength(1);
  await expect(saveDemoCvVersion(candidate(firstId, "%PDF-1.5\nOtra versión")))
    .rejects.toMatchObject({ key: "nodiaCv:request_key_conflict" });

  await deleteDemoCvVersion(firstId);
  await deleteDemoCvVersion(firstId);
  expect(await listDemoCvVersions()).toEqual([]);
  expect(store.has(`cv-version:${firstId}`)).toBe(false);
  await expect(readDemoCvVersion(firstId)).rejects.toMatchObject({ key: "nodiaCv:version_not_found" });
  await expect(saveDemoCvVersion(command)).rejects.toMatchObject({ key: "nodiaCv:request_closed" });
  expect(await saveDemoCvVersion(candidate(secondId))).toMatchObject({ version_number: 2 });
});

it("rejects the stale profile revision in the write and rejects an old preview after resetting the demo", async () => {
  const preview = candidate();
  replaceProfile({ revision: 2 });
  await expect(saveDemoCvVersion(preview)).rejects.toMatchObject({ key: "nodiaCv:stale_profile" });
  expect(await listDemoCvVersions()).toEqual([]);

  store.clear();
  replaceProfile({ id: newProfileId });
  await expect(saveDemoCvVersion(preview)).rejects.toMatchObject({ key: "nodiaCv:profile_not_found" });
  expect(await listDemoCvVersions()).toEqual([]);
  expect(store.has(`cv-version:${firstId}`)).toBe(false);
});

it("rejects mismatched content before committing and validates downloaded bytes again on open", async () => {
  const input = candidate();
  const changed = candidate(firstId, "%PDF-1.4\nContenido diferente");
  await expect(saveDemoCvVersion({ ...input, pdf: changed.pdf })).rejects.toMatchObject({
    key: "nodiaCv:pdf_integrity_failed",
  });
  expect(writeDemoCvVersionIndex).not.toHaveBeenCalled();

  await saveDemoCvVersion(input);
  const key = `cv-version:${firstId}`;
  const saved = store.get(key) as Record<string, unknown>;
  store.set(key, { ...saved, pdf: new Blob([new Uint8Array(input.pdf.size)], { type: "application/pdf" }) });
  await expect(readDemoCvVersion(firstId)).rejects.toMatchObject({ key: "nodiaCv:pdf_integrity_failed" });
});

it("normalizes names, rejects duplicates and renames without modifying the PDF or save receipt", async () => {
  const original = { ...candidate(), name: "  Ingenieri\u0301a  " };
  expect(await nextDemoCvVersionNumber()).toBe(1);
  const saved = await saveDemoCvVersion(original);
  expect(saved.name).toBe("Ingeniería");

  await expect(saveDemoCvVersion({ ...candidate(secondId), name: "INGENIERÍA" }))
    .rejects.toMatchObject({ key: "nodiaCv:version_name_conflict" });
  expect(await nextDemoCvVersionNumber()).toBe(2);
  await saveDemoCvVersion({ ...candidate(secondId), name: "Portafolio" });

  await expect(renameDemoCvVersion(firstId, " pOrTaFoLiO ")).rejects
    .toMatchObject({ key: "nodiaCv:version_name_conflict" });
  const renamed = await renameDemoCvVersion(firstId, " Ingeniería de plataforma ");
  expect(renamed).toMatchObject({ id: firstId, name: "Ingeniería de plataforma", sha256: saved.sha256 });
  expect(await renameDemoCvVersion(firstId, renamed.name!)).toEqual(renamed);
  expect(await saveDemoCvVersion(original)).toEqual(renamed);
  await expect(saveDemoCvVersion({ ...original, name: renamed.name }))
    .rejects.toMatchObject({ key: "nodiaCv:request_key_conflict" });

  const reopened = await readDemoCvVersion(firstId);
  expect(reopened.name).toBe(renamed.name);
  expect(reopened.profile).toEqual(profile);
  expect(reopened.bytes).toEqual({ buffer: await original.pdf.arrayBuffer(), sha256: saved.sha256 });
});

it("reserves both localized labels of a legacy version until that version is renamed", async () => {
  await saveDemoCvVersion(candidate());
  for (const name of ["versión 1 · cv general", "Version 1 · General CV"]) {
    await expect(saveDemoCvVersion({ ...candidate(secondId), name }))
      .rejects.toMatchObject({ key: "nodiaCv:version_name_conflict" });
  }
  await renameDemoCvVersion(firstId, "Archivo histórico");
  const saved = await saveDemoCvVersion({ ...candidate(secondId), name: "Versión 1 · CV general" });
  expect(saved.version_number).toBe(2);
});

it("keeps a historical save request idempotent after synchronizing to a different language", async () => {
  const original = candidate();
  const saved = await saveDemoCvVersion(original);
  const key = `cv-version:${saved.id}`;
  const readHistorical = (value: unknown) => ({
    ...(value as Record<string, unknown>), available_languages: undefined,
    save_receipt: undefined, content_revision: undefined, synced_at: undefined,
  });
  store.set(key, readHistorical(store.get(key)));
  store.set(demoCvVersionIndexKey, { version: 1, last_version: 1, records: [readHistorical(saved)], closed: [] });
  const opened = await readDemoCvVersion(saved.id);
  replaceProfile({ revision: 2, content_language: "en", professional_title: "Platform engineer" });

  const synced = await syncDemoCvVersion(opened);
  expect(synced).toMatchObject({
    id: saved.id, language: "en", available_languages: ["en"], profile_revision: 2, content_revision: 2,
  });
  expect((await readDemoCvVersion(saved.id)).extracted_text).toContain("Platform engineer");
  expect(await saveDemoCvVersion(original)).toEqual(synced);
  await expect(saveDemoCvVersion(candidate(firstId, "%PDF-1.4\nOtro archivo")))
    .rejects.toMatchObject({ key: "nodiaCv:request_key_conflict" });
});

it("removes disabled items when synchronizing a demo CV and keeps their values in the saved profile", async () => {
  const contact = { github_url: "https://example.invalid/github", portfolio_url: "https://example.invalid/portfolio" };
  const experience = { id: newProfileId, company: "Equipo editorial", position: "Diseño", status: undefined,
    highlights: [], technologies: ["Figma"] };
  const project = { id: newProfileId, name: "Catálogo", contributions: [], technologies: ["Penpot"] };
  const included = { main_stack: ["Storybook"], contact, experiences: [experience], projects: [project] };
  replaceProfile(included);
  const saved = await saveDemoCvVersion(candidate());
  await syncDemoCvVersion(await readDemoCvVersion(saved.id));
  const visible = await readDemoCvVersion(saved.id);
  const optionalContent = ["Storybook", contact.github_url, contact.portfolio_url, "Figma", "Penpot"];
  for (const text of optionalContent) expect(visible.extracted_text).toContain(text);

  const excluded = {
    ...included, revision: 2, include_main_stack: false,
    contact: { ...contact, include_github_url: false, include_portfolio_url: false },
    experiences: [{ ...experience, include_technologies: false }],
    projects: [{ ...project, include_technologies: false }],
  };
  replaceProfile(excluded);
  await syncDemoCvVersion(visible);
  const synced = await readDemoCvVersion(saved.id);
  expect(synced).toMatchObject({ id: saved.id, missing_contact: true });
  for (const text of optionalContent) expect(synced.extracted_text).not.toContain(text);
  expect(synced.extracted_text).toContain("Equipo editorial");
  expect(synced.extracted_text).toContain("Catálogo");
  expect(synced.profile).toMatchObject(excluded);
});

it("duplicates both exact variants and rejects a stale sync after a manual edit", async () => {
  const locale = {
    professional_title: "Frontend engineer", main_stack: [], contact: {},
    experiences: [], projects: [], skill_areas: [], education: [], certifications: [], languages: [], additional_sections: [],
    work_references: undefined,
  };
  replaceProfile({ translations: { en: locale } });
  const input = candidate();
  await expect(saveDemoCvVersion(input)).rejects.toMatchObject({ key: "nodiaCv:profile_language_unavailable" });
  const other = candidate(secondId, "%PDF-1.4\nAlternate English version");
  const bilingual = { ...input, alternate: { language: "en" as const, description: other.description, pdf: other.pdf } };
  const saved = await saveDemoCvVersion(bilingual);
  const original = await readDemoCvVersion(saved.id);

  const edited = await saveDemoCvMarkdown(original, "en", "# Amy Example\r\n\r\n**Platform engineer**");
  await expect(syncDemoCvVersion(original)).rejects.toMatchObject({ key: "nodiaCv:stale_version" });
  expect(await saveDemoCvVersion(bilingual)).toEqual(edited);
  const current = await readDemoCvVersion(saved.id);
  expect(current.bytes).toEqual(original.bytes);
  expect(readDemoCvMarkdown(current, "en")).toBe("# Amy Example\n\n**Platform engineer**");

  const copy = await duplicateDemoCvVersion(saved.id, secondId);
  const copied = await readDemoCvVersion(copy.id);
  expect(await duplicateDemoCvVersion(saved.id, secondId)).toEqual(copy);
  expect(copied.bytes).toEqual(current.bytes);
  expect(copied.alternate).toEqual(current.alternate);
  expect(copied.duplicate_of).toBe(saved.id);
  expect(copied.available_languages).toEqual(["es", "en"]);
});
