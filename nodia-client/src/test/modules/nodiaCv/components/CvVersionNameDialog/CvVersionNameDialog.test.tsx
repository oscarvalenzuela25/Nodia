import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CvVersionNameDialog from "../../../../../modules/nodiaCv/components/CvVersionNameDialog";
import i18n from "../../../../../translate";

const t = (key: string) => i18n.t(`nodiaCv:${key}`);

describe("CV version name dialog", () => {
  it("prefills an async suggestion, validates empty names and submits normalized names via Enter", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    const { rerender } = render(<CvVersionNameDialog mode="save" preparing onSubmit={onSubmit} onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: t("version_name_save_title") });
    const input = within(dialog).getByRole("textbox", { name: new RegExp(t("version_name_label")) });
    expect(input).toBeDisabled();
    rerender(<CvVersionNameDialog mode="save" initialName="Versión 7 · CV general" onSubmit={onSubmit} onClose={onClose} />);
    await waitFor(() => expect(input).toHaveValue("Versión 7 · CV general"));
    await waitFor(() => expect(input).toHaveFocus());
    await user.clear(input);
    await user.keyboard("{Enter}");
    expect(await within(dialog).findByText(t("version_name_required"))).toBeVisible();
    expect(input).toHaveAccessibleDescription(t("version_name_required"));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(input, "   Ana di\u0301az   ");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledExactlyOnceWith("Ana díaz"));
  });
});
