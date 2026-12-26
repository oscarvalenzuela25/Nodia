import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FinanceWriteReview from "../../../../../modules/finances/components/FinanceWriteReview";
import i18n from "../../../../../translate";

describe("FinanceWriteReview", () => {
  it("restores focus to the draft after all draft controls are available", async () => {
    const user = userEvent.setup();
    const review = vi.fn().mockResolvedValue(undefined);
    const renderDraft = (uncertain: boolean, busy: boolean) => (
      <>
        <FinanceWriteReview uncertain={uncertain} busy={busy} formId="draft" onReview={review} />
        <form id="draft">
          <input aria-label="Draft name" disabled={busy} />
        </form>
      </>
    );
    const { rerender } = render(renderDraft(true, false));
    await user.click(screen.getByRole("button", { name: i18n.t("finance:review_result") }));
    rerender(renderDraft(false, true));
    rerender(renderDraft(false, false));

    expect(screen.getByRole("textbox", { name: "Draft name" })).toHaveFocus();
  });

  it("offers explicit result review for uncertain writes and no automatic retry", async () => {
    const review = vi.fn().mockRejectedValue(new Error("read failed"));
    const { rerender } = render(
      <FinanceWriteReview uncertain busy={false} onReview={review} />,
    );
    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: i18n.t("finance:review_result") }),
      );
    expect(review).toHaveBeenCalledTimes(1);
    rerender(<FinanceWriteReview uncertain busy onReview={review} />);
    expect(
      screen.getByRole("button", { name: i18n.t("finance:review_result") }),
    ).toBeDisabled();
  });
});
