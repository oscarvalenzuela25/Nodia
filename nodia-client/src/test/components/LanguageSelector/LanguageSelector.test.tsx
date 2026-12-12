import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { LanguageSelector as SharedLanguageSelector } from "@nodia/ui-preferences/controls";
import LanguageSelector from "../../../components/LanguageSelector";
import i18n from "../../../translate";

describe("LanguageSelector", () => {
  it.each(["es", "en"])("includes the visible language in its accessible name for %s", async (language) => {
    await act(async () => { await i18n.changeLanguage(language); });
    render(<LanguageSelector />);
    const button = screen.getByRole("button", { name: i18n.t("layout:toggle_language_label", { language: language.toUpperCase() }) });
    expect(button).toHaveTextContent(language.toUpperCase());
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the translated menu and switches to English", async () => {
    const user = userEvent.setup();
    render(<LanguageSelector />);
    const button = screen.getByRole("button", { name: "ES · Cambiar idioma" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByRole("menuitem", { name: /español/i })).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: /inglés/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: "EN · Change language" })).toHaveAttribute("aria-expanded", "false"));
    expect(i18n.language).toBe("en");
  });

  it("opens by keyboard and returns focus to the selector on Escape", async () => {
    const user = userEvent.setup();
    render(<LanguageSelector />);
    const button = screen.getByRole("button", { name: "ES · Cambiar idioma" });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menu")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

const exampleLanguageOptions = [
  { id: "es", label: "Español", shortLabel: "ES" },
  { id: "en", label: "English", shortLabel: "EN" },
] as const;

function pendingLanguageChange() {
  let resolveChange!: (accepted: boolean) => void;
  const result = new Promise<boolean>((resolve) => { resolveChange = resolve; });
  return { result, resolveChange };
}

describe("shared LanguageSelector", () => {
  it("keeps the selected item focused after a rejected change and accepts a retry", async () => {
    const user = userEvent.setup();
    const { result, resolveChange } = pendingLanguageChange();
    const changeLanguage = vi.fn<(id: string) => boolean | Promise<boolean>>()
      .mockReturnValueOnce(result)
      .mockReturnValue(true);

    render(
      <SharedLanguageSelector
        language="es-CL"
        options={exampleLanguageOptions}
        triggerLabel="ES · Change language"
        menuLabel="Change language"
        onChangeLanguage={changeLanguage}
      />,
    );
    const trigger = screen.getByRole("button", { name: "ES · Change language" });
    await user.tab();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu", { name: "Change language" });
    expect(screen.getByRole("menuitem", { name: "Español" })).toHaveAttribute("aria-current", "true");
    await user.keyboard("{ArrowDown}");
    const english = screen.getByRole("menuitem", { name: "English" });
    expect(english).toHaveFocus();

    await user.keyboard("{Enter}{Enter}");
    expect(changeLanguage).toHaveBeenCalledExactlyOnceWith("en");
    expect(menu).toHaveAttribute("aria-busy", "true");

    await act(async () => { resolveChange(false); });
    expect(menu).toBeVisible();
    expect(menu).not.toHaveAttribute("aria-busy");
    expect(english).toHaveFocus();

    await user.keyboard("{Enter}");
    await waitFor(() => expect(menu).not.toBeInTheDocument());
    expect(changeLanguage).toHaveBeenCalledTimes(2);
    expect(trigger).toHaveFocus();
  });

  it("does not close a reopened menu when the dismissed selection completes", async () => {
    const user = userEvent.setup();
    const { result, resolveChange } = pendingLanguageChange();

    render(
      <SharedLanguageSelector
        language="es"
        options={exampleLanguageOptions}
        triggerLabel="ES · Change language"
        menuLabel="Change language"
        onChangeLanguage={() => result}
      />,
    );
    const trigger = screen.getByRole("button", { name: "ES · Change language" });
    await user.click(trigger);
    await user.click(await screen.findByRole("menuitem", { name: "English" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();

    await user.keyboard("{Enter}");
    const reopenedMenu = await screen.findByRole("menu", { name: "Change language" });
    await act(async () => { resolveChange(true); });

    expect(reopenedMenu).toBeVisible();
    expect(reopenedMenu).not.toHaveAttribute("aria-busy");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
});
