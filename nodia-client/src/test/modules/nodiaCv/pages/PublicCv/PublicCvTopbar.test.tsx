import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import PublicCvTopbar from "../../../../../modules/nodiaCv/pages/PublicCv/PublicCvTopbar";

describe("PublicCvTopbar", () => {
  it("keeps the active downloads menu readable to assistive technology", async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    render(
      <div data-public-cv>
        <PublicCvTopbar language="en" dark={false} toggleTheme={vi.fn()} busy={false}
          template="professional" changeTemplate={vi.fn()} download={download} />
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
});
