import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ThemeSelector from "../../../../src/components/ThemeSelector/ThemeSelector";
import useThemeStore from "../../../../src/store/configStore";

vi.mock("../../../../src/store/configStore", () => ({
  __esModule: true,
  default: vi.fn(),
}));

describe("ThemeSelector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render light mode icon when theme is light", () => {
    vi.mocked(useThemeStore).mockReturnValue({
      themeType: "light",
      handleToggleThemeType: vi.fn(),
      handleChangeThemeType: vi.fn(),
    });

    render(<ThemeSelector />);
    const checkbox = screen.getByRole("checkbox", { name: "Cambiar tema" });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  });

  it("should render dark mode icon when theme is dark", () => {
    vi.mocked(useThemeStore).mockReturnValue({
      themeType: "dark",
      handleToggleThemeType: vi.fn(),
      handleChangeThemeType: vi.fn(),
    });

    render(<ThemeSelector />);
    const checkbox = screen.getByRole("checkbox", { name: "Cambiar tema" });
    expect(checkbox).not.toBeChecked();
  });

  it("should call handleToggleThemeType with a pointer or keyboard", async () => {
    const handleToggleThemeType = vi.fn();
    vi.mocked(useThemeStore).mockReturnValue({
      themeType: "light",
      handleToggleThemeType,
      handleChangeThemeType: vi.fn(),
    });

    const user = userEvent.setup();
    render(<ThemeSelector />);
    
    const toggle = screen.getByRole("checkbox", { name: "Cambiar tema" });
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(" ");

    expect(handleToggleThemeType).toHaveBeenCalledTimes(1);
    await user.click(toggle);
    expect(handleToggleThemeType).toHaveBeenCalledTimes(2);
  });
});
