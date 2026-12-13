import { describe, expect, it } from "vitest";
import { generateTextExport, type TextExportFormat } from "../../../modules/formats/text";
import { textSchema } from "./fixture";

const document = textSchema();

describe("text export projection", () => {
  it("documents SQL names, keys, checks, views, and notes as escaped content", () => {
    const { text, warnings } = generateTextExport(document, "markdown");
    expect(warnings).toEqual([]);
    expect(text).toContain("QA &#124; Ledger &lt;example&gt;");
    expect(text).toContain("label &#124; name");
    expect(text).toContain("Primary key:** order, group id");
    expect(text).toContain("(account order, account group)");
    expect(text).toContain("(order, group id)");
    expect(text).toContain("total &gt;= 0");
    expect(text).toContain("SELECT");
    expect(text).toContain("&lt;img src=x&gt;");
    expect(text).not.toContain("<img");
  });

  it("assigns distinct Mermaid aliases and preserves paired cardinality for typed IDs", () => {
    const { text, warnings } = generateTextExport(document, "mermaid");
    expect(text).toContain('table1["billing.ledger &quot;account&quot;"]');
    expect(text).toContain('table2["billing.ledger account"]');
    expect(text).toContain('table2 }o--|| table1 : "fk_order_account"');
    expect(text).toContain("account_order FK");
    expect(warnings.join("\n")).toContain("composite relationships");
  });

  it("keeps database field keys and distinguishes nullable and generated insert values in TypeScript and Kysely", () => {
    const ts = generateTextExport(document, "typescript").text;
    expect(ts).toContain('"group id": number;');
    expect(ts).toContain('"id"?: number;');
    expect(ts).toContain('"active": boolean | null;');
    expect(ts).toContain('export type PaymentStatus = "in progress" | "paid \\"on time\\"";');
    expect(ts).toContain('"tags": Array<string>;');
    const kysely = generateTextExport(document, "kysely").text;
    expect(kysely).toContain('"billing.ledger \\"account\\"": LedgerAccountTable;');
    expect(kysely).toContain('"active": Generated<boolean | null>;');
  });

  it.each([
    ["prisma", "@@id([order, groupId])", "fields: [accountOrder, accountGroup]"],
    ["drizzle", "columns: [table.order, table.groupId]", "foreignColumns: [ledgerAccount.order, ledgerAccount.groupId]"],
    ["typeorm", 'tableName: "ledger \\"account\\""', 'columnNames: ["accountOrder", "accountGroup"]'],
    ["sqlalchemy", 'sa.PrimaryKeyConstraint("order", "group_id")', 'ForeignKeyConstraint(["account_order", "account_group"]'],
  ] satisfies readonly (readonly [TextExportFormat, string, string])[])(
    "preserves compound keys in %s",
    (format, primary, foreign) => {
      const { text } = generateTextExport(document, format);
      expect(text).toContain(primary);
      expect(text).toContain(foreign);
    },
  );

  it("explains the composite foreign key gap in Django and Eloquent", () => {
    const django = generateTextExport(document, "django");
    expect(django.text).toContain('models.CompositePrimaryKey("order", "group_id")');
    expect(django.text).toContain('db_column="account group"');
    expect(django.warnings.join("\n")).toContain("single-column mapping: fk_order_account");
    const php = generateTextExport(document, "eloquent");
    expect(php.text).toContain("abstract class LedgerAccount extends Model");
    expect(php.text).toContain("protected $table = 'billing.ledger account';");
    expect(php.warnings.join("\n")).toContain("composite key or junction table: fk_order_account");
  });

  it("treats SQL Server TIMESTAMP as a generated binary rowversion", () => {
    const tsql = textSchema("transactsql");
    const types = generateTextExport(tsql, "typescript").text;
    expect(types).toContain('"created": Uint8Array | null;');
    expect(generateTextExport(tsql, "typeorm").text).toContain('type: "rowversion", nullable: true, insert: false, update: false');
    expect(generateTextExport(tsql, "sqlalchemy").text).toContain("mssql.ROWVERSION()");
  });

  it.each(["mysql", "mariadb", "sqlite", "transactsql", "oraclesql"] as const)(
    "produces nonempty consumer code from the %s profile",
    (database) => {
      const fixture = textSchema(database);
      const formats = ["prisma", "drizzle", "typeorm", "django", "sqlalchemy", "eloquent"] as const;
      for (const format of formats) {
        const { text } = generateTextExport(fixture, format);
        expect(text).toContain("ledger");
      }
    },
  );
});
