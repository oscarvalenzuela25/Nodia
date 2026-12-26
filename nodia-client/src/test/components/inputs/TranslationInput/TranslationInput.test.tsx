import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import TranslationInput from "../../../../../src/components/inputs/TranslationInput";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";

describe("TranslationInput", () => {
  it("renders key input with label and placeholder", () => {
    render(
      <TranslationInput
        label="Identificador"
        value=""
        onChangeKey={vi.fn()}
        translations={{ es: "", en: "" }}
        onChangeTranslations={vi.fn()}
        placeholder="ej: super_admin"
        required
      />,
    );

    expect(screen.getByText("Identificador")).toBeInTheDocument();
    expect(screen.getByText("*")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("ej: super_admin")).toBeInTheDocument();
  });

  it("calls onChangeKey when typing in the key field", async () => {
    const handleChangeKey = vi.fn();
    const user = userEvent.setup();

    render(
      <TranslationInput
        label="Identificador"
        value=""
        onChangeKey={handleChangeKey}
        translations={{ es: "", en: "" }}
        onChangeTranslations={vi.fn()}
        placeholder="ej: super_admin"
      />,
    );

    const keyInput = screen.getByPlaceholderText("ej: super_admin");
    await user.type(keyInput, "admin");

    expect(handleChangeKey).toHaveBeenCalled();
  });

  it("renders language translation fields when expanded or value is provided", async () => {
    const handleChangeTranslations = vi.fn();
    const user = userEvent.setup();

    const Wrapper = () => {
      const [translations, setTranslations] = useState({
        es: "Gerente",
        en: "Manager",
      });

      return (
        <TranslationInput
          label="Identificador"
          value="manager"
          onChangeKey={vi.fn()}
          translations={translations}
          onChangeTranslations={(newTrans) => {
            setTranslations(newTrans as { es: string; en: string });
            handleChangeTranslations(newTrans);
          }}
        />
      );
    };

    render(<Wrapper />);

    expect(screen.getByDisplayValue("Gerente")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Manager")).toBeInTheDocument();

    const esInput = screen.getByDisplayValue("Gerente");
    await user.clear(esInput);
    await user.type(esInput, "Director");

    expect(handleChangeTranslations).toHaveBeenLastCalledWith({
      es: "Director",
      en: "Manager",
    });
  });

  it("toggles translations collapse when clicking the toggle button", async () => {
    const user = userEvent.setup();

    render(
      <TranslationInput
        label="Identificador"
        value=""
        onChangeKey={vi.fn()}
        translations={{ es: "", en: "" }}
        onChangeTranslations={vi.fn()}
        sectionTitle="Traducciones del Nombre"
        defaultExpanded={false}
      />,
    );

    const toggleBtn = screen.getByRole("button", {
      name: /toggle translations/i,
    });
    expect(
      screen.queryByText("Traducciones del Nombre"),
    ).not.toBeInTheDocument();

    await user.click(toggleBtn);
    expect(screen.getByText("Traducciones del Nombre")).toBeInTheDocument();
  });

  it("keeps a reserved identifier read-only while translations remain editable", async () => {
    const changeKey = vi.fn(),
      changeTranslations = vi.fn(),
      user = userEvent.setup();
    render(
      <TranslationInput
        label="Identificador"
        value="super_admin"
        keyReadOnly
        onChangeKey={changeKey}
        translations={{ es: "Administrador", en: "Administrator" }}
        onChangeTranslations={changeTranslations}
      />,
    );
    const key = screen.getByDisplayValue("super_admin");
    expect(key).toHaveAttribute("readonly");
    await user.type(key, "renamed");
    expect(changeKey).not.toHaveBeenCalled();
    await user.type(screen.getByDisplayValue("Administrador"), " nuevo");
    expect(changeTranslations).toHaveBeenCalled();
  });
  it("disables translation expansion and all text fields while busy", () => {
    render(
      <TranslationInput
        value="editor"
        disabled
        onChangeKey={vi.fn()}
        translations={{ es: "Editor", en: "Editor" }}
        onChangeTranslations={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "toggle translations" }),
    ).toBeDisabled();
    for (const input of screen.getAllByRole("textbox"))
      expect(input).toBeDisabled();
  });

  it("exposes the editorial disclosure and preserves both translations when reopened", async () => {
    const user = userEvent.setup();
    const changeKey = vi.fn();
    function Form() {
      const [translations, setTranslations] = useState<Record<string, string>>({
        es: "Administración",
        en: "Administration",
      });
      return (
        <TranslationInput
          label="Identificador"
          value="super_admin"
          onChangeKey={changeKey}
          translations={translations}
          onChangeTranslations={setTranslations}
          required
          keyReadOnly
          defaultExpanded={false}
        />
      );
    }
    render(<EditorialThemeProvider><Form /></EditorialThemeProvider>);
    const key = screen.getByRole("textbox", { name: "Identificador" });
    expect(key).toBeRequired();
    expect(key).toHaveAttribute("readonly");
    const disclosure = screen.getByRole("button", { name: "Traducciones de Identificador" });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    disclosure.focus();
    await user.keyboard("{Enter}");
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(disclosure.getAttribute("aria-controls")!);
    expect(panel).not.toBeNull();
    const spanish = within(panel!).getByRole("textbox", { name: "Español" });
    const english = within(panel!).getByRole("textbox", { name: "English" });
    await user.type(spanish, " local");
    await user.type(english, " local");
    await user.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(disclosure).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("textbox", { name: "Español" })).toHaveValue("Administración local");
    expect(screen.getByRole("textbox", { name: "English" })).toHaveValue("Administration local");
    expect(key).toHaveValue("super_admin");
    expect(changeKey).not.toHaveBeenCalled();
  });
});
