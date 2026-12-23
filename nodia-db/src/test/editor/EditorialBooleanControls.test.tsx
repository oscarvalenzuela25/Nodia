import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { EditorialCheckbox, EditorialSwitch } from "../../components/EditorialBooleanControls";

it("exposes a switch, activates from its label and Space, and blocks a disabled control", async () => {
  const changed = vi.fn();
  const user = userEvent.setup();

  function Setting({ disabled }: { disabled: boolean }) {
    const [enabled, setEnabled] = useState(false);
    return <EditorialSwitch label="Autosave" checked={enabled} disabled={disabled} onChange={(next) => {
      changed(next);
      setEnabled(next);
    }} />;
  }

  const { rerender } = render(<Setting disabled={false} />);
  const control = screen.getByRole("switch", { name: "Autosave" });
  await user.tab();
  expect(control).toHaveFocus();
  await user.keyboard(" ");
  expect(control).toBeChecked();
  await user.click(screen.getByText("Autosave"));
  expect(control).not.toBeChecked();

  rerender(<Setting disabled />);
  expect(control).toBeDisabled();
  await user.click(screen.getByText("Autosave"));
  expect(control).not.toBeChecked();
  expect(changed.mock.calls).toEqual([[true], [false]]);
});

it("preserves the checked state of a disabled checkbox and skips it with Tab", async () => {
  const changed = vi.fn();
  const user = userEvent.setup();
  render(
    <>
      <button type="button">Before</button>
      <EditorialCheckbox label="Primary key" checked disabled onChange={changed} />
      <button type="button">After</button>
    </>,
  );

  const checkbox = screen.getByRole("checkbox", { name: "Primary key" });
  expect(checkbox).toBeDisabled();
  await user.click(screen.getByText("Primary key"));
  expect(checkbox).toBeChecked();
  expect(changed).not.toHaveBeenCalled();
  await user.tab();
  expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
});
