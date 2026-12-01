import { z } from "zod";
import { DemoStorageError } from "../../../demo/demoStorage";
import type { ShoppingListDetail, ShoppingListDraft, ShoppingListTransport } from "../pages/BusinessDetail/components/ListsTab/infrastructure/services";
import { getDemoProducts } from "./demoBusinessCatalog";
import { readBusinessDemo, writeBusinessDemo, type BusinessDemoState } from "./demoBusinessState";
import { DemoShoppingListError, type DemoShoppingList } from "./demoShoppingListsSchema";
import { maxListItems, maxListName, normalizeListQuantity, normalizableShoppingListName, shoppingListQuantity } from "./shoppingListRules";

const uuid = z.uuidv4();
const draftSchema = z.object({
  name: normalizableShoppingListName.transform(value => value.trim()),
  items: z.array(z.object({ product_id: uuid, item_id: uuid.optional(), quantity: shoppingListQuantity })).max(maxListItems),
});
const pageSchema = z.object({
  page: z.int().min(1).max(100_000),
  limit: z.int().min(1).max(100),
  search: z.string().trim().max(maxListName).optional(),
});
const searchKey = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function missing(): never {
  throw new DemoShoppingListError(404, "business:resource_not_found");
}

function requireBusiness(state: BusinessDemoState, businessId: string): void {
  if (!state.businesses.some(business => business.id === businessId)) missing();
}

function requireList(state: BusinessDemoState, businessId: string, id: string): DemoShoppingList {
  return state.shoppingLists?.find(list => list.business_id === businessId && list.id === id) ?? missing();
}

function scopedProducts(state: BusinessDemoState, businessId: string) {
  return new Map(state.products.filter(product => product.business_id === businessId && product.is_active)
    .map(product => [product.id, product]));
}

function summary(list: DemoShoppingList) {
  return { id: list.id, name: list.name, version: list.version, is_active: list.is_active, item_count: list.items.length };
}

function detail(state: BusinessDemoState, list: DemoShoppingList): ShoppingListDetail {
  const catalog = scopedProducts(state, list.business_id);
  return {
    ...summary(list),
    items: list.items.map((item, position) => {
      const product = catalog.get(item.product_id);
      return { ...item, name: product?.name ?? item.name, available: Boolean(product), position };
    }),
  };
}

function initialReceipt(list: DemoShoppingList): ShoppingListDetail {
  const { name, items } = list.initial;
  return { id: list.id, name, items: items.map((item, position) => ({ ...item, position, available: true })),
    is_active: true, version: 1, item_count: items.length };
}

function normalizeDraft(input: ShoppingListDraft, editing: boolean): ShoppingListDraft {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) throw new DemoStorageError("invalid", parsed.error);
  const products = new Set(parsed.data.items.map(item => item.product_id));
  const retained = parsed.data.items.flatMap(item => item.item_id ? [item.item_id] : []);
  if (products.size !== parsed.data.items.length || new Set(retained).size !== retained.length || (!editing && retained.length > 0)) {
    throw new DemoStorageError("invalid");
  }
  return { name: parsed.data.name, items: parsed.data.items.map(item => ({ ...item, quantity: normalizeListQuantity(item.quantity)! })) };
}

function resolveItems(state: BusinessDemoState, businessId: string, draft: ShoppingListDraft, current?: DemoShoppingList) {
  const catalog = scopedProducts(state, businessId);
  const previous = new Map(current?.items.map(item => [item.id, item]));
  return draft.items.map(({ item_id, product_id, quantity }) => {
    if (item_id) {
      const retained = previous.get(item_id);
      if (retained?.product_id !== product_id) throw new DemoStorageError("invalid");
      return { ...retained, quantity };
    }
    const product = catalog.get(product_id);
    if (!product) throw new DemoShoppingListError(409, "business:shopping_list_product_unavailable");
    return { id: crypto.randomUUID(), product_id, name: product.name, quantity, checked: false, check_version: 1 };
  });
}

