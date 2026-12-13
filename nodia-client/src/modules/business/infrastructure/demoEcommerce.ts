import { demoStorefrontLimits, isDemoStorefront } from "../../../../../shared/ecommerce/demo-channel";
import type { DemoStorefront } from "../../../../../shared/ecommerce/demo-channel";
import {
  readDemoBusinessEcommerce, readDemoBusinessEcommerceForScenario, writeDemoBusinessEcommerce,
} from "../../../demo/demoStorage";
import i18n from "../../../translate";
import { DemoBusinessError, parseBusinessDemo, requireDemoBusiness } from "./demoBusinessState";
import { demoEcommerceDraftSchema, parseDemoEcommerceState } from "./demoEcommerceSchema";
import type { BusinessDemoState } from "./demoBusinessState";
import type { DemoEcommerceDraft, DemoEcommerceState } from "./demoEcommerceSchema";
import { measurementUnit } from "./measurementUnits";
import type { ProductEntity } from "./types";

export { demoEcommerceDraftSchema, demoEcommerceProductDraftSchema } from "./demoEcommerceSchema";
export type { DemoEcommerceDraft } from "./demoEcommerceSchema";

type Locale = DemoEcommerceDraft["locale"];
type Command = { businessId: string; expectedRevision: string | null };
export type DemoEcommerceMutation = Command & (
  { action: "activate"; locale?: Locale } |
  { action: "deactivate" | "publish" | "withdraw" } |
  { action: "save"; draft: DemoEcommerceDraft }
);

export type DemoEcommerceView = {
  revision: string | null;
  active: { businessId: string; name: string } | null;
  store: { draft: DemoEcommerceDraft; publishedRevision: string | null } | null;
  products: { id: string; name: string }[];
};

const errors = "business:demo_ecommerce.errors.";
export class DemoEcommerceConflict extends DemoBusinessError {
  readonly activeName: string;

  constructor(activeName: string) {
    super(`${errors}active_conflict`);
    this.activeName = activeName;
  }
}

export function demoEcommerceErrorKey(error: unknown) {
  return error instanceof DemoBusinessError ? error.key : undefined;
}

function activeProducts(state: BusinessDemoState, businessId: string): ProductEntity[] {
  return state.products.filter(product => product.business_id === businessId && product.is_active);
}

function visiblePrice(product: ProductEntity): number | null {
  const selected = product.is_offer_enabled === true ? product.offer_price ?? null : product.sale_price;
  if (product.effective_price != null && product.effective_price !== String(selected)) return null;
  return selected;
}

function makePublication(state: BusinessDemoState, businessId: string, draft: DemoEcommerceDraft): DemoStorefront {
  const products = activeProducts(state, businessId).filter(product => !draft.products[product.id]?.hidden);
  if (products.length > demoStorefrontLimits.products) {
    throw new DemoBusinessError(`${errors}projection_limit`, "invalid");
  }

  const translate = i18n.getFixedT(draft.locale, "product");
  const publication: DemoStorefront = {
    revision: crypto.randomUUID(),
    name: draft.name,
    description: draft.description,
    locale: draft.locale,
    products: products.map(product => {
      const details = draft.products[product.id];
      return {
        id: product.id,
        title: product.name,
        description: details?.description ?? "",
        category: details?.category ?? null,
        unit: translate(`units_price.${measurementUnit(product.measurement_unit)}`),
        price: visiblePrice(product),
        options: details?.options ?? [],
        image: state.productImages?.[product.id]?.blob ?? null,
      };
    }),
  };
  if (!isDemoStorefront(publication)) throw new DemoBusinessError(`${errors}projection_limit`, "invalid");
  return publication;
}

function readDraft(state: BusinessDemoState, businessId: string, draft: DemoEcommerceDraft): DemoEcommerceDraft {
  const parsed = demoEcommerceDraftSchema.safeParse(draft);
  if (!parsed.success) throw new DemoBusinessError(`${errors}invalid_draft`, "invalid");
  const editableProducts = new Set(state.products.filter(product => product.business_id === businessId).map(product => product.id));
  if (Object.keys(parsed.data.products).some(id => !editableProducts.has(id))) {
    throw new DemoBusinessError(`${errors}invalid_draft`, "invalid");
  }
  return parsed.data;
}

