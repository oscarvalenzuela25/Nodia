import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppErrorBoundary from "../../../../../modules/core/components/AppErrorBoundary";
import useThemeStore from "../../../../../store/configStore";
import { resolveThemePreset } from "../../../../../themes";

const SensitiveFailure = () => {
  throw new Error("private backend detail");
};

describe("AppErrorBoundary", () => {
  afterEach(() => {
    useThemeStore.setState({ themeId: "nodia", themeType: "dark" });
    vi.restoreAllMocks();
  });

  it("renders a translated generic fallback without exposing the error", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    useThemeStore.setState({ themeId: "nodia", themeType: "dark" });

    render(
      <AppErrorBoundary>
        <SensitiveFailure />
      </AppErrorBoundary>
    );

    expect(
      screen.getByRole("heading", { name: "Error inesperado" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("La aplicación encontró un problema.")
    ).toBeInTheDocument();
    expect(screen.queryByText("private backend detail")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recargar aplicación" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveStyle({
      backgroundColor: resolveThemePreset("nodia").dark.background?.default,
    });
  });
});
