import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const outputDirectory = new URL("../../../.tmp/nodia-db-fixtures/", import.meta.url);

function field(tableId, name, type, additional = {}) {
  return {
    id: tableId + "-" + name,
    name,
    type,
    default: "",
    check: "",
    primary: false,
    unique: false,
    notNull: false,
    increment: false,
    comment: "",
    ...additional,
  };
}

export function scaleDiagram(tableCount) {
  if (tableCount !== 100 && tableCount !== 500) {
    throw new RangeError("El fixture requiere 100 o 500 tablas.");
  }

  const tables = Array.from({ length: tableCount }, (_, index) => {
    const number = String(index + 1).padStart(3, "0");
    const id = "table-" + number;
    const fields = [
      field(id, "id", "INT", { primary: true, notNull: true }),
      field(id, "previous_id", "INT"),
      field(id, "label", "VARCHAR", { size: 80, notNull: true }),
      field(id, "amount", "DECIMAL", { size: "10,2", default: 0 }),
    ];
    return {
      id,
      name: "benchmark_" + number,
      x: (index % 10) * 300,
      y: Math.floor(index / 10) * 180,
      fields,
      comment: "",
      indices: [{ name: "ix_benchmark_" + number + "_label", unique: false, fields: ["label"] }],
      color: "#276579",
    };
  });

  const relationships = tables.slice(1).map((table, index) => ({
    id: "fk-" + table.id,
    name: "fk_" + table.name + "_previous",
    startTableId: table.id,
    startFieldId: table.fields[1].id,
    endTableId: tables[index].id,
    endFieldId: tables[index].fields[0].id,
    cardinality: "many_to_one",
    updateConstraint: "No action",
    deleteConstraint: "Set null",
  }));

  return {
    title: "Benchmark Nodia DB " + tableCount,
    database: "generic",
    tables,
    relationships,
    notes: [],
    subjectAreas: [],
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [command, count, ...extra] = process.argv.slice(2);
  if (command !== "scale" || !["100", "500"].includes(count) || extra.length > 0) {
    console.error("Uso: node ops/lab/nodia-db/generate-fixtures.mjs scale 100|500");
    process.exitCode = 2;
  } else {
    await mkdir(outputDirectory, { recursive: true });
    const outputFile = new URL("scale-" + count + ".json", outputDirectory);
    await writeFile(outputFile, JSON.stringify(scaleDiagram(Number(count)), null, 2) + "\n", "utf8");
    console.log(fileURLToPath(outputFile));
  }
}
