import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import PublicCvTopbar from "../../../../../modules/nodiaCv/pages/PublicCv/PublicCvTopbar";
import { themePresets } from "@nodia/ui-preferences/presets";
import { readPublicCvBackground } from "../../../../../modules/nodiaCv/pages/PublicCv/appearance";
import type { CvPdfTemplate } from "../../../../../modules/nodiaCv/infrastructure/pdfVersions";

describe("PublicCvTopbar", () => {
  it("keeps the active downloads menu readable to assistive technology", async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    render(
      <div data-public-cv>
        <PublicCvTopbar language="en" dark={false} toggleTheme={vi.fn()} busy={false}
          template="professional" changeTemplate={vi.fn()} download={download}
          background="sage" changeBackground={vi.fn()} textSize={100} changeTextSize={vi.fn()} />
      </div>,
    );

    const trigger = screen.getByRole("button", { name: "Download" });
    await user.click(trigger);
    expect(screen.getByRole("menu", { name: "Download formats" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(download).toHaveBeenCalledExactlyOnceWith("md");
  });

  it("changes background, typeface and text size independently through keyboard-operable controls", async () => {
    const user = userEvent.setup();
    function Reader() {
      const [background, changeBackground] = useState(() => readPublicCvBackground(null));
      const [template, changeTemplate] = useState<CvPdfTemplate>("editorial");
      const [textSize, changeTextSize] = useState(100);
      return (
        <PublicCvTopbar language="en" dark={false} toggleTheme={vi.fn()} busy={false} download={vi.fn()}
          background={background} changeBackground={changeBackground} template={template} changeTemplate={changeTemplate}
          textSize={textSize} changeTextSize={changeTextSize} />
      );
    }
    render(<Reader />);

    const background = screen.getByRole("button", { name: "Background" });
    const typeface = screen.getByRole("button", { name: "Typeface" });
    const decrease = screen.getByRole("button", { name: "Decrease text size" });
    const increase = screen.getByRole("button", { name: "Increase text size" });

    expect(screen.queryByText("Background")).not.toBeInTheDocument();
    expect(screen.queryByText("Typeface")).not.toBeInTheDocument();
    expect(background).toHaveTextContent("Mist");
    background.focus();
    await user.keyboard("{Enter}");
    const presets = within(screen.getByRole("listbox"));
    expect(presets.getAllByRole("option")).toHaveLength(themePresets.length);
    expect(presets.getByRole("option", { name: "Mist", selected: true })).toBeVisible();
    await user.type(screen.getByRole("textbox", { name: "Search backgrounds" }), "ocean");
    expect(presets.getAllByRole("option")).toHaveLength(1);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(background).toHaveFocus();
    expect(background).toHaveTextContent("Ocean Breeze");
    expect(typeface).toHaveTextContent("Editorial");
    await user.click(typeface);
    await user.click(screen.getByRole("option", { name: "Classic" }));
    expect(typeface).toHaveFocus();
    expect(background).toHaveTextContent("Ocean Breeze");
    expect(screen.getByRole("status")).toHaveTextContent("100%");

    decrease.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("90%");
    expect(decrease).toBeDisabled();
    for (let step = 0; step < 6; step += 1) await user.click(increase);
    expect(screen.getByRole("status")).toHaveTextContent("150%");
    expect(increase).toBeDisabled();
    expect(typeface).toHaveTextContent("Classic");
    expect(background).toHaveTextContent("Ocean Breeze");
  });

  it("restores reader and catalog preferences and falls back to Mist for an unknown ID", () => {
    expect(readPublicCvBackground("old-value")).toBe("mist");
    expect(readPublicCvBackground("sage")).toBe("sage");
    expect(readPublicCvBackground("sand")).toBe("sand");
    expect(readPublicCvBackground("ocean-breeze")).toBe("ocean-breeze");
  });
});
