import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CvDraftDocument from "../../../../../modules/nodiaCv/components/CvGeneration/CvDraftDocument";
import { cvPreviewPresentation } from "../../../../../modules/nodiaCv/components/CvGeneration/previewPresentation";
import i18n from "../../../../../translate";
import { emptyProfile, profileRecordSchema } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import type { CvGenerationView } from "../../../../../modules/nodiaCv/infrastructure/useCvGenerationWorkflow";

const date = "2026-11-26T12:00:00.000Z";
const profile = profileRecordSchema.parse({
  ...emptyProfile,
  id: "d7ae1840-e244-4f85-9cfd-b1f1275466b1",
  profile_name: "Test profile",
  full_name: "Test applicant",
  contact: { email: "qa@example.invalid" },
  revision: 1,
  schema_version: 1,
  created_at: date,
  updated_at: date,
});
const input = {
  request_key: "890dbed2-9253-44e9-9352-3ddbcff4f57e",
  profile_id: profile.id,
  profile_revision: profile.revision,
  language: "en",
  vacancy_title: "",
  vacancy_company: "",
  offer_text: "Synthetic offer",
  selection: { connection_id: "13", mode: "agentic", model_id: "synthetic", effort_id: null },
} satisfies CvGenerationView["intent"];
const review = { revision: 1, included_fact_ids: ["e1", "e2", "e3", "e4"], evidence: [] };
const view: CvGenerationView = {
  profile,
  intent: input,
  receipt: {
    id: "f22c86b6-3d2a-44e9-b8c5-bee4a7cfdf62",
    profile_id: input.profile_id,
    profile_revision: input.profile_revision,
    language: input.language,
    vacancy_title: null,
    vacancy_company: null,
    selection: input.selection,
    created_at: date,
    expires_at: date,
    error_code: null,
    state: "ready",
    draft: {
      schemaVersion: 1,
      locale: "en",
      requirements: [],
      selectedFacts: [
        { id: "e1", section: "profile", groupId: "g1", field: "summary", text: "Reviewed summary" },
        { id: "e2", section: "profile", groupId: "g1", field: "main_stack", text: "TypeScript" },
        { id: "e3", section: "experience", groupId: "g2", field: "company", text: "Test company" },
        { id: "e4", section: "education", groupId: "g3", field: "name", text: "Test school" },
      ],
      remainingFacts: [
        { id: "e5", section: "certification", groupId: "g4", field: "name", text: "Excluded certificate" },
      ],
    },
    review,
  },
};

function documentFor(view: CvGenerationView, activeRequirement: Parameters<typeof CvDraftDocument>[0]["activeRequirement"] = null) {
  const presentation = cvPreviewPresentation(view, i18n.getFixedT(view.receipt.language, "nodiaCv"));
  if (!presentation) throw new Error("Expected fixture draft");
  return <CvDraftDocument view={view} presentation={presentation} activeRequirement={activeRequirement} />;
}

const headings = () => screen.getAllByRole("heading", { level: 4 }).map(({ textContent }) => textContent);

describe("CV draft document", () => {
  it("prints only opted-in references at the end of a general CV", () => {
    const profile = profileRecordSchema.parse({
      ...view.profile,
      work_references: [
        { id: "2ca0ebb7-b4c2-4ecd-ad21-61cfebb03275", full_name: "Visible Referent", relationship: "Project lead", phone: "+1 202 555 0100", include_in_general_cv: true },
        { id: "f424c928-c93a-47ef-a280-4151efee5df5", full_name: "Private Referent", phone: "+1 202 555 0101" },
      ],
    });
    const { rerender } = render(documentFor({ ...view, profile }));
    expect(screen.queryByText("Visible Referent")).not.toBeInTheDocument();
    rerender(documentFor({ ...view, profile, receipt: { ...view.receipt, kind: "profile", selection: null } }));
    expect(headings().at(-1)).toBe("Professional references");
    expect(screen.getByText("Visible Referent").closest("section")).toHaveTextContent("Project lead · +1 202 555 0100");
    expect(screen.queryByText("Private Referent")).not.toBeInTheDocument();
    expect(screen.queryByText("+1 202 555 0101")).not.toBeInTheDocument();
  });

  it("puts technical skills after the summary and preserves explicitly proposed section order", () => {
    const { rerender } = render(documentFor(view));
    expect(headings()).toEqual(["Professional summary", "Technical skills", "Professional experience", "Education"]);
    const experience = screen.getByRole("heading", { name: "Professional experience" });

    rerender(documentFor({
      ...view,
      receipt: {
        ...view.receipt,
        review: { ...review, revision: 2, section_order: ["certification", "skills", "profile"] },
      },
    }));

    expect(headings()).toEqual(["Technical skills", "Professional summary", "Professional experience", "Education"]);
    expect(screen.getByRole("heading", { name: "Professional experience" })).toBe(experience);
    expect(screen.getByText("TypeScript").closest("section")).toHaveTextContent("Technical skills");
    expect(screen.getByText("Reviewed summary").closest("section")).toHaveTextContent("Professional summary");
    expect(screen.getByText("qa@example.invalid").closest("header")).toHaveTextContent("Test applicant");
    expect(screen.queryByText("Excluded certificate")).not.toBeInTheDocument();
  });

  it("links historical stack facts and selected technologies to their evidence without showing unselected entries", () => {
    const requirement = { id: "r1", quote: "Technical experience", kind: "required", coverage: "supported", evidenceIds: ["e2"] } as const;
    const activeRequirement = { ...requirement, evidenceIds: [...requirement.evidenceIds] };
    const { rerender } = render(documentFor(view, activeRequirement));
    expect(screen.getByText("TypeScript").closest("li")).toHaveAttribute("data-cv-evidence-highlighted", "true");

    rerender(documentFor({
      ...view,
      receipt: {
        ...view.receipt,
        language: "es",
        technology_options: [
          { name: "PostgreSQL", kind: "required", in_profile: true, requirement_ids: ["r1"] },
        ],
        review: { ...review, section_order: ["profile", "education"], technologies: { included: ["PostgreSQL"], additions: [] } },
      },
    }, activeRequirement));

    expect(headings()).toEqual(["Resumen profesional", "Habilidades técnicas", "Formación", "Experiencia profesional"]);
    expect(screen.queryByText("TypeScript")).not.toBeInTheDocument();
    expect(screen.getByText("PostgreSQL").closest("li")).toHaveAttribute("data-cv-evidence-highlighted", "true");
  });
});
