import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PhoneCountryInput from "../../../../components/inputs/PhoneCountryInput";
import i18n from "../../../../translate";
it("uses searchable localized calling codes without allowing a cleared country", async () => {
  const change = vi.fn();
  const view = render(<PhoneCountryInput value="CL" onChange={change} />);
  expect(screen.getByText("Chile (+56)")).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: i18n.t("core:phone_country") }),
  );
  await userEvent.click(
    await screen.findByRole("option", { name: "Estados Unidos (+1)" }),
  );
  expect(change).toHaveBeenCalledWith("US");
  view.rerender(<PhoneCountryInput value="US" onChange={change} disabled />);
  expect(
    screen.getByRole("button", { name: i18n.t("core:phone_country") }),
  ).toHaveAttribute("aria-disabled", "true");
});

it("lists the preferred country first and preserves the selection for a saved international number", async () => {
  render(<PhoneCountryInput value="FR" preferredCountry="CL" compactAdornment onChange={vi.fn()} />);
  const picker = screen.getByRole("button", { name: i18n.t("core:phone_country") });
  expect(picker).toHaveAccessibleDescription("+33 Francia");

  await userEvent.click(picker);
  const options = await screen.findAllByRole("option");
  expect(options[0]).toHaveAccessibleName("+56 Chile");
  expect(screen.getByRole("option", { name: "+33 Francia", selected: true })).toBeVisible();
});
