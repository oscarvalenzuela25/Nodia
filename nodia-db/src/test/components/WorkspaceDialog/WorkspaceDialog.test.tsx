import { Button } from "@mui/material";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createInstance } from "i18next";
import type { FormEvent } from "react";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { WorkspaceDialog } from "../../../components/WorkspaceDialog";
import workspace from "../../../translate/en/workspace.json";

it("blocks submit and dismissal while saving, then restores both actions", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { workspace } } });
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  const onClose = vi.fn();

  const view = (busy: boolean) => (
    <I18nextProvider i18n={i18n}>
      <WorkspaceDialog open busy={busy} title="Edit document" onClose={onClose} onSubmit={onSubmit}>
        <Button type="submit">Save</Button>
      </WorkspaceDialog>
    </I18nextProvider>
  );

  const { rerender } = render(view(true));
  const dialog = screen.getByRole("dialog", { name: "Edit document" });
  const form = dialog.querySelector("form")!;
  expect(dialog).toHaveAttribute("aria-busy", "true");
  expect(within(dialog).getByRole("button", { name: workspace.close_dialog })).toBeDisabled();
  expect(fireEvent.submit(form)).toBe(false);
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  rerender(view(false));
  expect(dialog).not.toHaveAttribute("aria-busy");
  fireEvent.submit(form);
  expect(onSubmit).toHaveBeenCalledOnce();
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(onClose).toHaveBeenCalledOnce();
});
