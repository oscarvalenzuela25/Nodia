import MenuItem from "@mui/material/MenuItem";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import EditorialSelectField from "../../components/EditorialSelectField";
import workspace from "../../translate/en/workspace.json";

it("displays index columns in selection order and restores the trigger focus after Escape", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { workspace } }, ns: ["workspace"] });
  const user = userEvent.setup();

  function Columns() {
    const [values, setValues] = useState<string[]>([]);
    return (
      <EditorialSelectField label="Columns" value={values} slotProps={{ select: { multiple: true } }}
        onChange={(event) => { if (Array.isArray(event.target.value)) setValues(event.target.value); }}>
        <MenuItem value="first">first</MenuItem>
        <MenuItem value="second">second</MenuItem>
      </EditorialSelectField>
    );
  }

  render(<I18nextProvider i18n={i18n}><Columns /></I18nextProvider>);
  const trigger = screen.getByRole("combobox", { name: "Columns" });
  Object.defineProperty(trigger.parentElement, "getBoundingClientRect", { value: () => new DOMRect(50, 100, 220, 44) });
  await user.tab();
  await user.keyboard("{ArrowDown}");
  await user.click(await screen.findByRole("option", { name: "second" }));
  await user.click(screen.getByRole("option", { name: "first" }));
  expect(screen.getByRole("option", { name: "first" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("option", { name: "second" })).toHaveAttribute("aria-selected", "true");

  await user.keyboard("{Escape}");
  await waitFor(() => {
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  expect(trigger).toHaveTextContent("second · first");
});
