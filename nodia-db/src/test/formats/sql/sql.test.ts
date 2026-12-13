import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { exportSql, parseSql, sqlDialects, sqlInputByteLimit, type SqlDialect } from "../../../modules/formats/sql";
import { createEmptyDiagram } from "../../../modules/library/domain/document";
import { decodeLegacyDocument } from "../../../modules/library/legacy/documentCodec";

function fixture(file: string) {
  return readFileSync(new URL("../../../../../ops/lab/nodia-db/dialects/" + file, import.meta.url), "utf8");
}

function imported(source: string, dialect: SqlDialect) {
  const result = parseSql(source, dialect);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return { ...result, diagram: { ...createEmptyDiagram({ id: "sql-test", name: "SQL test", database: dialect }), content: result.content } };
}

describe("DDL dialect fixtures", () => {
  it.each(sqlDialects)("imports and reconstructs the %s diagram through SQL", (dialect) => {
    const initial = imported(fixture(dialect + ".sql"), dialect);
    expect(initial.content.tables).toHaveLength(2);
    expect(initial.content.relationships).toHaveLength(dialect === "transactsql" ? 0 : 1);
    const emitted = exportSql(initial.diagram, dialect);
    expect(emitted.warnings).toEqual([]);
    const reconstructed = imported(emitted.text, dialect);
    expect(reconstructed.content).toMatchObject(initial.content);
    expect(exportSql(reconstructed.diagram, dialect).text).toBe(emitted.text);
  });

  it("keeps PostgreSQL arrays, named enums and composite types with the fixture index", () => {
    const { content } = imported(fixture("postgresql.sql"), "postgresql");
    expect(content.enums).toEqual([{ name: "trip_state", values: ["queued", "done"] }]);
    expect(content.types[0]).toMatchObject({ name: "grid_point", fields: [{ name: "row_no", type: "INTEGER" }, { name: "column_no", type: "INTEGER" }] });
    expect(content.tables[1].fields.at(-1)).toMatchObject({ name: "labels", type: "TEXT", isArray: true });
    expect(content.tables[1].indices).toEqual([{ name: "ix_survey_waypoint", fields: ["waypoint_id"], unique: false }]);
  });

  it("preserves MySQL unsigned keys and column enum values and MariaDB precision and zero", () => {
    const mysql = imported(fixture("mysql.sql"), "mysql").content;
    expect(mysql.tables[0].fields[0]).toMatchObject({ type: "INT", unsigned: true, increment: true });
    expect(mysql.tables[1].fields[2]).toMatchObject({ type: "ENUM", values: ["queued", "done"], default: "queued" });
    expect(mysql.relationships[0]).toMatchObject({ deleteConstraint: "Set null", updateConstraint: "Cascade" });
    const maria = imported(fixture("mariadb.sql"), "mariadb").content;
    expect(maria.tables[0].fields[1].comment).toBe("Survey marker");
    expect(maria.tables[1].fields[2]).toMatchObject({ size: "8,2", default: 0, unsigned: true });
  });

  it("accepts the separate SQL Server tabular foreign key and preserves identity options", () => {
    const fk = imported(fixture("transactsql-fk.sql"), "transactsql");
    expect(fk.content.relationships).toHaveLength(1);
    expect(imported(exportSql(fk.diagram, "transactsql").text, "transactsql").content).toEqual(fk.content);
    const identity = imported(fixture("transactsql.sql"), "transactsql").content.tables[0].fields[0];
    expect(identity.sqlIdentity).toEqual({ kind: "tsql", seed: "7", step: "3" });
  });

  it("emits executable SQLite DDL with inline references, identity and named indexes", () => {
    const { diagram } = imported(fixture("sqlite.sql"), "sqlite");
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(exportSql(diagram, "sqlite").text);
      expect(db.prepare("PRAGMA foreign_key_list(survey)").all()).toEqual([
        expect.objectContaining({ table: "waypoint", from: "waypoint_id", to: "id", on_delete: "SET NULL" }),
      ]);
      expect(db.prepare("PRAGMA index_list(survey)").all()).toEqual([expect.objectContaining({ name: "ix_survey_waypoint" })]);
      expect(db.prepare("SELECT sql FROM sqlite_schema WHERE name = 'waypoint'").get()?.sql).toContain("AUTOINCREMENT");
    } finally {
      db.close();
    }
  });

  it("exports ordinary Oracle foreign keys without an ON UPDATE clause", () => {
    const { diagram } = imported(fixture("oraclesql.sql"), "oraclesql");
    const output = exportSql(diagram, "oraclesql").text;
    expect(output).toContain('REFERENCES "BEACON" ("ID") ON DELETE SET NULL');
    expect(output).not.toContain("ON UPDATE");
  });
});

