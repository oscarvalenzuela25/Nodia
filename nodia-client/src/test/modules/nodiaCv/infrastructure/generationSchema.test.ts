import { describe, expect, it } from "vitest";
import {
  cvEligibilitySchema,
  cvGenerationSchema,
  cvInputIdentity,
  cvOfferMaxBytes,
  cvOfferSchema,
  cvPollInterval,
  receivedCvIntent,
  type CvGenerationInput,
  type CvGenerationIntent,
} from "../../../../modules/nodiaCv/infrastructure/generationSchema";

const input: CvGenerationInput = {
  request_key: "ebf95073-9ac2-42c0-8593-b248f3c3dc2a",
  profile_id: "d0965fae-f55e-4d48-8fe6-49d0ae10f605",
  profile_revision: 1,
  language: "es",
  vacancy_title: "Desarrollo",
  vacancy_company: "",
  offer_text: "TypeScript y Kubernetes.",
  selection: { connection_id: "9", mode: "api_key", model_id: "synthetic", effort_id: "medium" },
};
const receipt = {
  id: "785f8c57-e2c8-4d57-ba88-4eb2fae752c2",
  state: "ready",
  profile_id: input.profile_id,
  profile_revision: input.profile_revision,
  language: input.language,
  vacancy_title: input.vacancy_title,
  vacancy_company: null,
  selection: input.selection,
  created_at: "2026-11-24T12:00:00.000Z",
  expires_at: "2026-11-25T12:00:00.000Z",
  error_code: null,
  draft: {
    schemaVersion: 1,
    locale: "es",
    selectedFacts: [{ id: "e1", groupId: "g1", section: "profile", field: "main_stack", text: "TypeScript" }],
    remainingFacts: [],
    requirements: [
      { id: "r1", quote: "TypeScript", kind: "required", coverage: "supported", evidenceIds: ["e1"] },
    ],
  },
  review: { revision: 1, included_fact_ids: ["e1"], evidence: [] },
};

