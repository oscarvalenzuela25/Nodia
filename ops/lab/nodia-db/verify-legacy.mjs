import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [legacyPath, ...extra] = process.argv.slice(2);
assert(legacyPath && extra.length === 0, "Indica la copia aislada del commit legado en el argumento.");
const source = pathToFileURL(resolve(legacyPath) + sep);
const manifestUrl = new URL("./manifest.json", import.meta.url);
const generated = new URL("../../../.tmp/nodia-db-fixtures/", import.meta.url);
const readJson = (url) => JSON.parse(readFileSync(url, "utf8"));
const readInput = (file) => readFileSync(new URL(file, manifestUrl), "utf8");
const manifest = readJson(manifestUrl);

// El árbol Vite legado usa imports ESM relativos sin extensión.
registerHooks({
  resolve(specifier, context, next) {
    if (context.conditions.includes("import") &&
        context.parentURL?.startsWith(source.href + "src/") &&
        specifier.startsWith(".") && !specifier.endsWith(".js")) {
      const target = new URL(specifier, context.parentURL);
      for (const suffix of [".js", "/index.js"]) {
        if (existsSync(fileURLToPath(target) + suffix)) return next(target.href + suffix, context);
      }
    }
    return next(specifier, context);
  },
});

const requireLegacy = createRequire(new URL("package.json", source));
const load = (file) => import(new URL(file, source).href);
const { Validator } = requireLegacy("jsonschema");
const { Parser } = requireLegacy("node-sql-parser");
const { Parser: OracleParser } = requireLegacy("oracle-sql-parser");
const { jsonSchema, ddbSchema } = await load("src/data/schemas.js");
const { dbToTypes } = await load("src/data/datatypes.js");
const { importSQL } = await load("src/utils/importSQL/index.js");
const { exportSQL } = await load("src/utils/exportSQL/index.js");
const genericExporters = await load("src/utils/exportSQL/generic.js");
const { fromDBML } = await load("src/utils/importFrom/dbml.js");
const { isRtl } = await load("src/i18n/utils/rtl.js");
const validator = new Validator();

function assertGraph(tables, relationships, expected) {
  assert.equal(tables.length, expected.tables, expected.file);
  assert.equal(relationships.length, expected.relationships, expected.file);
  const fields = new Map(tables.map((table) =>
    [table.id, new Set(table.fields.map((field) => field.id))]));
  assert.equal(fields.size, tables.length, expected.file);
  assert.equal([...fields.values()].reduce((sum, table) => sum + table.size, 0), expected.fields, expected.file);
  for (const relation of relationships) {
    for (const pair of relation.fields ?? [relation]) {
      assert(fields.get(relation.startTableId)?.has(pair.startFieldId), relation.name);
      assert(fields.get(relation.endTableId)?.has(pair.endFieldId), relation.name);
    }
  }
}

function assertGenerated(expected) {
  const bytes = readFileSync(new URL(expected.file, generated));
  assert.equal(bytes.length, expected.bytes, expected.file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256, expected.file);
  return bytes;
}

for (const fixture of manifest.diagrams) {
  const record = JSON.parse(readInput(fixture.file));
  const schema = fixture.format === "ddb" ? ddbSchema : jsonSchema;
  const validation = validator.validate(record, schema);
  assert.equal(validation.valid, fixture.accepted, fixture.file);
  if (!fixture.accepted) {
    assert(validation.errors.some(({ property }) => property === fixture.errorPath), fixture.file);
    continue;
  }
  assertGraph(record.tables, record.relationships, fixture);
  if (fixture.locale) assert.equal(isRtl(fixture.locale), true, fixture.file);
}

for (const fixture of manifest.folders) {
  const record = JSON.parse(readInput(fixture.file));
  assert.equal(record.database, fixture.database, fixture.file);
  assert.deepEqual(record.pan, fixture.pan, fixture.file);
  assert.equal(record.zoom, fixture.zoom, fixture.file);
  assert.equal(typeof record.name, "string", fixture.file);
  assert.equal(Object.hasOwn(record, "relationships"), false, fixture.file);
  assert.equal(Object.hasOwn(record, "subjectAreas"), false, fixture.file);
  assert(Array.isArray(record.areas), fixture.file);
  assertGraph(record.tables, record.references, fixture);
}

for (const fixture of manifest.sql) {
  const sql = readInput(fixture.file);
  const ast = fixture.database === "oraclesql"
    ? new OracleParser().parse(sql)
    : new Parser().astify(sql, { database: fixture.database });
  const result = importSQL(ast, fixture.database, fixture.database);
  assert.deepEqual(result.tables.map(({ name }) => name), fixture.tables, fixture.file);
  assert.equal(result.relationships.length, fixture.relationships, fixture.file);
  const output = exportSQL({
    ...result,
    references: result.relationships,
    database: fixture.database,
    views: [],
  });
  for (const clause of fixture.exportIncludes) assert(output.includes(clause), fixture.file + " / " + clause);
  for (const clause of fixture.exportOmits) assert(!output.includes(clause), fixture.file + " / " + clause);
}

const generic = JSON.parse(readInput("dialects/generic.json"));
const genericExport = { tables: generic.tables, references: generic.relationships,
  database: generic.database, views: generic.views, types: [] };
for (const name of ["jsonToMySQL", "jsonToPostgreSQL", "jsonToSQLite", "jsonToMariaDB", "jsonToSQLServer"]) {
  const sql = genericExporters[name](genericExport);
  for (const marker of ["field_sample", "sample_readings", "REFERENCES", "sector_id", "relay_id"]) {
    assert(sql.includes(marker), name + " / " + marker);
  }
}

const malformedSql = manifest.malformedSql;
assert.throws(() => new Parser().astify(readInput(malformedSql.file), { database: malformedSql.database }),
  (error) => error.location?.start?.line === malformedSql.line &&
    error.location?.start?.column === malformedSql.column);

const malformedDbml = manifest.malformedDbml;
const invalidDbml = readInput(malformedDbml.file);
assert.throws(() => fromDBML(invalidDbml, "generic"), (error) => {
  const diagnostic = error.diags?.[0];
  return diagnostic?.location.start.line === malformedDbml.line &&
    diagnostic.location.start.column === malformedDbml.column && diagnostic.code === malformedDbml.code;
});
const repairedDbml = fromDBML(invalidDbml.replace("[not a setting]", "[not null]"), "generic");
assert.deepEqual(repairedDbml.tables.map(({ name }) => name), ["field_sample"]);

for (const fixture of manifest.generated.scale) {
  const document = JSON.parse(assertGenerated(fixture).toString("utf8"));
  assert(validator.validate(document, jsonSchema).valid, fixture.file);
  assertGraph(document.tables, document.relationships, fixture);
  const indices = document.tables.reduce((sum, table) => sum + table.indices.length, 0);
  assert.equal(indices, fixture.indices, fixture.file);
  assert(document.tables.every((table) => table.fields.every((field) => dbToTypes.generic[field.type])), fixture.file);
}
assertGenerated(manifest.generated.backup);
console.log("Fixtures, contratos del legado y hashes generados verificados.");