function requireVersion(current: DemoShoppingList, expected: number): void {
  if (current.version !== expected) throw new DemoShoppingListError(409, "business:shopping_list_version_conflict");
}

export const demoShoppingListTransport: ShoppingListTransport = {
  async readLists(businessId, params, signal) {
    const parsed = pageSchema.safeParse(params);
    if (!parsed.success) throw new DemoStorageError("invalid", parsed.error);
    const { page, limit, search } = parsed.data;
    const state = await readBusinessDemo(signal);
    requireBusiness(state, businessId);
    const needle = searchKey(search ?? "");
    const results = (state.shoppingLists ?? [])
      .filter(list => list.business_id === businessId && searchKey(list.name).includes(needle))
      .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
    return { items: results.slice((page - 1) * limit, page * limit).map(summary),
      pagination: { page, limit, total: results.length, total_pages: Math.ceil(results.length / limit) } };
  },
  async readList(businessId, id, signal) {
    const state = await readBusinessDemo(signal);
    return detail(state, requireList(state, businessId, id));
  },
  async readListCatalog(businessId, page, search, signal) {
    const { data, meta } = await getDemoProducts({ page, limit: 40,
      q: { business_id_eq: businessId, is_active_eq: true, name_cont: search || undefined, s: "name asc" } }, signal);
    return { data, meta };
  },
  async createList(businessId, input) {
    const { request_key: create_key } = input;
    if (!uuid.safeParse(create_key).success) throw new DemoStorageError("invalid");
    const draft = normalizeDraft(input, false);
    return writeBusinessDemo(state => {
      requireBusiness(state, businessId);
      const lists = state.shoppingLists ??= [];
      const existing = lists.find(list => list.business_id === businessId && list.create_key === create_key);
      if (existing) {
        const { name, items } = existing.initial;
        if (name !== draft.name || items.length !== draft.items.length || items.some((item, index) =>
          item.product_id !== draft.items[index].product_id || item.quantity !== draft.items[index].quantity)) {
          throw new DemoShoppingListError(409, "business:shopping_list_request_conflict");
        }
        return initialReceipt(existing);
      }
      const items = resolveItems(state, businessId, draft);
      const list = { business_id: businessId, id: crypto.randomUUID(), name: draft.name, is_active: true, version: 1,
        items, create_key, initial: { name: draft.name, items } };
      lists.push(list);
      return initialReceipt(list);
    });
  },
  async readListReceipt(businessId, requestKey) {
    const state = await readBusinessDemo();
    requireBusiness(state, businessId);
    const list = state.shoppingLists?.find(entry => entry.business_id === businessId && entry.create_key === requestKey);
    return list ? initialReceipt(list) : null;
  },
  async updateList(businessId, id, input) {
    const draft = normalizeDraft(input, true);
    return writeBusinessDemo(state => {
      const list = requireList(state, businessId, id);
      requireVersion(list, input.version);
      list.items = resolveItems(state, businessId, draft, list);
      list.name = draft.name;
      list.version++;
      return detail(state, list);
    });
  },
  async updateListActivity(businessId, id, input) {
    return writeBusinessDemo(state => {
      const list = requireList(state, businessId, id);
      requireVersion(list, input.version);
      if (typeof input.is_active !== "boolean") throw new DemoStorageError("invalid");
      list.is_active = input.is_active;
      list.version++;
      return detail(state, list);
    });
  },
  async updateListCheck(businessId, id, itemId, input) {
    return writeBusinessDemo(state => {
      const list = requireList(state, businessId, id);
      const item = list.items.find(candidate => candidate.id === itemId) ?? missing();
      if (item.check_version !== input.check_version) throw new DemoShoppingListError(409, "business:shopping_list_check_conflict");
      if (typeof input.checked !== "boolean") throw new DemoStorageError("invalid");
      if (item.checked !== input.checked) {
        item.checked = input.checked;
        item.check_version++;
      }
      return { id: item.id, checked: item.checked, check_version: item.check_version };
    });
  },
};
