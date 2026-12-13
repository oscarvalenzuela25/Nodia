import { createContext, useContext, type ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import CvMarkdownEditor from "../../../../../modules/nodiaCv/components/CvGeneration/CvMarkdownEditor";
import i18n from "../../../../../translate";

type DocumentProps = Pick<ComponentProps<typeof CvMarkdownEditor>, "language" | "languages" | "markdown" | "revision" | "busy">;
const choice = createContext<DocumentProps>({ language: "en", languages: ["es", "en"], markdown: "# CV", revision: 1 });

it("keeps an unsaved draft for a removed language through the current version's refetch", async () => {
  const t = i18n.getFixedT("es", "nodiaCv");
  const user = userEvent.setup();
  const onSave = vi.fn();
  const onBack = vi.fn();
  const onLanguage = vi.fn();
  function Editor() {
    const document = useContext(choice);
    return <CvMarkdownEditor {...document} title="CV" onSave={onSave} onBack={onBack} onLanguage={onLanguage} />;
  }

  const router = createMemoryRouter([{ path: "/", element: <Editor /> }]);
  function view(document: DocumentProps) {
    return <choice.Provider value={document}><RouterProvider router={router} /></choice.Provider>;
  }

  const mounted = render(view({ language: "en", languages: ["es", "en"], markdown: "# English CV", revision: 1 }));
  const textbox = screen.getByRole("textbox", { name: t("version_actions.markdown") });
  fireEvent.change(textbox, { target: { value: "# Unsaved English" } });

  mounted.rerender(view({ language: "es", languages: ["es"], markdown: undefined, revision: 2, busy: true }));
  expect(textbox).toHaveValue("# Unsaved English");
  expect(screen.getByRole("button", { name: t("version_actions.load_current") })).toBeDisabled();

  mounted.rerender(view({ language: "es", languages: ["es"], markdown: "# CV español", revision: 2 }));
  expect(textbox).toHaveValue("# Unsaved English");
  expect(screen.getByRole("alert")).toHaveTextContent(t("version_actions.draft_language_removed", {
    language: t("document_language.en"),
  }));
  expect(screen.getByRole("button", { name: t("version_actions.save") })).toBeDisabled();
  expect(onSave).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: t("version_actions.load_current") }));
  expect(textbox).toHaveValue("# CV español");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
