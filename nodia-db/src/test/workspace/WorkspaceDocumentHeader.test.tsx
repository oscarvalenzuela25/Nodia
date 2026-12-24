import { render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { createEmptyDiagram } from "../../modules/library/domain/document";
import { openWorkspaceDraft } from "../../modules/workspace/pages/WorkspacePage/documentDraft";
import WorkspaceDocumentHeader from "../../modules/workspace/pages/WorkspacePage/WorkspaceDocumentHeader";
import library from "../../translate/en/library.json";
import workspace from "../../translate/en/workspace.json";

it("shows the active document and its pending save status without a disclosure", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { workspace, library } }, ns: ["workspace", "library"] });
  const name = "Workspace accounts, roles and actions";
  const document = createEmptyDiagram({ id: "header", name, database: "postgresql" });
  const active = openWorkspaceDraft({ document, revision: "revision" }, "session");
  const { container } = render(<I18nextProvider i18n={i18n}><WorkspaceDocumentHeader active={active} saveStatus="unsaved" /></I18nextProvider>);

  expect(screen.getByRole("heading", { level: 1, name })).toBeVisible();
  expect(screen.getByText(/^PostgreSQL/)).toBeVisible();
  expect(container.querySelector("img")).toHaveAttribute("alt", "");
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(library.unsaved);
  expect(screen.getByRole("status")).toHaveAttribute("data-save-state", "unsaved");
  expect(screen.getByRole("status").querySelector(".save-status-compact")).toHaveTextContent(workspace.save_pending);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
