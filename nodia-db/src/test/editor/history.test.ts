import { expect, it } from "vitest";
import { createEmptyDiagram } from "../../modules/library/domain/document";
import { emptyHistory, moveHistory, recordHistory } from "../../modules/editor/application/history";

it("undoes a batch without undoing camera or title and replaces a redo branch", () => {
  const base = createEmptyDiagram({ id: "d", name: "First", database: "generic" });
  const after = { ...base, database: "postgresql", content: { ...base.content, enums: [{ name: "status", values: ["open"] }] } };
  const history = recordHistory(emptyHistory, base, after, "dbml", "2026-12-12T10:00:00.000Z");
  const current = { ...after, name: "Renamed", viewport: { pan: { x: 24, y: 64 }, zoom: 1.2 } };
  const undone = moveHistory(history, current, -1);
  expect(undone?.document).toMatchObject({ name: "Renamed", database: "generic", viewport: current.viewport });
  expect(undone?.document.content).toBe(base.content);
  expect(moveHistory(undone!.history, undone!.document, 1)?.document.content).toBe(after.content);
  expect(recordHistory(undone!.history, base, { ...base, database: "mysql" }, "database", "2026-12-12T10:00:02.000Z").entries).toHaveLength(1);
});
