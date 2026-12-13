import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ensureAttributeDefinitions, normalizeAttributeQuantity, prepareListingAttributes } from './attribute-policy.js';
import { SaveEcommerceListingAttributesDto, type EcommerceAttributeDefinitionDto } from './organization.dto.js';

const brand = {
  id: '1863746b-6729-4fb3-8593-01b3fbab65e2', key: 'marca', label: 'Marca', type: 'term', scope: 'listing',
  isVisible: true, isFilterable: true,
  terms: [{ id: 'bba45bde-ed63-4a6b-b640-b29a604ad58a', key: 'campo-claro', label: 'Campo Claro' }],
} satisfies EcommerceAttributeDefinitionDto;
const measure = {
  id: 'a9cce381-32a3-4f53-82d3-a5c2b87f98cb', key: 'presentacion', label: 'Presentación', type: 'quantity',
  scope: 'variant', isVisible: true, isFilterable: true, terms: [],
} satisfies EcommerceAttributeDefinitionDto;
const color = {
  ...brand, id: '645f09ee-c0e8-44e4-a178-47278ec61783', key: 'color', label: 'Color', scope: 'variant',
} satisfies EcommerceAttributeDefinitionDto;
const variantId = 'c095d9d3-e56e-4c57-9752-172009c7cc91';
const optionId = '9d331f8d-a7ba-4fcb-b954-4c7f8fb2a330';
const valueId = '0a78f47a-2197-4379-9947-180ea68fd5fd';
const termId = brand.terms[0].id;

describe('published attribute values', () => {
  it('normalizes decimal quantities exactly while keeping the dimensions distinct', () => {
    expect(normalizeAttributeQuantity('1000', 'g')).toEqual({ quantityKey: 'masa-1000', quantityLabel: '1 kg' });
    expect(normalizeAttributeQuantity('1.000', 'kg')).toEqual(normalizeAttributeQuantity('1000', 'g'));
    expect(normalizeAttributeQuantity('1.001', 'L')).toEqual({ quantityKey: 'volumen-1001', quantityLabel: '1.001 L' });
    expect(normalizeAttributeQuantity('0.005', 'mL')).toEqual({ quantityKey: 'volumen-0p005', quantityLabel: '0.005 mL' });
    expect(normalizeAttributeQuantity('2.000', 'un').quantityKey).toBe('conteo-2');
    for (const value of ['0', '-1', '5e2', '1.0001', '1000000.001']) {
      expect(() => normalizeAttributeQuantity(value, 'kg')).toThrow('business:ecommerce.attribute_value_invalid');
    }
    expect(() => normalizeAttributeQuantity('1.2', 'un')).toThrow('business:ecommerce.attribute_value_invalid');
  });

  it('permits a label change and preserves the public identity of terms already used', () => {
    const used = [{ definitionId: brand.id, termId }];
    expect(() => ensureAttributeDefinitions([brand], [{ ...brand, label: 'Marca comercial' }], used)).not.toThrow();
    expect(() => ensureAttributeDefinitions([brand], [{ ...brand, terms: [] }], used))
      .toThrow('business:ecommerce.attribute_in_use');
    expect(() => ensureAttributeDefinitions([brand], [{ ...brand, scope: 'variant' }], used))
      .toThrow('business:ecommerce.attribute_in_use');
    expect(() => ensureAttributeDefinitions([brand], [{ ...brand, isVisible: false }], used))
      .toThrow('business:ecommerce.attribute_value_invalid');
  });

  it('authorizes the exact subject and one source per public attribute', () => {
    const quantity = { definitionId: measure.id, variantId, amount: '1', unit: 'L' as const };
    const direct = { definitionId: brand.id, variantId: null, termId };
    const mapping = { definitionId: color.id, optionId, terms: [{ valueId, termId }] };
    const definitions = [brand, measure, color];
    const options = [{ optionId, valueId }];
    expect(prepareListingAttributes([quantity, direct], [mapping], definitions, [variantId], options)).toEqual([
      { ...quantity, quantityKey: 'volumen-1000', quantityLabel: '1 L' }, direct,
    ]);
    expect(() => prepareListingAttributes([quantity], [], definitions, [], options))
      .toThrow('business:ecommerce.attribute_value_invalid');
    expect(() => prepareListingAttributes([{ ...direct, termId: valueId }], [], definitions, [variantId], options))
      .toThrow('business:ecommerce.attribute_value_invalid');
    expect(() => prepareListingAttributes([{ ...direct, definitionId: color.id, variantId }], [mapping], definitions, [variantId], options))
      .toThrow('business:ecommerce.attribute_value_invalid');
    expect(() => prepareListingAttributes([], [mapping], definitions, [variantId], []))
      .toThrow('business:ecommerce.attribute_mapping_invalid');
  });

  it('rejects non-string amount and unknown nested fields before the store write', async () => {
    const command = {
      businessId: brand.id, expectedVersion: '3', mappings: [],
      values: [{ definitionId: measure.id, variantId, amount: '1.5', unit: 'L' }],
    };
    const verify = (body: object) => validate(plainToInstance(SaveEcommerceListingAttributesDto, body), {
      whitelist: true, forbidNonWhitelisted: true,
    });
    expect(await verify(command)).toEqual([]);
    expect(await verify({ ...command, values: [{ ...command.values[0], amount: 1.5 }] })).not.toEqual([]);
    expect(await verify({ ...command, values: [{ ...command.values[0], listingId: variantId }] })).not.toEqual([]);
  });
});
