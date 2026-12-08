// Run after `npm run build`. The JSON on stdout is the input to the SDK QA probe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNodiaAiMcpToolDescriptorValid } from '../../dist/nodia-ai-adapter/types/nodia-ai-adapter.types.js';
import { parseNodiaAiStrictJson } from '../../dist/nodia-ai-context/strict-json.js';
import { createNodiaAiBusinessToolFamily } from '../../dist/nodia-ai-products/business/business-tool-family.js';
import { ComposeNodiaAiReadFamiliesUseCase } from '../../dist/nodia-ai-products/use-case/compose-nodia-ai-read-families.use-case.js';
import { isNodiaAiMcpExecutableRegistration } from '../../dist/nodia-ai-tools/types/tool-registry.types.js';
import { NodiaAiToolRegistryUseCase } from '../../dist/nodia-ai-tools/use-case/nodia-ai-tool-registry.use-case.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const names = ['nodia_businesses_list', 'nodia_products_list'];
const schemaAsset = 'nodia-ai-products/contracts/business.schema.json';
const sourceJson = read(`../../dist/${schemaAsset}`);
assert.equal(
  sourceJson,
  read(`../../src/${schemaAsset}`),
  'stale business schema',
);

const manifest = parseNodiaAiStrictJson(
  read('../../dist/nodia-ai/knowledge/manifest.json'),
);
const pin = parseNodiaAiStrictJson(
  read('../../dist/nodia-ai-context/config/knowledge-pin.json'),
);
assert.equal(
  manifest.catalog_release,
  pin.catalog_release,
  'catalog release mismatch',
);
const families = new ComposeNodiaAiReadFamiliesUseCase().execute(
  [createNodiaAiBusinessToolFamily(sourceJson)],
  names,
);
const registry = new NodiaAiToolRegistryUseCase(families, pin.catalog_release);

const descriptors = names.map((name) => {
  const matches = manifest.capability_contracts.filter(
    (contract) => contract.capability_id === name,
  );
  assert.equal(
    matches.length,
    1,
    `expected one published contract for ${name}`,
  );
  const [published] = matches;
  const tool = registry.get(name);
  assert.ok(
    tool?.kind === 'read' && isNodiaAiMcpExecutableRegistration(tool),
    `missing registered read tool ${name}`,
  );
  assert.equal(tool.revision, published.revision);
  assert.equal(
    tool.requirement.input_schema_sha256,
    published.input_schema.sha256,
  );
  assert.equal(
    tool.requirement.output_schema_sha256,
    published.output_schema.sha256,
  );
  assert.equal(
    tool.inputSchemaRef.split('#/$defs/').at(-1),
    published.input_schema.definition,
  );
  assert.equal(
    tool.outputSchemaRef.split('#/$defs/').at(-1),
    published.output_schema.definition,
  );

  // Match the registered-tool projection in ExecuteNodiaAiToolUseCase.descriptors().
  return {
    name: tool.toolName,
    description: tool.description,
    inputSchema: structuredClone(tool.inputSchema),
  };
});
assert.ok(descriptors.every(isNodiaAiMcpToolDescriptorValid));
process.stdout.write(`${JSON.stringify(descriptors, null, 2)}\n`);
