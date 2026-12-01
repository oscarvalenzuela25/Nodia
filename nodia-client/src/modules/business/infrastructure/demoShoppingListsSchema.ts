import { z } from "zod";
import { DemoStorageError } from "../../../demo/demoStorage";
import { maxListItems, normalizableShoppingListName, shoppingListQuantity } from "./shoppingListRules";

const id = z.uuidv4();
const version = z.int().min(1).max(2_147_483_647);
const name = normalizableShoppingListName.transform(value => value.trim());

export const demoListItems = z.array(z.object({
  id,
  product_id: id,
  name: z.string().min(1),
  quantity: shoppingListQuantity,
  checked: z.boolean(),
  check_version: version,
})).max(maxListItems).refine(items =>
  new Set(items.map(item => item.id)).size === items.length &&
  new Set(items.map(item => item.product_id)).size === items.length);

const storedShoppingList = z.object({
  id,
  business_id: id,
  name,
  is_active: z.boolean(),
  version,
  items: demoListItems,
  create_key: id,
  initial: z.object({ name, items: demoListItems }),
});

export const demoShoppingListsSchema = z.array(storedShoppingList).refine(lists =>
  new Set(lists.map(list => list.id)).size === lists.length &&
  new Set(lists.map(list => `${list.business_id}:${list.create_key}`)).size === lists.length);

export type DemoShoppingList = z.infer<typeof storedShoppingList>;

export class DemoShoppingListError extends DemoStorageError {
  readonly status: 404 | 409;
  readonly key: `business:${string}`;

  constructor(status: 404 | 409, key: `business:${string}`) {
    super("conflict");
    this.name = "DemoShoppingListError";
    this.status = status;
    this.key = key;
  }
}
