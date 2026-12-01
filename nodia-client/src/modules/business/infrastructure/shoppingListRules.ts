import { z } from "zod";

export const maxListItems = 500;
export const maxListName = 150;

export const shoppingListQuantity = z.string()
  .regex(/^(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/u)
  .refine(value => /[1-9]/u.test(value));

export const normalizableShoppingListName = z.string().refine(name => {
  const points = Array.from(name.trim());
  return points.length > 0 && points.length <= maxListName &&
    points.every(character => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127);
});

export function normalizeListQuantity(value: string): string | null {
  const parsed = shoppingListQuantity.safeParse(value.trim().replace(",", "."));
  if (!parsed.success) return null;
  const [whole, fraction] = parsed.data.split(".");
  const significant = fraction?.replace(/0+$/u, "");
  return significant ? `${whole}.${significant}` : whole;
}
