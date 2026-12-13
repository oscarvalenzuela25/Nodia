import { ecommerceError } from '../ecommerce-errors.js';
import {
  type EcommerceAttributeDefinitionDto, type EcommerceAttributeMappingDto, type EcommerceAttributeValueDto,
  quantityAmountPattern, quantityUnits, type QuantityUnit,
} from './organization.dto.js';

type Dimension = 'masa' | 'volumen' | 'conteo';
type ManualTerm = { definitionId: string; variantId: string | null; termId: string };
type ManualQuantity = { definitionId: string; variantId: string | null; amount: string; unit: QuantityUnit;
  quantityKey: string; quantityLabel: string };
export type OrganizationAttributeValue = ManualTerm | ManualQuantity;
export type UsedTerm = { definitionId: string; termId: string | null };
export type OptionValue = { optionId: string; valueId: string };

const dimensions: Record<QuantityUnit, Dimension> = { g: 'masa', kg: 'masa', mL: 'volumen', L: 'volumen', un: 'conteo' };
const scaledMax = 1_000_000_000_000n;

function invalidValue(): never {
  throw ecommerceError(400, 'ATTRIBUTE_VALUE_INVALID', 'attribute_value_invalid');
}

function invalidMapping(): never {
  throw ecommerceError(400, 'ATTRIBUTE_MAPPING_INVALID', 'attribute_mapping_invalid');
}

function inUse(): never {
  throw ecommerceError(409, 'ATTRIBUTE_IN_USE', 'attribute_in_use');
}

function distinct<T>(values: readonly T[], project: (value: T) => string): boolean {
  return new Set(values.map(project)).size === values.length;
}

function formatDecimal(scaled: bigint, precision: number): string {
  const factor = 10n ** BigInt(precision);
  const decimal = (scaled % factor).toString().padStart(precision, '0').replace(/0+$/, '');
  return (scaled / factor).toString() + (decimal ? '.' + decimal : '');
}

export function normalizeAttributeQuantity(value: string, unit: QuantityUnit) {
  if (!quantityAmountPattern.test(value) || !quantityUnits.includes(unit)) invalidValue();
  const [integer, fraction = ''] = value.split('.');
  const isLargerUnit = unit === 'kg' || unit === 'L';
  const scaled = (BigInt(integer) * 1000n + BigInt(fraction.padEnd(3, '0'))) * (isLargerUnit ? 1000n : 1n);
  const dimension = dimensions[unit];
  if (scaled <= 0n || scaled > scaledMax || (dimension === 'conteo' && scaled % 1000n !== 0n)) invalidValue();
  const canonical = formatDecimal(scaled, 3);
  const useLargerUnit = dimension !== 'conteo' && scaled >= 1_000_000n;
  const displayUnit = dimension === 'masa' ? (useLargerUnit ? 'kg' : 'g')
    : dimension === 'volumen' ? (useLargerUnit ? 'L' : 'mL') : 'un';
  return {
    quantityKey: dimension + '-' + canonical.replace('.', 'p'),
    quantityLabel: (useLargerUnit ? formatDecimal(scaled, 6) : canonical) + ' ' + displayUnit,
  };
}

export function ensureAttributeDefinitions(
  current: readonly EcommerceAttributeDefinitionDto[],
  proposed: readonly EcommerceAttributeDefinitionDto[],
  usage: readonly UsedTerm[],
) {
  if (!distinct(proposed, def => def.id) || !distinct(proposed, def => def.key) || proposed.some(def =>
    (!def.isVisible && def.isFilterable) || (def.type === 'quantity' && def.terms.length > 0) ||
    !distinct(def.terms, term => term.id) || !distinct(def.terms, term => term.key))) invalidValue();

  const before = new Map(current.map(def => [def.id, def]));
  const after = new Map(proposed.map(def => [def.id, def]));
  for (const { definitionId, termId } of usage) {
    const known = before.get(definitionId);
    const revised = after.get(definitionId);
    if (!known || !revised || known.key !== revised.key || known.type !== revised.type || known.scope !== revised.scope) inUse();
    if (termId && known.terms.find(term => term.id === termId)?.key !== revised.terms.find(term => term.id === termId)?.key) {
      inUse();
    }
  }
}

export function prepareListingAttributes(
  values: readonly EcommerceAttributeValueDto[],
  mappings: readonly EcommerceAttributeMappingDto[],
  definitions: readonly EcommerceAttributeDefinitionDto[],
  variants: readonly string[],
  options: readonly OptionValue[],
) {
  if (!distinct(values, value => value.definitionId + ':' + (value.variantId ?? ''))) invalidValue();
  if (!distinct(mappings, mapping => mapping.definitionId)) invalidMapping();
  const byId = new Map(definitions.map(def => [def.id, def]));
  const variantIds = new Set(variants);
  const sources = new Set(options.map(option => option.optionId + ':' + option.valueId));
  const mappedDefinitions = new Set(mappings.map(mapping => mapping.definitionId));
  const manual = values.map(({ definitionId, variantId, termId, amount, unit }): OrganizationAttributeValue => {
    const definition = byId.get(definitionId);
    if (!definition || mappedDefinitions.has(definitionId) ||
        (definition.scope === 'listing' ? variantId !== null : !variantId || !variantIds.has(variantId))) invalidValue();
    if (definition.type === 'term') {
      if (!termId || amount !== undefined || unit !== undefined || !definition.terms.some(term => term.id === termId)) invalidValue();
      return { definitionId, variantId, termId };
    }
    if (termId !== undefined || amount === undefined || unit === undefined) invalidValue();
    return { definitionId, variantId, amount, unit, ...normalizeAttributeQuantity(amount, unit) };
  });
  for (const { definitionId, optionId, terms } of mappings) {
    const definition = byId.get(definitionId);
    if (definition?.scope !== 'variant' || definition.type !== 'term' || !distinct(terms, term => term.valueId) ||
        terms.some(({ valueId, termId }) => !sources.has(optionId + ':' + valueId) ||
          !definition.terms.some(term => term.id === termId))) invalidMapping();
  }
  return manual;
}
