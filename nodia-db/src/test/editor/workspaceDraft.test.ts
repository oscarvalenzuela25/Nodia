import { expect, it } from "vitest";
import { createEmptyDiagram } from "../../modules/library/domain/document";
import { acceptWorkspaceWrite, isWorkspaceDirty, openWorkspaceDraft } from "../../modules/workspace/pages/WorkspacePage/documentDraft";

it("keeps newer editor changes pending when a previous snapshot finishes saving", () => {
  const document = createEmptyDiagram({id: "diagram", name: "Initial", database: "generic"});
  const opened = openWorkspaceDraft({document, revision: "1"}, "session");
  const attempt = { ...opened, diagram: { ...document, database: "postgresql" }, name: "Submitted name" };
  const newest = { ...attempt, diagram: { ...attempt.diagram, viewport: { pan: {x: 120, y: 40}, zoom: 2 } }, name: "Newer name" };
  const saved = { document: { ...attempt.diagram, name: "Submitted name" }, revision: "2" };
  const accepted = acceptWorkspaceWrite(newest, attempt, saved);

  expect(accepted.saved.revision).toBe("2");
  expect(accepted.diagram).toBe(newest.diagram);
  expect(accepted.name).toBe("Newer name");
  expect(isWorkspaceDirty(accepted)).toBe(true);
  expect(isWorkspaceDirty(acceptWorkspaceWrite(attempt, attempt, saved))).toBe(false);
});
