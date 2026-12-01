import { z } from "zod";
import { DemoBusinessError, demoBusinessName, readBusinessDemo, requireDemoBusiness, writeBusinessDemo, type DemoBusiness } from "./demoBusinessState";
import type { BusinessFormData } from "./types";

const formSchema = z.object({
  name: demoBusinessName,
  is_active: z.boolean().optional(),
  translates: z.array(z.object({ key: z.string(), es: z.string(), en: z.string() })).optional(),
});

export type DemoBusinessSummary = DemoBusiness & { productsCount: number };

export async function readDemoBusinessDirectory(signal?: AbortSignal): Promise<DemoBusinessSummary[]> {
  const state = await readBusinessDemo(signal);
  const counts = new Map<string, number>();
  for (const product of state.products) counts.set(product.business_id, (counts.get(product.business_id) ?? 0) + 1);
  return state.businesses.map(business => ({ ...business, productsCount: counts.get(business.id) ?? 0 }));
}

export async function readDemoBusinessSummary(id: string, signal?: AbortSignal): Promise<DemoBusinessSummary> {
  const state = await readBusinessDemo(signal);
  return { ...requireDemoBusiness(state, id), productsCount: state.products.filter(product => product.business_id === id).length };
}

export type DemoBusinessWrite = { values: BusinessFormData; previous?: DemoBusiness };

export async function saveDemoBusiness({ values, previous }: DemoBusinessWrite): Promise<DemoBusiness> {
  const parsed = formSchema.safeParse(values);
  if (!parsed.success) throw new DemoBusinessError("business:demo_business_invalid", "invalid");
  const { name, is_active, translates } = parsed.data;
  return writeBusinessDemo(state => {
    const now = new Date().toISOString();
    if (previous) {
      const current = requireDemoBusiness(state, previous.id);
      if (current.revision !== previous.revision) throw new DemoBusinessError("business:demo_business_conflict");
      Object.assign(current, {
        name, is_active: is_active ?? current.is_active, translates: translates ?? current.translates,
        revision: current.revision + 1, updated_at: now,
      });
      return current;
    }
    const entry = {
      id: crypto.randomUUID(), revision: 1, name, is_active: is_active ?? true,
      translates: translates ?? [], created_at: now, updated_at: now,
    };
    state.businesses.push(entry);
    return entry;
  });
}
