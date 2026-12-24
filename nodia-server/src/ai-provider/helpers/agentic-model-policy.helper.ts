const allowedIdsKey = 'allowed_model_ids';
const retiredIdsKey = 'retired_model_ids';
const legacyModelAliases = ['model', 'chat_model', 'default_model'] as const;
const modelRoles = ['selected_model', 'ocr_model', 'ocr_focus_model'] as const;

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function parseAgenticAllowedModelIds(value: unknown): Set<string> | null {
  if (!Array.isArray(value) || value.length > 1000) return null;
  const ids = new Set<string>();
  for (const id of value) {
    if (typeof id !== 'string' || id === '' || id.trim() !== id || /[\p{Cc}\p{Cs}]/u.test(id)
      || Buffer.byteLength(id, 'utf8') > 1024 || ids.has(id))
      return null;
    ids.add(id);
  }
  return ids;
}

export function allowedAgenticModelIds(modeFields: unknown): ReadonlySet<string> | null {
  const fields = record(modeFields);
  if (!Object.hasOwn(fields, allowedIdsKey)) return null;
  // An invalid stored restriction must not reopen the provider's entire catalog.
  return parseAgenticAllowedModelIds(fields[allowedIdsKey]) ?? new Set<string>();
}

export function hasAgenticModelPolicy(modeFields: unknown): boolean {
  const fields = record(modeFields);
  return Object.hasOwn(fields, allowedIdsKey) || Object.hasOwn(fields, retiredIdsKey);
}

function modelAllowed(modeFields: unknown) {
  const fields = record(modeFields);
  const allowed = allowedAgenticModelIds(fields);
  const retired = Object.hasOwn(fields, retiredIdsKey)
    ? parseAgenticAllowedModelIds(fields[retiredIdsKey])
    : new Set<string>();
  return (id: unknown): boolean => typeof id === 'string' && retired !== null
    && !retired.has(id) && (allowed?.has(id) ?? true);
}

export function filterAgenticModels<T extends { id: string }>(
  modeFields: unknown,
  models: T[],
): T[] {
  if (!hasAgenticModelPolicy(modeFields)) return models;
  const isAllowed = modelAllowed(modeFields);
  return models.filter(model => isAllowed(model.id));
}

export function isAgenticModelAllowed(modeFields: unknown, id: string): boolean {
  return modelAllowed(modeFields)(id);
}

export function restrictAgenticModelFields(
  fields: Record<string, unknown>,
  policy: unknown = fields,
): Record<string, unknown> {
  if (!hasAgenticModelPolicy(policy)) return fields;
  const result = { ...fields };
  const isAllowed = modelAllowed(policy);
  if (Object.hasOwn(fields, 'available_models')) {
    result.available_models = Array.isArray(fields.available_models)
      ? fields.available_models.filter(model => isAllowed(record(model).id))
      : [];
  }
  const hasAllowlist = Object.hasOwn(record(policy), allowedIdsKey);
  const selected = hasAllowlist ? fields.selected_model
    : fields.selected_model ?? fields.model ?? fields.chat_model ?? fields.default_model;
  if (!isAllowed(selected)) {
    delete result.thinking_level;
    delete result.enable_extended_thinking;
  }
  for (const key of legacyModelAliases) {
    if (hasAllowlist || (fields[key] != null && !isAllowed(fields[key]))) delete result[key];
  }
  for (const key of modelRoles) {
    if (fields[key] != null && !isAllowed(fields[key])) delete result[key];
  }
  if (Object.hasOwn(fields, 'thinking_levels'))
    result.thinking_levels = Object.fromEntries(
      Object.entries(record(fields.thinking_levels)).filter(([id]) => isAllowed(id)),
    );
  return result;
}

/** Discovery refreshes the metadata of models already activated on a curated connection. */
export function refreshAgenticModelMetadata<T extends { id: string }>(
  modeFields: unknown,
  models: readonly T[],
): readonly unknown[] {
  const allowed = allowedAgenticModelIds(modeFields);
  const isAllowed = modelAllowed(modeFields);
  const currentModels = hasAgenticModelPolicy(modeFields)
    ? models.filter(model => isAllowed(model.id)) : models;
  if (!allowed) return currentModels;
  const saved = record(modeFields).available_models;
  if (!Array.isArray(saved)) return [];
  const discovered = new Map(currentModels.map(model => [model.id, model]));
  return saved.flatMap((model: unknown) => {
    const { id } = record(model);
    if (typeof id !== 'string' || !isAllowed(id)) return [];
    return [discovered.get(id) ?? model];
  });
}
