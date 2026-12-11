import { NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type {
  CreateEcommerceListingDto, EcommerceListingDetailDto, EcommerceVariantDimensionsDto, EcommerceVariantValueDto,
} from './dto/ecommerce-listing.dto.js';
import { ecommerceError } from './ecommerce-errors.js';

interface OptionValuePlan {
  id: string;
  label: string;
  normalizedValue: string;
  position: number;
}

interface OptionPlan {
  id: string;
  name: string;
  normalizedName: string;
  position: number;
  values: OptionValuePlan[];
}

interface VariantPlan {
  id: string;
  productId: string;
  combinationKey: string;
  position: number;
  isActive: boolean;
  weightGrams: number | null;
  dimensionsMm: EcommerceVariantDimensionsDto | null;
  values: EcommerceVariantValueDto[];
  create: boolean;
}

export interface EcommerceListingGraph {
  options: OptionPlan[];
  variants: VariantPlan[];
}

type Field = 'options' | 'variants';

function invalidGraph(field: Field): never {
  throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', {
    [field]: 'business:ecommerce.invalid_input',
  });
}

function assertUnused<T>(values: Set<T>, value: T, field: Field): void {
  if (values.has(value)) invalidGraph(field);
  values.add(value);
}

function referenceKey(id?: string, localRef?: string, field: Field = 'options'): string | undefined {
  if (id !== undefined && localRef !== undefined) invalidGraph(field);
  if (id !== undefined) return 'id:' + id.toLowerCase();
  return localRef === undefined ? undefined : 'local:' + localRef;
}

function retainedId(id: string | undefined, available: ReadonlySet<string>): string {
  if (id === undefined) return randomUUID();
  const normalized = id.toLowerCase();
  if (!available.has(normalized)) throw new NotFoundException('business:resource_not_found');
  return normalized;
}

function normalizeLabel(label: string): string {
  return label.normalize('NFC').toLowerCase().normalize('NFC');
}

function combinationKey(values: readonly EcommerceVariantValueDto[]): string {
  const pairs = values.map(({ optionId, valueId }) => [optionId, valueId]);
  pairs.sort(([left], [right]) => left.localeCompare(right, 'en'));
  return createHash('sha256').update(JSON.stringify(pairs)).digest('hex');
}

export function prepareEcommerceListingGraph(
  draft: CreateEcommerceListingDto,
  current?: Pick<EcommerceListingDetailDto, 'options' | 'variants'>,
): EcommerceListingGraph {
  const currentOptions = new Map(current?.options.map(option => [option.id, option]));
  const currentOptionIds = new Set(currentOptions.keys());
  const optionNames = new Set<string>();
  const optionReferences = new Map<string, { id: string; valueReferences: Map<string, string> }>();

  const options = draft.options.map((input, optionIndex): OptionPlan => {
    const key = referenceKey(input.id, input.optionRef);
    if (key && optionReferences.has(key)) invalidGraph('options');
    const optionId = retainedId(input.id, currentOptionIds);
    const currentValues = new Set(currentOptions.get(optionId)?.values.map(value => value.id));
    const normalizedName = normalizeLabel(input.name);
    assertUnused(optionNames, normalizedName, 'options');

    const labels = new Set<string>();
    const valueReferences = new Map<string, string>();
    const values = input.values.map((value, valueIndex): OptionValuePlan => {
      const valueKey = referenceKey(value.id, value.valueRef);
      if (valueKey && valueReferences.has(valueKey)) invalidGraph('options');
      const id = retainedId(value.id, currentValues);
      const normalizedValue = normalizeLabel(value.label);
      assertUnused(labels, normalizedValue, 'options');
      if (valueKey) valueReferences.set(valueKey, id);
      return { id, label: value.label, normalizedValue, position: valueIndex + 1 };
    });
    if (key) optionReferences.set(key, { id: optionId, valueReferences });
    return { id: optionId, name: input.name, normalizedName, position: optionIndex + 1, values };
  });

  const currentVariants = new Map(current?.variants.map(variant => [variant.id, variant]));
  const submittedVariants = new Set<string>();
  const activeCombinations = new Set<string>();
  const activeProducts = new Set<string>();
  const variants = draft.variants.map((input, variantIndex): VariantPlan => {
    const previousId = input.id?.toLowerCase();
    const previous = previousId ? currentVariants.get(previousId) : undefined;
    if (previousId) {
      if (!previous) throw new NotFoundException('business:resource_not_found');
      assertUnused(submittedVariants, previousId, 'variants');
    }

    const selectedOptions = new Set<string>();
    const values = input.values.map((value): EcommerceVariantValueDto => {
      const optionKey = referenceKey(value.optionId, value.optionRef, 'variants');
      const valueKey = referenceKey(value.valueId, value.valueRef, 'variants');
      const option = optionKey ? optionReferences.get(optionKey) : undefined;
      const valueId = valueKey ? option?.valueReferences.get(valueKey) : undefined;
      if (!option || !valueId) invalidGraph('variants');
      assertUnused(selectedOptions, option.id, 'variants');
      return { optionId: option.id, valueId };
    });

    const isActive = input.isActive ?? true;
    const key = combinationKey(values);
    if (isActive) {
      if (values.length !== options.length) invalidGraph('variants');
      if (activeCombinations.has(key)) {
        throw ecommerceError(409, 'VARIANT_COMBINATION_CONFLICT', 'variant_combination_conflict');
      }
      if (activeProducts.has(input.productId)) {
        throw ecommerceError(409, 'SKU_ALREADY_LINKED', 'sku_already_linked');
      }
      activeCombinations.add(key);
      activeProducts.add(input.productId);
    }

    const sameVariant = previous?.productId === input.productId && combinationKey(previous.values) === key;
    return {
      id: sameVariant ? previous.id : randomUUID(),
      productId: input.productId,
      combinationKey: key,
      position: variantIndex + 1,
      isActive,
      weightGrams: input.weightGrams ?? null,
      dimensionsMm: input.dimensionsMm ?? null,
      values,
      create: !sameVariant,
    };
  });
  return { options, variants };
}
