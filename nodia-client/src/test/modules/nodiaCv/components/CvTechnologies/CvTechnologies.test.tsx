import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CvTechnologies from "../../../../../modules/nodiaCv/components/CvTechnologies";
import type { CvReviewTarget } from "../../../../../modules/nodiaCv/infrastructure/useCvGenerationWorkflow";
import i18n from "../../../../../translate";

const date = "2026-12-30T12:00:00.000Z";
const profileId = "d7ae1840-e244-4f85-9cfd-b1f1275466b1";
const view: CvReviewTarget = {
  intent: {
    request_key: "f22c86b6-3d2a-44e9-b8c5-bee4a7cfdf62", profile_id: profileId, profile_revision: 1,
    language: "es", vacancy_title: "Ingeniería", vacancy_company: "", offer_text: "Docker",
    selection: { connection_id: "1", model_id: "synthetic", mode: "agentic", effort_id: null },
  },
  receipt: {
    id: "890dbed2-9253-44e9-9352-3ddbcff4f57e", state: "ready", profile_id: profileId, profile_revision: 1,
    language: "es", vacancy_title: "Ingeniería", vacancy_company: null, created_at: date, expires_at: date,
    error_code: null, selection: { connection_id: "1", model_id: "synthetic", mode: "agentic", effort_id: null },
    draft: { schemaVersion: 1, locale: "es", requirements: [], selectedFacts: [], remainingFacts: [{
      id: "e1", groupId: "g2", section: "skills", field: "name", text: "Infraestructura",
    }] },
    technology_options: [
      { name: "React", kind: "required", in_profile: true, requirement_ids: [] },
      { name: "Docker", kind: "preferred", in_profile: false, requirement_ids: [] },
    ],
    technology_destinations: [{ id: "main_stack" }, { id: "g2", name: "Infraestructura" }],
    review: { revision: 1, included_fact_ids: [], evidence: [], technologies: { included: ["React"], additions: [] } },
  },
};

const technologyText = (key: string) => i18n.t(`nodiaCv:technologies.${key}`);

describe("Technology destinations", () => {
  it("cancels without checking and saves the explicit destination after applying", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<CvTechnologies view={view} disabled={false} onSave={onSave} onReload={async () => view.receipt.review} />);
    const docker = screen.getByRole("checkbox", { name: /^Docker/u });
    const apply = screen.getByRole("button", { name: technologyText("save") });
    expect(apply).toBeDisabled();

    docker.focus();
    await user.keyboard(" ");
    const firstDialog = screen.getByRole("dialog", { name: technologyText("choose_destination") });
    expect(docker).not.toBeChecked();
    expect(within(firstDialog).getByRole("button", { name: technologyText("destination_confirm") })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(docker).toHaveFocus();
    expect(docker).not.toBeChecked();
    expect(apply).toBeDisabled();

    await user.click(docker);
    const dialog = screen.getByRole("dialog", { name: technologyText("choose_destination") });
    const select = within(dialog).getByRole("button", { name: technologyText("destination") });
    await waitFor(() => expect(select).toHaveFocus());
    await user.click(select);
    expect(screen.getByRole("option", { name: i18n.t("nodiaCv:fields.main_stack") })).toBeVisible();
    await user.click(screen.getByRole("option", { name: "Infraestructura" }));
    await user.click(within(dialog).getByRole("button", { name: technologyText("destination_confirm") }));
    expect(docker).toBeChecked();
    expect(onSave).not.toHaveBeenCalled();
    await user.click(apply);
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      revision: 1, included_fact_ids: [], evidence: [],
      technologies: {
        included: ["React", "Docker"], additions: [], placements: [{ name: "Docker", destination_id: "g2" }],
      },
    });
  });

  it("blocks new selections without destinations and permits unchecking an existing technology", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const withoutDestinations = { ...view, receipt: { ...view.receipt, technology_destinations: [] } };
    render(<CvTechnologies view={withoutDestinations} disabled={false} onSave={onSave}
      onReload={async () => withoutDestinations.receipt.review} />);

    const docker = screen.getByRole("checkbox", { name: /^Docker/u });
    expect(docker).toBeDisabled();
    expect(screen.getByRole("button", { name: technologyText("add") })).toBeDisabled();
    await user.click(screen.getByText("Docker", { exact: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const react = screen.getByRole("checkbox", { name: /^React/u });
    expect(react).toBeChecked();
    await user.click(react);
    expect(react).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: technologyText("save") }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      technologies: { included: [], additions: [], placements: [] },
    }));
  });

  it("adds a manual technology to a skill area when the main stack is disabled", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const withSkillArea = { ...view, receipt: { ...view.receipt, technology_destinations: [{ id: "g2", name: "Infraestructura" }] } };
    render(<CvTechnologies view={withSkillArea} disabled={false} onSave={onSave}
      onReload={async () => withSkillArea.receipt.review} />);

    await user.click(screen.getByRole("button", { name: technologyText("add") }));
    const dialog = within(screen.getByRole("dialog", { name: technologyText("add") }));
    const confirm = dialog.getByRole("button", { name: i18n.t("nodiaCv:review_confirm") });
    await user.type(dialog.getByRole("textbox", { name: technologyText("name") }), "Podman");
    await user.type(dialog.getByRole("textbox", { name: i18n.t("nodiaCv:review_source") }), "Proyecto personal");
    await user.type(dialog.getByRole("textbox", { name: technologyText("detail") }), "Configuré el entorno.");
    expect(confirm).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: technologyText("destination") }));
    expect(screen.queryByRole("option", { name: i18n.t("nodiaCv:fields.main_stack") })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Infraestructura" }));
    await user.click(confirm);
    expect(screen.getByRole("checkbox", { name: /^Podman/u })).toBeChecked();
    await user.click(screen.getByRole("button", { name: technologyText("save") }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      technologies: {
        included: ["React", "Podman"],
        additions: [{ name: "Podman", status: "confirmed", source: "Proyecto personal", detail: "Configuré el entorno." }],
        placements: [{ name: "Podman", destination_id: "g2" }],
      },
    }));
  });
});
