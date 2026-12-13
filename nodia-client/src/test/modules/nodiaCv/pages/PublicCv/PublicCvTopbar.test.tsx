import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import PublicCvTopbar from "../../../../../modules/nodiaCv/pages/PublicCv/PublicCvTopbar";
import type { PublicCvBackground } from "../../../../../modules/nodiaCv/pages/PublicCv/appearance";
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
      const [background, changeBackground] = useState<PublicCvBackground>("sage");
      const [template, changeTemplate] = useState<CvPdfTemplate>("editorial");
      const [textSize, changeTextSize] = useState(100);
      return (
        <PublicCvTopbar language="en" dark={false} toggleTheme={vi.fn()} busy={false} download={vi.fn()}
          background={background} changeBackground={changeBackground} template={template} changeTemplate={changeTemplate}
          textSize={textSize} changeTextSize={changeTextSize} />
      );
    }
    render(<Reader />);

    const background = screen.getByRole("combobox", { name: "Background" });
    const typeface = screen.getByRole("combobox", { name: "Typeface" });
    const decrease = screen.getByRole("button", { name: "Decrease text size" });
    const increase = screen.getByRole("button", { name: "Increase text size" });

    await user.selectOptions(background, "sand");
    expect(typeface).toHaveValue("editorial");
    await user.selectOptions(typeface, "classic");
    expect(background).toHaveValue("sand");
    expect(screen.getByRole("status")).toHaveTextContent("100%");

    decrease.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("90%");
    expect(decrease).toBeDisabled();
    for (let step = 0; step < 6; step += 1) await user.click(increase);
    expect(screen.getByRole("status")).toHaveTextContent("150%");
    expect(increase).toBeDisabled();
    expect(typeface).toHaveValue("classic");
    expect(background).toHaveValue("sand");
  });
});
