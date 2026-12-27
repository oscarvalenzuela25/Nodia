import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RouteLoader from "../../../components/RouteLoader";
import EditorialThemeProvider from "../../../providers/EditorialThemeProvider";

describe("RouteLoader", () => {
  it("renders page variant with circular progress and a visible status message", () => {
    render(<RouteLoader variant="page" />);

    const statusContainer = screen.getByRole("status");
    expect(statusContainer).toBeInTheDocument();
    expect(statusContainer).toHaveAttribute("aria-label", "Cargando página...");

    const progress = screen.getByRole("progressbar");
    expect(progress).toBeInTheDocument();
    expect(progress).toHaveAttribute("aria-label", "Cargando página...");
    expect(screen.getByText("Cargando página...")).toBeVisible();
  });

  it("renders fullscreen variant with circular progress and message", () => {
    render(<RouteLoader variant="fullscreen" />);

    const statusContainer = screen.getByRole("status");
    expect(statusContainer).toBeInTheDocument();
    expect(screen.getByText("Cargando página...")).toBeInTheDocument();

    const progress = screen.getByRole("progressbar");
    expect(progress).toBeInTheDocument();
  });

  it("centers the editorial section loader with the message below the spinner", () => {
    render(<EditorialThemeProvider><RouteLoader variant="section" /></EditorialThemeProvider>);

    const status = screen.getByRole("status", { name: "Cargando página..." });
    expect(status).toHaveStyle({ alignItems: "center", justifyContent: "center" });
    const progress = within(status).getByRole("progressbar");
    const message = within(status).getByText("Cargando página...");
    expect(progress.parentElement).toHaveStyle({ flexDirection: "column", alignItems: "center" });
    expect(progress.nextElementSibling).toBe(message);
  });

  it("renders custom message when messageKey or defaultMessage is provided", () => {
    render(
      <RouteLoader
        variant="fullscreen"
        defaultMessage="Cargando módulo de finanzas..."
      />
    );

    expect(screen.getByText("Cargando módulo de finanzas...")).toBeInTheDocument();
  });

  it("announces an access check through one named status while the activity icon is decorative", () => {
    render(<RouteLoader appearance="access" messageKey="auth:checking_module" />);

    const message = "Comprobando acceso al módulo…";
    expect(screen.getByRole("status", { name: message })).toHaveTextContent(message);
    expect(screen.getByText(message)).toBeVisible();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
