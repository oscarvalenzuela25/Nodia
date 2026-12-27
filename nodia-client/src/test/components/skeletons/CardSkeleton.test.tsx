import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ThemeProvider } from "@mui/material/styles";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import {
  BusinessCardSkeleton,
  CardsGridSkeleton,
  KpiCardSkeleton,
  KpiCardsGridSkeleton,
  HeaderCardSkeleton,
  SettingsCardSkeleton,
  SettingsCardsGridSkeleton,
} from "../../../components/skeletons";

describe("Card Skeleton Components", () => {
  it.each(["dark", "light"] as const)("uses the current panel geometry and palette in %s mode", (mode) => {
    const theme = createNodiaTheme("nodia", mode, "ltr", { editorial: true });
    render(
      <ThemeProvider theme={theme}>
        <BusinessCardSkeleton />
        <KpiCardSkeleton />
        <HeaderCardSkeleton />
        <SettingsCardSkeleton />
      </ThemeProvider>,
    );
    const sample = document.createElement("div");
    sample.style.backgroundColor = theme.palette.background.paper;
    for (const id of ["business-card", "kpi-card", "header-card", "settings-card"]) {
      const skeleton = screen.getByTestId(`${id}-skeleton`);
      const style = getComputedStyle(skeleton);
      expect(style.backgroundColor).toBe(sample.style.backgroundColor);
      expect(style.backgroundImage).toBe("none");
      expect(style.borderRadius).toBe("0px");
      expect(style.borderTopWidth).toBe("1px");
      expect(style.boxShadow).toBe("none");
    }
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders BusinessCardSkeleton and CardsGridSkeleton", () => {
    const { unmount } = render(<BusinessCardSkeleton />);
    expect(screen.getByTestId("business-card-skeleton")).toBeInTheDocument();
    unmount();

    render(<CardsGridSkeleton count={3} />);
    expect(screen.getByTestId("cards-grid-skeleton")).toBeInTheDocument();
    expect(screen.getAllByTestId("business-card-skeleton")).toHaveLength(3);
  });

  it("renders KpiCardSkeleton and KpiCardsGridSkeleton", () => {
    const { unmount } = render(<KpiCardSkeleton />);
    expect(screen.getByTestId("kpi-card-skeleton")).toBeInTheDocument();
    unmount();

    render(<KpiCardsGridSkeleton count={3} />);
    expect(screen.getByTestId("kpi-cards-grid-skeleton")).toBeInTheDocument();
    expect(screen.getAllByTestId("kpi-card-skeleton")).toHaveLength(3);
  });

  it("renders HeaderCardSkeleton", () => {
    render(<HeaderCardSkeleton />);
    expect(screen.getByTestId("header-card-skeleton")).toBeInTheDocument();
  });

  it("renders SettingsCardSkeleton and SettingsCardsGridSkeleton", () => {
    const { unmount } = render(<SettingsCardSkeleton />);
    expect(screen.getByTestId("settings-card-skeleton")).toBeInTheDocument();
    unmount();

    render(<SettingsCardsGridSkeleton count={4} />);
    expect(screen.getByTestId("settings-cards-grid-skeleton")).toBeInTheDocument();
    expect(screen.getAllByTestId("settings-card-skeleton")).toHaveLength(4);
  });
});
