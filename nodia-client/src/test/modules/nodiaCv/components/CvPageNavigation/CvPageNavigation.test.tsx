import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import CvPageNavigation from "../../../../../modules/nodiaCv/components/CvPageNavigation";
import i18n from "../../../../../translate";

const t = (key: string, options?: { page: number; pages: number }) => i18n.t(`nodiaCv:${key}`, options ?? {});

function ViewerPagination() {
  const [page, setPage] = useState(1);
  return <CvPageNavigation label={t("pdf_pagination")} page={page} pageCount={2} onPageChange={setPage} />;
}

describe("CV page navigation", () => {
  it("announces the selected page and disables navigation past the first or last page", async () => {
    render(<ViewerPagination />);
    const user = userEvent.setup();
    const navigation = within(screen.getByRole("navigation", { name: t("pdf_pagination") }));
    const previous = navigation.getByRole("button", { name: t("previous_page") });
    const next = navigation.getByRole("button", { name: t("next_page") });
    const status = navigation.getByRole("status");

    expect(status).toHaveTextContent(t("page_count", { page: 1, pages: 2 }));
    expect(previous).toBeDisabled();
    await user.click(next);
    expect(status).toHaveTextContent(t("page_count", { page: 2, pages: 2 }));
    expect(next).toBeDisabled();
    await user.click(previous);
    expect(status).toHaveTextContent(t("page_count", { page: 1, pages: 2 }));
  });
});
