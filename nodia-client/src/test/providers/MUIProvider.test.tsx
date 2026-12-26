import { useState } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { afterEach, describe, expect, it, vi } from "vitest";
import MUIProvider from "../../providers/MUIProvider";
import EditorialThemeProvider from "../../providers/EditorialThemeProvider";
import SelectSingleInput from "../../components/inputs/SelectSingleInput";
import useThemeStore from "../../store/configStore";
import { themePresets } from "../../themes";
import { darkPalette, lightPalette } from "../../theme/palette";

vi.mock("sileo", () => ({ Toaster: () => null }));

function Draft() {
  const [value, setValue] = useState("");
  const theme = useTheme();
  return <>
    <input aria-label="Draft" value={value} onChange={(event) => setValue(event.target.value)} />
    <output aria-label="Primary">{theme.palette.primary.main}</output>
    <output aria-label="Mode">{theme.palette.mode}</output>
    <output aria-label="Radius">{theme.shape.borderRadius}</output>
  </>;
}

afterEach(() => useThemeStore.setState({ themeId: "nodia", themeType: "dark" }));

describe("MUIProvider theme selection", () => {
  it("applies preset and mode without replacing a focused draft or shared geometry", async () => {
    useThemeStore.setState({ themeId: "nodia", themeType: "dark" });
    render(<MUIProvider><Draft /></MUIProvider>);
    const input = screen.getByRole("textbox", { name: "Draft" });
    await userEvent.setup().type(input, "Keep my draft");
    expect(screen.getByLabelText("Primary")).toHaveTextContent((darkPalette.primary as { main: string }).main);
    const preset = themePresets.find(({ id }) => id !== "nodia")!;
    act(() => useThemeStore.getState().handleChangeThemeId(preset.id));
    expect(screen.getByLabelText("Primary")).toHaveTextContent((preset.dark.primary as { main: string }).main);
    act(() => useThemeStore.getState().handleChangeThemeType("light"));
    expect(screen.getByLabelText("Primary")).toHaveTextContent((preset.light.primary as { main: string }).main);
    expect(screen.getByLabelText("Mode")).toHaveTextContent("light");
    expect(screen.getByLabelText("Radius")).toHaveTextContent("8");
    expect(screen.getByRole("textbox", { name: "Draft" })).toBe(input);
    expect(input).toHaveValue("Keep my draft");
    expect(input).toHaveFocus();
    act(() => useThemeStore.getState().handleChangeThemeId("nodia"));
    expect(screen.getByLabelText("Primary")).toHaveTextContent((lightPalette.primary as { main: string }).main);
  });

  it("applies editorial geometry to the existing controls and their portals within the adopted surface", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MUIProvider>
        <Button>Outside</Button>
        <EditorialThemeProvider>
          <Button>Inside</Button>
          <SelectSingleInput label="Destination" options={["Teacher"]} value="Teacher" onChange={vi.fn()} />
        </EditorialThemeProvider>
        <SelectSingleInput label="Outside destination" options={["Teacher"]} value="Teacher" onChange={vi.fn()} />
      </MUIProvider>,
    );
    const inside = screen.getByRole("button", { name: "Destination" });
    const outside = screen.getByRole("button", { name: "Outside destination" });
    expect(getComputedStyle(inside).borderRadius).toBe("0px");
    expect(getComputedStyle(outside).borderRadius).toBe("12px");
    expect(getComputedStyle(screen.getByRole("button", { name: "Inside" })).borderRadius).toBe("0px");

    await user.tab();
    await user.tab();
    await user.tab();
    expect(inside).toHaveFocus();
    await user.keyboard("{Enter}");
    const list = await screen.findByRole("listbox", { name: "Destination" });
    expect(container).not.toContainElement(list);
    expect(getComputedStyle(list.closest(".MuiPopover-paper")!).borderRadius).toBe("0px");
    await user.keyboard("{Escape}");
    expect(inside).toHaveFocus();
  });
});
