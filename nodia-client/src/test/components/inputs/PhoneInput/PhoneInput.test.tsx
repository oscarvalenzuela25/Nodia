import { expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import PhoneInput from "../../../../components/inputs/PhoneInput";
import i18n from "../../../../translate";
it("forwards form focus and disables both controls while retaining an incomplete telephone", () => {
  const ref = createRef<HTMLInputElement>();
  render(
    <PhoneInput
      ref={ref}
      country="CL"
      onCountryChange={vi.fn()}
      label="Telephone"
      value="98"
      onChange={vi.fn()}
      error
      helperText="Incomplete"
      disabled
      required
    />,
  );
  expect(ref.current).toBe(screen.getByRole("textbox", { name: "Telephone" }));
  expect(screen.getByRole("textbox", { name: "Telephone" })).toHaveValue("98");
  expect(screen.getByRole("textbox", { name: "Telephone" })).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "Telephone" })).toHaveAttribute(
    "aria-required",
    "true",
  );
  expect(screen.getByText("Incomplete")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: i18n.t("core:phone_country") }),
  ).toHaveAttribute("aria-disabled", "true");
});

it("opens the integrated country picker by keyboard and preserves the national number when changing prefixes", async () => {
  const user = userEvent.setup();
  const changeCountry = vi.fn();
  const props = {
    label: "Teléfono",
    value: "923456789",
    onChange: vi.fn(),
    onCountryChange: changeCountry,
    language: "es",
    error: true,
    helperText: "Revisa el teléfono",
  };
  const { rerender } = render(<PhoneInput {...props} layout="integrated" country="CL" />);
  const picker = screen.getByRole("button", { name: "País / prefijo" });
  const phone = screen.getByRole("textbox", { name: "Teléfono" });
  expect(picker).toHaveAccessibleDescription("+56 Chile");
  expect(picker.querySelector("img")).toHaveAttribute("alt", "");
  expect(phone).toHaveAccessibleDescription("Revisa el teléfono");
  expect(phone).toHaveAttribute("aria-invalid", "true");

  await user.tab();
  expect(picker).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  const list = await screen.findByRole("listbox", { name: "País / prefijo" });
  expect(within(list).getByRole("option", { name: "+56 Chile" })).toHaveAttribute("aria-selected", "true");
  await user.type(screen.getByRole("textbox", { name: /Buscar/ }), "+33");
  const france = within(list).getByRole("option", { name: "+33 Francia" });
  expect(france.querySelector("img")).toHaveAttribute("alt", "");
  await user.click(france);
  expect(changeCountry).toHaveBeenCalledWith("FR");
  expect(picker).toHaveFocus();

  rerender(<PhoneInput {...props} layout="integrated" country="FR" />);
  expect(picker).toHaveAccessibleDescription("+33 Francia");
  expect(screen.getByText("+33", { exact: true })).toBeInTheDocument();
  expect(phone).toHaveValue("923456789");
});
