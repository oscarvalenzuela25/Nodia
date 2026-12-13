import { describe, expect, it } from 'vitest';
import { isProductUpdateProposalIntent } from './product-update-proposal-intent.js';

describe('isProductUpdateProposalIntent', () => {
  it.each([
    'Prepara una propuesta para desactivar el producto Almendras del Negocio A.',
    'Prepara la desactivación del producto Almendras del Negocio A.',
    'Desactiva el producto GTC-QA-04.',
    'Por favor, cambia el precio del producto Almendras a $3.100.',
    'Prepare a proposal to update the product Test almonds.',
  ])('recognizes an explicit product proposal request', (text) => {
    expect(isProductUpdateProposalIntent(text)).toBe(true);
  });

  it.each([
    'Muestra los precios de los productos del Negocio A.',
    '¿Cómo puedo desactivar un producto?',
    'Confirma la propuesta del producto Almendras.',
    'Prepara una propuesta para anular la venta del producto Almendras.',
    'Desactiva el producto',
    'Desactiva el producto Almendras\nEste es otro turno.',
    'Desactiva el producto ' + 'A'.repeat(512),
  ])('does not route other requests to the product proposal profile', (text) => {
    expect(isProductUpdateProposalIntent(text)).toBe(false);
  });
});