describe("Nodia CV generation contract", () => {
  it("accepts preflight failures without treating them as qualified and requires a complete accepted receipt", () => {
    const selection = { ...input.selection, mode: "agentic" as const };
    const pending = { selection, configured: null, qualified: false, eligible: false, checked_at: null };
    for (const reason_code of [
      "agentic_transport_unavailable",
      "codex_runtime_unavailable",
      "codex_session_required",
      "codex_session_unverified",
      "codex_model_unavailable",
      "codex_effort_unavailable",
      "codex_profile_busy",
      "codex_usage_unavailable",
      "qualification_required",
    ]) {
      expect(cvEligibilitySchema.safeParse({ ...pending, reason_code }).success).toBe(true);
      expect(cvEligibilitySchema.safeParse({ ...pending, reason_code, qualified: true }).success).toBe(false);
    }
    const accepted = { ...pending, reason_code: "qualified", configured: true, qualified: true, eligible: true };
    expect(cvEligibilitySchema.safeParse(accepted).success).toBe(false);
    expect(cvEligibilitySchema.safeParse({ ...accepted, checked_at: receipt.created_at }).success).toBe(true);
    expect(cvEligibilitySchema.safeParse({ ...pending, reason_code: "qualified" }).success).toBe(false);
  });

  it("accepts an available exact selection without a prior CV receipt and rejects contradictory evidence", () => {
    const available = {
      selection: { ...input.selection, mode: "agentic", model_id: "synthetic-first-attempt" },
      reason_code: "available",
      configured: true,
      eligible: true,
      qualified: false,
      checked_at: null,
    };
    expect(cvEligibilitySchema.parse(available)).toEqual(available);
    expect(cvEligibilitySchema.safeParse({ ...available, qualified: true }).success).toBe(false);
    expect(cvEligibilitySchema.safeParse({ ...available, eligible: false }).success).toBe(false);
    expect(cvEligibilitySchema.safeParse({ ...available, checked_at: receipt.created_at }).success).toBe(false);
  });

  it("distinguishes edits of the offer, revision, and exact selection without comparing request keys", () => {
    const current = cvInputIdentity(input);
    const duplicate = { ...input, request_key: "different" };
    expect(cvInputIdentity(duplicate)).toBe(current);
    expect(cvInputIdentity({ ...input, offer_text: "Only TypeScript" })).not.toBe(current);
    expect(cvInputIdentity({ ...input, profile_revision: 2 })).not.toBe(current);
    expect(cvInputIdentity({ ...input, selection: { ...input.selection, effort_id: null } })).not.toBe(
      current,
    );
  });

  it("matches response identity to the actual submission and keeps manual evidence separate", () => {
    const reviewed = cvGenerationSchema.parse({
      ...receipt,
      review: {
        revision: 2,
        included_fact_ids: ["e1"],
        evidence: [
          { requirement_id: "r1", source: "Synthetic project", detail: "Added tests in TypeScript." },
        ],
      },
    });
    expect(receivedCvIntent(reviewed, input)).toBe(true);
    expect(receivedCvIntent(reviewed, { ...input, profile_revision: 2 })).toBe(false);
    expect(
      receivedCvIntent(reviewed, { ...input, selection: { ...input.selection, connection_id: "10" } }),
    ).toBe(false);
    expect(reviewed.draft?.selectedFacts[0].text).toBe("TypeScript");
    expect(reviewed.review?.evidence[0].source).toBe("Synthetic project");
  });

  it("rejects malformed or unrelated model and review output before displaying it", () => {
    expect(cvGenerationSchema.safeParse({ ...receipt, state: "unknown" }).success).toBe(false);
    expect(
      cvGenerationSchema.safeParse({ ...receipt, review: { ...receipt.review, included_fact_ids: ["e999"] } })
        .success,
    ).toBe(false);
    expect(
      cvGenerationSchema.safeParse({
        ...receipt,
        review: {
          ...receipt.review,
          evidence: [{ requirement_id: "r2", source: "Other", detail: "Another receipt." }],
        },
      }).success,
    ).toBe(false);
  });

  it("accepts a ready general draft for the requested profile without a model or vacancy analysis", () => {
    const candidate = {
      ...receipt, kind: "profile", selection: null, vacancy_title: null,
      draft: { ...receipt.draft, requirements: [] },
    };
    const original: CvGenerationIntent = {
      ...input, kind: "profile", selection: null, offer_text: "", vacancy_title: "",
    };
    const general = cvGenerationSchema.parse(candidate);
    expect(receivedCvIntent(general, original)).toBe(true);
    expect(receivedCvIntent(general, { ...original, kind: "offer" })).toBe(false);
    expect(receivedCvIntent(general, { ...original, profile_revision: 2 })).toBe(false);
    expect(cvGenerationSchema.safeParse({ ...candidate, state: "queued", draft: null }).success).toBe(false);
    expect(cvGenerationSchema.safeParse({ ...candidate, selection: input.selection }).success).toBe(false);
    expect(cvGenerationSchema.safeParse({ ...candidate, draft: receipt.draft }).success).toBe(false);
  });

  it("respects the offer byte limit for UTF-8 and trims only on submission", () => {
    const offer = "ñ".repeat(cvOfferMaxBytes / 2);
    expect(cvOfferSchema.parse({ ...input, offer_text: " " + offer + " " }).offer_text).toBe(offer);
    expect(cvOfferSchema.safeParse({ ...input, offer_text: offer + "x" }).success).toBe(false);
  });

  it("backs off while in progress and stops on an uncertain outcome or read failure", () => {
    expect(cvPollInterval("queued", 0, false)).toBe(1000);
    expect(cvPollInterval("running", 30, false)).toBe(8000);
    expect(cvPollInterval("running", 5, true)).toBe(false);
    expect(cvPollInterval("unknown", 5, false)).toBe(false);
    expect(cvPollInterval("ready", 5, false)).toBe(false);
  });
});
