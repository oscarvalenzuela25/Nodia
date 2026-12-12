import { createArea, createField, createNote, createRelationship, createTable, createView } from "../../../modules/editor/domain/commands";
import { createEmptyDiagram, type DiagramDocument, type LegacyJsonObject } from "../../../modules/library/domain/document";

export function textSchema(database = "postgresql"): DiagramDocument {
  const document = createEmptyDiagram({ id: "export-fixture", name: "QA | Ledger <example>", database });
  const postgresql = database === "postgresql";
  const schema: LegacyJsonObject = postgresql ? { schemaName: "billing" } : {};
  const parent = {
    ...createTable(0, 'ledger "account"', { x: 0, y: 0 }),
    ...schema,
    dbmlPrimaryOrder: ["0", 0],
    fields: [
      { ...createField(0, "group id", "INTEGER"), primary: true },
      { ...createField("0", "order", "INTEGER"), primary: true },
      { ...createField("label", "label | name", "VARCHAR"), notNull: true, size: "32", default: "false", dbmlDefaultType: "string" },
    ],
    uniqueConstraints: [{ name: "uq_account_label", fields: ["label | name"] }],
  };
  const child = {
    ...createTable("0", "ledger account", { x: 260, y: 0 }),
    ...schema,
    fields: [
      { ...createField("id", "id", "INTEGER"), primary: true, increment: true },
      { ...createField(0, "account group", "INTEGER"), notNull: true },
      { ...createField("0", "account order", "INTEGER"), notNull: true },
      { ...createField("total", "total", "DECIMAL"), size: "12, 2", default: 1.25, check: "total >= 0", notNull: true },
      { ...createField("active", "active", "BOOLEAN"), default: false },
      { ...createField("date", "created", "TIMESTAMP"), default: "CURRENT_TIMESTAMP" },
      ...(postgresql ? [{
        ...createField("status", "state", "payment status"), dbmlTypeSchema: "billing", default: "in progress",
      }, {
        ...createField("tags", "tags", "TEXT"), isArray: true, notNull: true,
      }] : []),
    ],
    indices: [{ name: "ix_account_orders", fields: ["account order", "account group"], unique: false }],
  };
  const relationship = {
    ...createRelationship("compound", child.id, parent.id, [
      { startFieldId: "0", endFieldId: "0" },
      { startFieldId: 0, endFieldId: 0 },
    ]),
    name: "fk_order_account", deleteConstraint: "Cascade",
  };
  const view = {
    ...createView(0, "current ledger", { x: 0, y: 0 }), baseTableId: child.id,
    columns: [{ id: "total", tableId: child.id, fieldId: "total" }],
  };
  return {
    ...document,
    content: {
      ...document.content,
      tables: [parent, child],
      relationships: [relationship],
      enums: postgresql ? [{ name: "payment status", values: ["in progress", 'paid "on time"'], schemaName: "billing" }] : [],
      notes: [{ ...createNote("note", "Annotations", { x: 0, y: 0 }), content: "Literal <img src=x>|![link](https://example.com)" }],
      areas: [createArea("area", "Finance", { x: 0, y: 0 })],
      views: [view],
    },
  };
}
