import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ReviewEvidenceDialog from "../../../../../modules/nodiaCv/components/CvGeneration/ReviewEvidenceDialog";
import type { CvDraftFact, CvRequirement, CvReviewSave } from "../../../../../modules/nodiaCv/infrastructure/generationSchema";
import i18n from "../../../../../translate";

const fact: CvDraftFact = {
  id: "e1", section: "project", groupId: "g1", field: "contributions", text: "Shipped inventory synchronization",
};
const requirement: CvRequirement = {
  id: "r1", kind: "required", coverage: "confirm", quote: "Inventory integration", evidenceIds: [fact.id],
};
const baseline = { revision: 1, included_fact_ids: [], evidence: [] };
const t = (key: string) => i18n.t(`nodiaCv:${key}`);

describe("ReviewEvidenceDialog", () => {
  it("asks to confirm the selected profile evidence and keeps it after the request fails", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<(input: CvReviewSave) => Promise<void>>()
      .mockRejectedValueOnce(new Error("Synthetic review failure"))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();
    render(<ReviewEvidenceDialog requirement={requirement} facts={[fact]} baseline={baseline}
      onSave={onSave} onReload={vi.fn()} onError={vi.fn()} onClose={onClose} />);

    const checked = screen.getByRole("checkbox", { name: fact.text });
    await user.click(checked);
    const confirm = screen.getByRole("button", { name: t("review_confirm") });
    await user.click(confirm);
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      ...baseline, included_fact_ids: [fact.id], confirm_requirement_id: requirement.id,
    });
    expect(checked).toBeChecked();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(confirm);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenNthCalledWith(2, {
      ...baseline, included_fact_ids: [fact.id], confirm_requirement_id: requirement.id,
    });
  });

  it("does not confirm a requirement on an empty review", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ReviewEvidenceDialog requirement={requirement} facts={[fact]} baseline={baseline}
      onSave={onSave} onReload={vi.fn()} onError={vi.fn()} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: t("review_confirm") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledExactlyOnceWith(baseline));
  });
});
