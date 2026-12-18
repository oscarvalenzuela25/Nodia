import { afterEach, beforeEach, expect, it, vi } from "vitest";
import envs from "../../../../config/.envs";
import { mainInstance } from "../../../../config/api";
import {
  linkedInContentWriteSchema, linkedInVariantInputSchema, linkedinAboutText, putLinkedInContent,
  type LinkedInContent, type LinkedInContentWrite,
} from "../../../../modules/nodiaCv/infrastructure/linkedinContent";

vi.mock("../../../../config/api", () => ({ mainInstance: { get: vi.fn(), put: vi.fn() } }));

const id = "00000000-0000-4000-8000-000000000123";
const command: LinkedInContentWrite = {
  expected_revision: 2,
  expected_profile_revision: 3,
  variants: {
    es: { headline: " Ingeniera ", about: " Trazo APIs.\r\nDiseño datos. ", about_link: { label: " Perfil técnico ", url: " https://example.test/ " } },
  },
  reviewed_languages: ["es"],
};
const content: LinkedInContent = {
  profile_id: id,
  profile_revision: 3,
  primary_language: "es",
  revision: 3,
  variants: {
    es: {
      headline: "Ingeniera",
      about: "Trazo APIs.\nDiseño datos.",
      about_link: { label: "Perfil técnico", url: "https://example.test/" },
      reviewed_profile_revision: 3,
    },
  },
};

const originalApiUrl = envs.API_URL;
beforeEach(() => vi.clearAllMocks());
afterEach(() => { envs.API_URL = originalApiUrl; });

it("normalizes the authored text and copies the selected hyperlink as one plain-text suffix", () => {
  const normalized = linkedInContentWriteSchema.parse(command).variants.es;
  expect(normalized).toEqual({
    headline: "Ingeniera", about: "Trazo APIs.\nDiseño datos.",
    about_link: { label: "Perfil técnico", url: "https://example.test/" },
  });
  expect(linkedinAboutText(normalized!.about, normalized!.about_link)).toBe("Trazo APIs.\nDiseño datos.\n\nPerfil técnico: https://example.test/");
  expect(linkedinAboutText("", normalized!.about_link)).toBe("Perfil técnico: https://example.test/");
});

it("counts Unicode points and includes the suffix in the About limit", () => {
  const headline = "🧪".repeat(220);
  expect(linkedInVariantInputSchema.safeParse({ headline, about: "a".repeat(2600) }).success).toBe(true);
  expect(linkedInVariantInputSchema.safeParse({ headline: headline + "x", about: "" }).success).toBe(false);
  expect(linkedInVariantInputSchema.safeParse({
    headline, about: "a".repeat(2600) + " ", about_link: { label: "Site", url: "https://example.test" },
  }).success).toBe(false);
});

it.each([
  "javascript:alert(1)", "//example.test", "https://foo:bar@example.test",
  "https://example.test/white space", "https:\\example.test", "https://example.test/\n",
])("rejects an unsafe or ambiguous hyperlink (%j)", url => {
  expect(linkedInVariantInputSchema.safeParse({ headline: "", about: "", about_link: { label: "Site", url } }).success).toBe(false);
});

it("requires a remaining variant and reviews only distinct submitted languages", () => {
  expect(linkedInContentWriteSchema.safeParse({ ...command, variants: {}, reviewed_languages: [] }).success).toBe(false);
  expect(linkedInContentWriteSchema.safeParse({ ...command, reviewed_languages: ["es", "es"] }).success).toBe(false);
  expect(linkedInContentWriteSchema.safeParse({ ...command, reviewed_languages: ["en"] }).success).toBe(false);
});

it.each([
  { apiUrl: "https://api.example.test", prefix: "/api/v1" },
  { apiUrl: "https://api.example.test/api/v1", prefix: "" },
])("recognizes a committed lost reply with API base $apiUrl", async ({ apiUrl, prefix }) => {
  envs.API_URL = apiUrl;
  const requestPath = `${prefix}/nodia-cv/profiles/${id}/linkedin-content`;
  vi.mocked(mainInstance.put).mockRejectedValueOnce(new Error("Transport closed"));
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: content });
  await expect(putLinkedInContent(id, command, { version: 77 })).resolves.toEqual(content);
  expect(mainInstance.put).toHaveBeenCalledExactlyOnceWith(
    requestPath, linkedInContentWriteSchema.parse(command),
    expect.objectContaining({ expectedAuthSessionVersion: 77 }),
  );
  expect(mainInstance.get).toHaveBeenCalledExactlyOnceWith(
    requestPath, expect.objectContaining({ expectedAuthSessionVersion: 77 }),
  );
});

it("keeps an ambiguous save failed when the observed state lacks the requested review", async () => {
  const failure = new Error("Transport closed");
  vi.mocked(mainInstance.put).mockRejectedValueOnce(failure);
  vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: {
    ...content, variants: { es: { ...content.variants.es, reviewed_profile_revision: 2 } },
  } });
  await expect(putLinkedInContent(id, command, { version: 77 })).rejects.toBe(failure);
  expect(mainInstance.put).toHaveBeenCalledTimes(1);
});

it("does not reconcile or replay a definitive revision conflict", async () => {
  const failure = { isAxiosError: true, response: { status: 409 } };
  vi.mocked(mainInstance.put).mockRejectedValueOnce(failure);
  await expect(putLinkedInContent(id, command, { version: 77 })).rejects.toBe(failure);
  expect(mainInstance.get).not.toHaveBeenCalled();
  expect(mainInstance.put).toHaveBeenCalledTimes(1);
});
