import type { MigrationInterface, QueryRunner } from 'typeorm';

// Explicit connection configuration. These successor IDs were observed in
// Antigravity CLI 1.6.3 and the existing Codex catalog, respectively.
const heliumLow = { id: 'gemini-helium-low', label: 'Gemini Helium (Low)', level: 'low' };
const heliumMedium = { id: 'gemini-helium-medium', label: 'Gemini Helium (Medium)', level: 'medium' };
const heliumHigh = { id: 'gemini-helium-high', label: 'Gemini Helium (High)', level: 'high' };
const heliumExtra = { id: 'gemini-helium-xhigh', label: 'Gemini Helium (XHigh)', level: 'xhigh' };
const heliumVariants = [heliumLow, heliumMedium, heliumHigh, heliumExtra];
const codexSol = { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' };
const codexIds = ['gpt-6.1-terra', codexSol.id];
const modelKeys = new Set([
  'allowed_model_ids', 'retired_model_ids', 'available_models', 'selected_model',
  'model', 'chat_model', 'default_model', 'ocr_model', 'ocr_focus_model',
  'thinking_level', 'thinking_levels', 'enable_extended_thinking',
]);
type Fields = Record<string, unknown>;
type Replacement = { id: string; label: string; level?: string };
type Connection = {
  id: string;
  key: 'openai' | 'gemini' | 'google';
  fields: unknown;
  default_mode: 'agentic' | 'api_key' | null;
  use_api_key: boolean;
};

function record(value: unknown): Fields | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Fields : undefined;
}

function modelFields(fields: Fields, keep: boolean): Fields {
  return Object.fromEntries(Object.entries(fields).filter(([key]) => modelKeys.has(key) === keep));
}

function rotateAgenticFields(fields: Fields, codex: boolean): Fields {
  const levelsBefore = record(fields.thinking_levels) ?? {};
  const legacyHelium = heliumVariants.find(model => model.level ===
    (levelsBefore['gemini-4-hydrogen'] ?? fields.thinking_level)) ?? heliumHigh;
  const replacements = new Map<string, Replacement>(codex ? [
    ['gpt-6-luna', codexSol], ['gpt-6.1-sol', codexSol],
  ] : [
    ['gemini-4-hydrogen', legacyHelium],
    ['gemini-4-hydrogen-low', heliumLow], ['gemini-4-hydrogen-medium', heliumMedium],
    ['gemini-4-hydrogen-high', heliumHigh], ['gemini-4-hydrogen-xhigh', heliumExtra],
  ]);
  const retired = new Set([
    ...(Array.isArray(fields.retired_model_ids)
      ? fields.retired_model_ids.filter((id: unknown): id is string => typeof id === 'string') : []),
    ...replacements.keys(),
  ]);
  const allowed = codex ? codexIds
    : Array.isArray(fields.allowed_model_ids)
      ? [...new Set(fields.allowed_model_ids.map((id: string) => replacements.get(id)?.id ?? id))]
      : undefined;
  const isAllowed = (id: unknown): id is string => typeof id === 'string'
    && !retired.has(id) && (allowed?.includes(id) ?? true);
  const previousModels: unknown[] = Array.isArray(fields.available_models) ? fields.available_models : [];
  const active = new Map<string, Fields>();
  for (const value of previousModels) {
    const model = record(value);
    if (model && isAllowed(model.id)) active.set(model.id, model);
  }

  // Use existing metadata for a successor when present. An explicitly
  // activated successor can have just its identity until catalog refresh.
  function activateSuccessor(id: unknown) {
    const model = typeof id === 'string' ? replacements.get(id) : undefined;
    if (!model || !isAllowed(model.id)) return undefined;
    if (!active.has(model.id)) active.set(model.id, { id: model.id, name: model.label, displayName: model.label });
    return model;
  }
  for (const value of previousModels) activateSuccessor(record(value)?.id);
  const previous = fields.selected_model ?? fields.model ?? fields.chat_model ?? fields.default_model;
  const successor = activateSuccessor(previous);
  const selected = successor?.id ?? (isAllowed(previous) ? previous : null);
  const levels = Object.fromEntries(Object.entries(levelsBefore).filter(([id]) => isAllowed(id)));
  for (const [id, model] of replacements) {
    if (model.level && levelsBefore[id] === model.level && isAllowed(model.id)
      && !Object.hasOwn(levels, model.id)) levels[model.id] = model.level;
  }

  const next: Fields = { ...fields, retired_model_ids: [...retired],
    available_models: [...active.values()], selected_model: selected };
  if (allowed) next.allowed_model_ids = allowed;
  for (const alias of ['model', 'chat_model', 'default_model']) delete next[alias];
  for (const role of ['ocr_model', 'ocr_focus_model']) {
    if (fields[role] != null && !isAllowed(fields[role])) next[role] = null;
  }
  if (successor || selected === null) {
    delete next.thinking_level;
    delete next.enable_extended_thinking;
  }
  if (successor) {
    const savedEffort = Object.hasOwn(levels, successor.id) ? levels[successor.id]
      : typeof previous === 'string' && Object.hasOwn(levelsBefore, previous)
        ? levelsBefore[previous] : fields.thinking_level;
    const supported = active.get(successor.id)?.supportedReasoningEfforts;
    const effort = successor.level ?? (typeof savedEffort === 'string'
      && Array.isArray(supported) && supported.includes(savedEffort) ? savedEffort : undefined);
    if (effort) {
      next.thinking_level = effort;
      levels[successor.id] = effort;
    } else if (savedEffort === null) {
      levels[successor.id] = null;
    } else {
      delete levels[successor.id];
    }
  }
  if (Object.hasOwn(fields, 'thinking_levels') || Object.keys(levels).length > 0) next.thinking_levels = levels;
  return next;
}

