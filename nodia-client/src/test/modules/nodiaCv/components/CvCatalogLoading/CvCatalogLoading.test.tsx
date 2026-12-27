import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CvCatalogLoading from "../../../../../modules/nodiaCv/components/CvCatalogLoading";

describe("Nodia CV catalog loading", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([["profiles", 4], ["versions", 5]] as const)("shows the %s table shape above the small breakpoint", (list, columns) => {
    render(<CvCatalogLoading list={list} />);
    const table = screen.getByRole("table", { hidden: true });
    expect(table.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(table.querySelectorAll("thead th")).toHaveLength(columns);
  });

  it("shows cards instead of the desktop table at narrow widths", () => {
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation(query => Object.defineProperty(
      matchMedia(query), "matches", { value: query.includes("max-width") },
    ));
    render(<CvCatalogLoading list="profiles" />);
    const cards = screen.getByTestId("record-card-skeleton");
    expect(cards.querySelectorAll("article")).toHaveLength(3);
    expect(screen.queryByRole("table", { hidden: true })).not.toBeInTheDocument();
  });
});
