import type { ValidationError } from 'class-validator';
import { ecommerceError } from './ecommerce-errors.js';

export function ecommerceValidationError(errors: ValidationError[]) {
  const fields: Record<string, string> = Object.create(null) as Record<string, string>;
  const visit = (violations: ValidationError[], parent: string) => {
    for (const { property, constraints, children } of violations) {
      if (Object.keys(fields).length >= 32) break;
      if (!/^(?:[a-z][a-z0-9_]*|[0-9]+)$/i.test(property) || property.length > 50) continue;
      const field = parent ? `${parent}.${property}` : property;
      if (constraints) fields[field] = 'business:ecommerce.invalid_input';
      if (children?.length) visit(children, field);
    }
  };
  visit(errors, '');
  return ecommerceError(400, 'INVALID_INPUT', 'invalid_input', fields);
}