function applyDemoEcommerceMutation(
  state: BusinessDemoState,
  previous: DemoEcommerceState | undefined,
  command: DemoEcommerceMutation,
): DemoEcommerceState | undefined {
  const { businessId, expectedRevision, action } = command;
  const business = requireDemoBusiness(state, businessId);
  const active = previous?.activeBusinessId ?? null;
  const current = previous?.stores[businessId];
  if (action === "activate" && active && active !== businessId) {
    throw new DemoEcommerceConflict(requireDemoBusiness(state, active).name);
  }
  if ((previous?.revision ?? null) !== expectedRevision) throw new DemoBusinessError(`${errors}stale`);

  let activeBusinessId = active;
  let store = current;
  switch (action) {
    case "activate":
      if (active === businessId) return;
      activeBusinessId = businessId;
      store ??= {
        draft: { name: business.name, description: "", locale: command.locale ?? "es", products: {} },
        published: null,
      };
      break;
    case "save":
      store = { draft: readDraft(state, businessId, command.draft), published: current?.published ?? null };
      break;
    case "deactivate":
      if (active !== businessId) throw new DemoBusinessError(`${errors}not_active`);
      activeBusinessId = null;
      break;
    case "publish":
      if (active !== businessId) throw new DemoBusinessError(`${errors}not_active`);
      if (!current) throw new DemoBusinessError(`${errors}no_draft`);
      store = { ...current, published: makePublication(state, businessId, current.draft) };
      break;
    case "withdraw":
      if (!current) throw new DemoBusinessError(`${errors}no_draft`);
      if (!current.published) return;
      store = { ...current, published: null };
      break;
  }

  if (!store) throw new DemoBusinessError(`${errors}no_draft`);
  return {
    revision: crypto.randomUUID(),
    activeBusinessId,
    stores: { ...previous?.stores, [businessId]: store },
  };
}

function projectDemoEcommerce(
  state: BusinessDemoState,
  ecommerce: DemoEcommerceState | undefined,
  businessId: string,
): DemoEcommerceView {
  requireDemoBusiness(state, businessId);
  const activeBusiness = ecommerce?.activeBusinessId;
  const active = activeBusiness ? requireDemoBusiness(state, activeBusiness) : null;
  const store = ecommerce?.stores[businessId];
  return {
    revision: ecommerce?.revision ?? null,
    active: active ? { businessId: active.id, name: active.name } : null,
    store: store ? { draft: store.draft, publishedRevision: store.published?.revision ?? null } : null,
    products: activeProducts(state, businessId).map(({ id, name }) => ({ id, name })),
  };
}

function parseRecords(records: Awaited<ReturnType<typeof readDemoBusinessEcommerce>>) {
  const state = parseBusinessDemo(records.business);
  return { state, ecommerce: parseDemoEcommerceState(records.ecommerce, state) };
}

export async function readDemoEcommerce(businessId: string, signal?: AbortSignal): Promise<DemoEcommerceView> {
  const { state, ecommerce } = parseRecords(await readDemoBusinessEcommerce(signal));
  return projectDemoEcommerce(state, ecommerce, businessId);
}

function selectedPublication(records: Awaited<ReturnType<typeof readDemoBusinessEcommerce>>) {
  const { ecommerce } = parseRecords(records);
  const active = ecommerce?.activeBusinessId;
  return active ? ecommerce.stores[active]?.published ?? null : null;
}

export async function readDemoEcommerceStorefront(signal?: AbortSignal): Promise<DemoStorefront | null> {
  return selectedPublication(await readDemoBusinessEcommerce(signal));
}

export async function readScenarioDemoStorefront(signal?: AbortSignal): Promise<DemoStorefront | null> {
  return selectedPublication(await readDemoBusinessEcommerceForScenario(signal));
}

export function mutateDemoEcommerce(command: DemoEcommerceMutation, signal?: AbortSignal): Promise<void> {
  return writeDemoBusinessEcommerce(records => {
    const { state, ecommerce } = parseRecords(records);
    return applyDemoEcommerceMutation(state, ecommerce, command);
  }, signal);
}
