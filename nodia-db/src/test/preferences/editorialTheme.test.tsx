import { Alert, Button, Dialog, DialogTitle, TextField } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { LanguageSelector, ThemeModeToggle, ThemePresetSelector } from "@nodia/ui-preferences/controls";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import EditorialTextField from "../../components/EditorialTextField";

it("keeps an empty field label legible and highlights its notched border on focus", async () => {
  const user = userEvent.setup();
  const theme = createNodiaTheme("nodia", "dark", "ltr", { editorial: true });
  render(
    <ThemeProvider theme={theme}>
      <EditorialTextField type="search" label="Search diagrams" />
      <Button>Next</Button>
    </ThemeProvider>,
  );
  const input = screen.getByRole("searchbox", { name: "Search diagrams" }) as HTMLInputElement;
  const label = input.labels?.item(0);
  const outline = input.closest(".MuiOutlinedInput-root")?.querySelector("fieldset");

  await user.tab();
  expect(input).toHaveFocus();
  expect(outline).toHaveStyle({ borderWidth: "2px" });
  expect(input.closest(".MuiOutlinedInput-root")).not.toHaveStyle({ outlineStyle: "solid" });
  await user.tab();
  expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  expect(label).toBeVisible();
  expect(label).toHaveAttribute("data-shrink", "true");
  expect(label).toHaveStyle({ color: theme.palette.text.primary });
  expect(outline).toHaveStyle({ borderWidth: "1px" });
});

it("gives standard editorial buttons square corners and preserves the appearance controls", async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createNodiaTheme("nodia", "light", "ltr", { editorial: true })}>
      <Button variant="contained">Create diagram</Button>
      <Button variant="outlined">Import</Button>
      <Button variant="text">Cancel</Button>
      <LanguageSelector language="en" options={[{ id: "en", label: "English" }]}
        triggerLabel="Change language" menuLabel="Language" onChangeLanguage={vi.fn()} />
      <ThemePresetSelector themeId="nodia" themeType="light" translate={(key) => key}
        onChangeTheme={vi.fn()} />
      <ThemeModeToggle themeType="light" label="Change mode" onToggle={vi.fn()} />
    </ThemeProvider>,
  );

  for (const name of ["Create diagram", "Import", "Cancel"]) {
    expect(screen.getByRole("button", { name })).toHaveStyle({ borderRadius: "0px" });
  }
  for (const name of ["Change language", "theme_selector_label"]) {
    expect(screen.getByRole("button", { name })).toHaveStyle({ borderRadius: "8px" });
  }
  expect(screen.getByRole("checkbox", { name: "Change mode" }).closest("label"))
    .toHaveStyle({ borderRadius: "50%" });

  const languageTrigger = screen.getByRole("button", { name: "Change language" });
  vi.spyOn(languageTrigger, "getBoundingClientRect")
    .mockReturnValue(DOMRect.fromRect({ width: 44, height: 44 }));
  await user.click(languageTrigger);
  expect(screen.getByRole("menu", { name: "Language" }).closest(".MuiMenu-paper"))
    .toHaveStyle({ borderRadius: "12px" });
  expect(screen.getByRole("menuitem", { name: "English" })).toHaveStyle({ borderRadius: "8px" });
});

it.each([
  { editorial: true, radius: "0px" },
  { editorial: false, radius: "8px" },
])("applies the $radius profile to a dialog rendered through a portal", ({ editorial, radius }) => {
  render(
    <ThemeProvider theme={createNodiaTheme("nodia", "dark", "ltr", { editorial })}>
      <Dialog open aria-labelledby="edit-diagram">
        <DialogTitle id="edit-diagram">Edit diagram</DialogTitle>
        <TextField label="Name" multiline error />
        <Alert severity="error">A name is required</Alert>
        <Button variant="contained">Save</Button>
      </Dialog>
    </ThemeProvider>,
  );

  const dialog = screen.getByRole("dialog", { name: "Edit diagram" });
  expect(dialog).toHaveStyle({ borderRadius: radius });
  if (editorial) {
    expect(dialog).toHaveStyle({ borderWidth: "1px", borderStyle: "solid" });
  } else {
    expect(dialog).not.toHaveStyle({ borderWidth: "1px", borderStyle: "solid" });
  }
  expect(screen.getByRole("textbox", { name: "Name" }).closest(".MuiOutlinedInput-root"))
    .toHaveStyle({ borderRadius: radius });
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toHaveStyle({ borderRadius: radius });
  expect(screen.getByRole("button", { name: "Save" })).toHaveStyle({ borderRadius: radius });
});
