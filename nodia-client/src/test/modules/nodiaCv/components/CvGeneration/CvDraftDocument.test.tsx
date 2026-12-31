import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CvDraftDocument from "../../../../../modules/nodiaCv/components/CvGeneration/CvDraftDocument";
import { cvPreviewPresentation } from "../../../../../modules/nodiaCv/components/CvGeneration/previewPresentation";
import CvTechnologies from "../../../../../modules/nodiaCv/components/CvTechnologies";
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
  return <CvDraftDocument view={view} presentation={presentation} activeRequirement={activeRequirement} template="professional" />;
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

  it.each([
    ["es", "Conocimientos adicionales"],
    ["en", "Additional knowledge"],
  ] as const)("labels the selected evidence using the CV language (%s)", (language, heading) => {
    const evidence = {
      requirement_id: "r1",
      source: "Operations portal",
      detail: "Integrated accessible forms",
    };
    render(documentFor({
      ...view,
      receipt: { ...view.receipt, language, review: { ...review, evidence: [evidence] } },
    }));

    const section = screen.getByRole("heading", { name: heading, level: 4 }).closest("section");
    expect(section).toHaveTextContent(evidence.source);
    expect(section).toHaveTextContent(evidence.detail);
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

  it("groups reviewed titles, dates and technologies into readable text and retains evidence links", () => {
    const { draft } = view.receipt;
    if (!draft) throw new Error("Expected fixture draft");
    const moreFacts: typeof draft.selectedFacts = [
      { id: "e6", section: "profile", groupId: "g1", field: "professional_title", text: "Senior Frontend Engineer" },
      { id: "e7", section: "profile", groupId: "g1", field: "second_title", text: "Full-stack Developer" },
      { id: "e8", section: "experience", groupId: "g2", field: "position", text: "Frontend Engineer" },
      { id: "e9", section: "experience", groupId: "g2", field: "start_month", text: "2022-03" },
      { id: "e10", section: "experience", groupId: "g2", field: "end_month", text: "2024-07" },
      { id: "e11", section: "experience", groupId: "g2", field: "highlights", text: "Maintained the component library" },
      { id: "e12", section: "experience", groupId: "g2", field: "technologies", text: "React" },
      { id: "e13", section: "experience", groupId: "g2", field: "technologies", text: "Node.js" },
      { id: "e14", section: "profile", groupId: "g1", field: "main_stack", text: "CSS" },
      { id: "e15", section: "skills", groupId: "g5", field: "name", text: "Data" },
      { id: "e16", section: "skills", groupId: "g5", field: "skills", text: "SQL" },
      { id: "e17", section: "skills", groupId: "g5", field: "skills", text: "PostgreSQL" },
      { id: "e18", section: "project", groupId: "g6", field: "name", text: "Design system" },
      { id: "e19", section: "project", groupId: "g6", field: "status", text: "Production" },
      { id: "e20", section: "project", groupId: "g6", field: "validation_context", text: "Validated by the product team" },
      { id: "e21", section: "certification", groupId: "g7", field: "name", text: "Web Foundations" },
      { id: "e22", section: "certification", groupId: "g7", field: "issuer", text: "Sample Institute" },
    ];
    const requirement = { id: "r1", quote: "Employment and React", evidenceIds: ["e7", "e9", "e12", "e20", "e22"],
      kind: "required", coverage: "supported" } as const;
    const activeRequirement = { ...requirement, evidenceIds: [...requirement.evidenceIds] };
    const selected = [...draft.selectedFacts, ...moreFacts];
    const expandedView = {
      ...view,
      profile: { ...profile, professional_title: "Senior Frontend Engineer", second_title: "Full-stack Developer" },
      receipt: {
        ...view.receipt,
        draft: { ...draft, selectedFacts: selected },
        review: { ...review, included_fact_ids: selected.map(({ id }) => id) },
      },
    };
    const { rerender } = render(documentFor(expandedView, activeRequirement));

    const header = screen.getByRole("heading", { level: 3 }).closest("header");
    expect(header).toHaveTextContent("Senior Frontend Engineer - Full-stack Developer");
    expect(screen.getAllByText("Full-stack Developer")).toHaveLength(1);
    expect(screen.getByText("Full-stack Developer")).toHaveAttribute("data-cv-evidence-highlighted", "true");
    expect(screen.getByRole("heading", { name: "Frontend Engineer - Test company" })).toBeInTheDocument();
    expect(screen.getByText("03/2022 - 07/2024")).toHaveAttribute("data-cv-evidence-highlighted", "true");
    expect(screen.getByRole("listitem")).toHaveTextContent("Maintained the component library");
    expect(screen.getByText("React").closest("p")).toHaveTextContent("Technologies: React, Node.js");
    expect(screen.getByText("React")).toHaveAttribute("data-cv-evidence-highlighted", "true");
    expect(screen.getByText("Node.js")).not.toHaveAttribute("data-cv-evidence-highlighted");
    expect(screen.getByText("TypeScript").closest("p")).toHaveTextContent("TypeScript, CSS");
    expect(screen.getByText("SQL").closest("p")).toHaveTextContent("Data: SQL, PostgreSQL");
    expect(screen.getByText("Production").closest("p")).toHaveTextContent("Production · Validated by the product team");
    expect(screen.getByText("Validated by the product team")).toHaveAttribute("data-cv-evidence-highlighted");
    expect(screen.getByRole("heading", { name: "Web Foundations - Sample Institute" })).toBeInTheDocument();
    expect(screen.getByText("Sample Institute")).toHaveAttribute("data-cv-evidence-highlighted");
    expect(headings()).toEqual([
      "Professional summary", "Technical skills", "Professional experience", "Projects", "Skills", "Education", "Certifications",
    ]);

    rerender(documentFor({
      ...expandedView,
      receipt: {
        ...expandedView.receipt,
        review: {
          ...review,
          section_order: ["skills", "experience"],
          included_fact_ids: selected.map(({ id }) => id).filter((id) => id !== "e7"),
        },
      },
    }));
    expect(screen.queryByText("Full-stack Developer")).not.toBeInTheDocument();
    expect(headings()).toEqual([
      "Technical skills", "Skills", "Professional experience", "Professional summary", "Projects", "Education", "Certifications",
    ]);
  });

  it("links historical stack facts and selected technologies to their evidence without showing unselected entries", () => {
    const requirement = { id: "r1", quote: "Technical experience", kind: "required", coverage: "supported", evidenceIds: ["e2"] } as const;
    const activeRequirement = { ...requirement, evidenceIds: [...requirement.evidenceIds] };
    const { rerender } = render(documentFor(view, activeRequirement));
    expect(screen.getByText("TypeScript")).toHaveAttribute("data-cv-evidence-highlighted", "true");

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
    expect(screen.getByText("PostgreSQL")).toHaveAttribute("data-cv-evidence-highlighted", "true");
  });

  it("shows the assigned offer technology only in its skill area after applying the review", async () => {
    const user = userEvent.setup();
    const initialReview = {
      ...review, technologies: { included: ["TypeScript"], additions: [] },
    };
    const offerView: CvGenerationView = {
      ...view,
      receipt: {
        ...view.receipt, review: initialReview,
        technology_options: [
          { name: "TypeScript", kind: "required", in_profile: true, requirement_ids: [] },
          { name: "Docker", kind: "preferred", in_profile: false, requirement_ids: [] },
          { name: "Redis", kind: "preferred", in_profile: false, requirement_ids: [] },
        ],
        technology_destinations: [{ id: "main_stack" }, { id: "g8", name: "Infrastructure" }],
      },
    };
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onReload = async () => initialReview;
    const workspace = (current: CvGenerationView) => <>
      <CvTechnologies view={current} disabled={false} onSave={onSave} onReload={onReload} />
      {documentFor(current)}
    </>;
    const { rerender } = render(workspace(offerView));
    const docker = screen.getByRole("checkbox", { name: /Docker/u });
    const document = within(screen.getByRole("article"));
    expect(docker).toBeEnabled();
    docker.focus();
    await user.keyboard(" ");
    const dialog = within(screen.getByRole("dialog", { name: i18n.t("nodiaCv:technologies.choose_destination") }));
    await user.click(dialog.getByRole("button", { name: i18n.t("nodiaCv:technologies.destination") }));
    await user.click(screen.getByRole("option", { name: "Infrastructure" }));
    await user.click(dialog.getByRole("button", { name: i18n.t("nodiaCv:technologies.destination_confirm") }));
    expect(docker).toBeChecked();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.queryByText("Docker")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: i18n.t("nodiaCv:technologies.save") }));
    const saved = {
      ...initialReview, technologies: {
        included: ["TypeScript", "Docker"], additions: [], placements: [{ name: "Docker", destination_id: "g8" }],
      },
    };
    expect(onSave).toHaveBeenCalledExactlyOnceWith(saved);

    rerender(workspace({ ...offerView, receipt: { ...offerView.receipt, review: { ...saved, revision: 2 } } }));
    const skillsSection = document.getByRole("heading", { name: "Technical skills" }).closest("section");
    expect(skillsSection).toHaveTextContent("TypeScript");
    expect(skillsSection).not.toHaveTextContent("Docker");
    expect(document.getByRole("heading", { name: "Skills" }).closest("section")).toHaveTextContent("Infrastructure: Docker");
    expect(document.queryByText("Redis")).not.toBeInTheDocument();
  });
});