describe("DDL structure and diagnostics", () => {
  it("keeps primary order distinct from field order, ordered compound relationships, checks and comments", () => {
    const source = [
      'CREATE TABLE "Survey"."Parent" ("Second" INTEGER, "First" INTEGER, CONSTRAINT "P_k" PRIMARY KEY ("First", "Second"));',
      'CREATE TABLE "Survey"."Child" ("id" INTEGER PRIMARY KEY, "right" INTEGER, "left" INTEGER,',
      '  CONSTRAINT "positive" CHECK ("left" > 0), UNIQUE ("right", "left"));',
      'ALTER TABLE "Survey"."Child" ADD CONSTRAINT "FK" FOREIGN KEY ("left", "right") REFERENCES "Survey"."Parent" ON UPDATE CASCADE;',
      'CREATE INDEX "reverse" ON "Survey"."Child" ("right" DESC, "left");',
      'COMMENT ON COLUMN "Survey"."Child"."left" IS \'Field\'\'s note\';',
    ].join("\n");
    const { content, diagram } = imported(source, "postgresql");
    expect(content.tables[0].fields.map(({ name, sqlPrimaryOrder }) => [name, sqlPrimaryOrder])).toEqual([["Second", 1], ["First", 0]]);
    expect(content.tables[1].fields[2].comment).toBe("Field's note");
    expect(content.tables[1].sqlTableChecks).toEqual([{ name: "positive", expression: '"left" > 0' }]);
    expect(content.relationships[0].fields).toEqual([
      { startFieldId: content.tables[1].fields[2].id, endFieldId: content.tables[0].fields[1].id },
      { startFieldId: content.tables[1].fields[1].id, endFieldId: content.tables[0].fields[0].id },
    ]);
    const result = exportSql(diagram, "postgresql");
    expect(result.text).toContain('CONSTRAINT "P_k" PRIMARY KEY ("First", "Second")');
    expect(result.text).toContain('FOREIGN KEY ("left", "right") REFERENCES "Survey"."Parent" ("First", "Second") ON UPDATE CASCADE');
    expect(imported(result.text, "postgresql").content).toEqual(content);
  });

  it("round trips a domain, explicit identity, quoted names, string defaults and exact checks", () => {
    const source = [
      "CREATE DOMAIN numeric_label AS VARCHAR(20) DEFAULT 'A;B' NOT NULL CONSTRAINT min_chars CHECK (length(VALUE) > 0);",
      'CREATE TABLE "Geo""Report" (key_id INTEGER GENERATED ALWAYS AS IDENTITY (START WITH 8 INCREMENT BY 3),',
      "notes TEXT DEFAULT '', price numeric(8,2) CHECK (price >= 0), code numeric_label);",
    ].join("\n");
    const { diagram, content } = imported(source, "postgresql");
    expect(content.types[0]).toMatchObject({ name: "numeric_label", baseType: "VARCHAR", size: "20", default: "A;B", notNull: true });
    expect(content.tables[0].fields[1]).toMatchObject({ default: "", dbmlDefaultType: "string" });
    const output = exportSql(diagram, "postgresql").text;
    const reconstructed = imported(output, "postgresql");
    expect(reconstructed.content).toMatchObject(content);
    expect(exportSql(reconstructed.diagram, "postgresql").text).toBe(output);
  });

  it("rejects malformed input with a meaningful position", () => {
    expect(parseSql("-- leading metadata\r\nCREATE TABLE vessel (\r\n  id INTEGER,\r\n  code\r\n);", "postgresql")).toMatchObject({
      ok: false, line: 4, column: 7, message: "Expected a column data type.",
    });
    expect(parseSql("CREATE TABLE t (note TEXT DEFAULT 'incomplete", "sqlite")).toMatchObject({ ok: false, line: 1, column: 35 });
    expect(parseSql("CREATE TABLE p (x int, PRIMARY KEY (missing));", "postgresql")).toMatchObject({ ok: false, line: 1, column: 24 });
    expect(parseSql("CREATE TABLE t (id INT PRIMARY KEY AUTOINCREMENT);", "sqlite")).toMatchObject({ ok: false, line: 1 });
    expect(parseSql(" ".repeat(sqlInputByteLimit + 1), "postgresql")).toMatchObject({ ok: false, line: 1, column: 1 });
  });


  it("rejects Oracle ON UPDATE and SQLite table constraints added by ALTER TABLE", () => {
    expect(parseSql([
      "CREATE TABLE parent (id NUMBER PRIMARY KEY);",
      "CREATE TABLE child (pid NUMBER REFERENCES parent (id) ON UPDATE NO ACTION);",
    ].join("\n"), "oraclesql")).toMatchObject({ ok: false, line: 2, message: "Oracle foreign keys do not support ON UPDATE." });
    expect(parseSql([
      "CREATE TABLE parent (id INTEGER PRIMARY KEY);",
      "CREATE TABLE child (pid INTEGER);",
      "ALTER TABLE child ADD FOREIGN KEY (pid) REFERENCES parent (id);",
    ].join("\n"), "sqlite")).toMatchObject({ ok: false, line: 3 });
  });

  it("keeps SQLite typeless columns and MySQL table comments after storage options", () => {
    const sqlite = imported("CREATE TABLE imports (untyped);", "sqlite");
    expect(sqlite.content.tables[0].fields[0]).toMatchObject({ type: "BLOB", sqlNoType: true });
    expect(imported(exportSql(sqlite.diagram, "sqlite").text, "sqlite").content).toEqual(sqlite.content);
    expect(parseSql("CREATE TABLE imports (untyped) STRICT;", "sqlite")).toMatchObject({ ok: false, line: 1 });
    const mysql = imported("CREATE TABLE label (id INTEGER) ENGINE=InnoDB COMMENT='Sample''s label';", "mysql");
    expect(mysql.content.tables[0].comment).toBe("Sample's label");
    expect(mysql.warnings).toEqual([expect.stringContaining("Storage options")]);
    expect(imported(exportSql(mysql.diagram, "mysql").text, "mysql").content).toEqual(mysql.content);
  });

  it("warns about unavailable external targets, partial indexes, views and data statements", () => {
    const { content, warnings } = imported([
      "CREATE TABLE local_item (id INTEGER PRIMARY KEY, other_id INTEGER REFERENCES external_item (id));",
      "CREATE UNIQUE INDEX partial_items ON local_item (other_id) WHERE other_id IS NOT NULL;",
      "CREATE VIEW chosen_items AS SELECT id FROM local_item;",
      "INSERT INTO local_item VALUES (1, 2);",
    ].join("\n"), "postgresql");
    expect(content.relationships).toEqual([]);
    expect(content.tables[0].indices).toEqual([]);
    expect(content.views).toEqual([]);
    expect(warnings).toEqual([
      expect.stringContaining("Index partial_items"), expect.stringContaining("View chosen_items"),
      expect.stringContaining("INSERT was ignored"), expect.stringContaining("Foreign key target external_item"),
    ]);
  });

  it.each(sqlDialects)("exports the real generic view and compound relation for %s", (dialect) => {
    const document = decodeLegacyDocument(JSON.parse(fixture("generic.json")));
    const result = exportSql(document, dialect);
    expect(result.text).toContain("CREATE VIEW");
    expect(result.text).toContain("sample_readings");
    expect(result.text).toContain("FOREIGN KEY");
    const reconstructed = imported(result.text, dialect).content;
    expect(reconstructed.tables).toHaveLength(2);
    expect(reconstructed.relationships[0].fields).toHaveLength(2);
  });
});
