import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { createEmptyDiagram } from "../../modules/library/domain/document";
import { openWorkspaceDraft } from "../../modules/workspace/pages/WorkspacePage/documentDraft";
import WorkspaceDocumentHeader from "../../modules/workspace/pages/WorkspacePage/WorkspaceDocumentHeader";
import library from "../../translate/en/library.json";
import workspace from "../../translate/en/workspace.json";

it("collapses document information without hiding pending save status or losing keyboard focus", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { workspace, library } }, ns: ["workspace", "library"] });
  const name = "Workspace accounts, roles and actions";
  const document = createEmptyDiagram({ id: "header", name, database: "postgresql" });
  const active = openWorkspaceDraft({ document, revision: "revision" }, "session");
  const user = userEvent.setup();
  render(<I18nextProvider i18n={i18n}><WorkspaceDocumentHeader active={active} saveStatus="unsaved" /></I18nextProvider>);

  expect(screen.getByRole("heading", { level: 1, name })).toBeVisible();
  const toggle = screen.getByRole("button", { name: "Collapse diagram information" });
  toggle.focus();
  await user.keyboard("{Enter}");

  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("heading", { level: 1, name })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(library.unsaved);

  await user.keyboard(" ");
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("heading", { level: 1, name })).toBeVisible();
});