function rotateConnection(connection: Connection): Fields {
  const fields = record(connection.fields);
  if (!fields) throw new Error('agentic_model_rotation:invalid_connection_fields');
  const agentic = record(fields.agentic);
  const scoped = Boolean(agentic || record(fields.api_key));
  const legacyApi = connection.default_mode === 'api_key' || (!connection.default_mode && connection.use_api_key);
  const previous = agentic ?? (!scoped && !legacyApi ? modelFields(fields, true) : {});
  const next = legacyApi ? { ...fields } : modelFields(fields, false);
  if (legacyApi && !scoped) next.api_key = modelFields(fields, true);
  next.agentic = rotateAgenticFields(previous, connection.key === 'openai');
  return next;
}

export class RotateCuratedAgenticModels1794610000000 implements MigrationInterface {
  name = 'RotateCuratedAgenticModels1794610000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query("SET LOCAL lock_timeout = '5s'");
    const connections: Connection[] = await runner.query(`
      SELECT provider.id::text, catalog.key, provider.fields, provider.default_mode, provider.use_api_key
      FROM ai_providers provider
      JOIN ai_provider_catalog catalog ON catalog.id = provider.catalog_id
      WHERE catalog.key IN ('gemini', 'google', 'openai')
        AND (provider.use_agentic OR provider.default_mode = 'agentic' OR provider.fields ? 'agentic')
      ORDER BY provider.id
      FOR UPDATE OF provider
    `);
    for (const connection of connections) {
      await runner.query(`
        UPDATE ai_providers SET fields = $2::jsonb, updated_at = now()
        WHERE id = $1 AND fields IS DISTINCT FROM $2::jsonb
      `, [connection.id, JSON.stringify(rotateConnection(connection))]);
    }
  }

  async down(): Promise<void> {
    // Restoring the previous per-role selections requires the release backup.
    throw new Error('agentic_model_rotation:restore_provider_configuration_from_pre_release_backup');
  }
}
