import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";
import { CONTACT_DAYS, type ContactListParams, type ContactSchedule } from "../pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts/types";
import { DemoBusinessError, readBusinessDemo, writeBusinessDemo, type BusinessDemoState } from "./demoBusinessState";
import { demoContactValuesSchema, type DemoContactValues } from "./demoSupplierSchemas";
import { requireDemoSupplier } from "./demoSuppliers";

function normalizeValues(values: DemoContactValues): DemoContactValues {
  const parsed = demoContactValuesSchema.safeParse(values);
  if (!parsed.success) throw new DemoBusinessError("business:demo_supplier_contact_invalid", "invalid");
  const data = parsed.data;
  const numbers = data.phone.map(phone => phone.number);
  if (new Set(numbers).size !== numbers.length || numbers.some(number => {
    const parsedPhone = parsePhoneNumberFromString(number, { extract: false });
    return !parsedPhone?.isValid() || Boolean(parsedPhone.ext) || parsedPhone.number !== number;
  })) throw new DemoBusinessError("business:demo_supplier_contact_invalid", "invalid");

  const schedule: ContactSchedule = {};
  for (const day of CONTACT_DAYS) {
    const range = data.schedule[day]?.[0];
    if (range) {
      const { description, ...hours } = range;
      const note = description?.trim();
      schedule[day] = [{ ...hours, ...(note ? { description: note } : {}) }];
    }
  }
  return { ...data, description: data.description?.trim() || null, schedule };
}

function requireCurrentContact(state: BusinessDemoState, businessId: string, supplierId: string, id: string, version: number) {
  requireDemoSupplier(state, businessId, supplierId);
  const contact = state.supplierContacts.find(row => row.id === id && row.provider_id === supplierId);
  if (!contact) throw new DemoBusinessError("business:demo_supplier_contact_missing");
  if (contact.version !== version || version >= 2_147_483_647) {
    throw new DemoBusinessError("business:demo_supplier_contact_conflict");
  }
  return contact;
}

export async function listDemoSupplierContacts(
  businessId: string, supplierId: string, { page, limit, search }: ContactListParams, signal?: AbortSignal,
) {
  const state = await readBusinessDemo(signal);
  requireDemoSupplier(state, businessId, supplierId);
  const term = search.trim().toLowerCase();
  const rows = state.supplierContacts.filter(row => row.provider_id === supplierId && row.name.toLowerCase().includes(term)).reverse();
  const start = (page - 1) * limit;
  return {
    data: rows.slice(start, start + limit),
    meta: { page, limit, total_items: rows.length, total_pages: Math.ceil(rows.length / limit) },
  };
}

export async function createDemoSupplierContact(businessId: string, supplierId: string, values: DemoContactValues, requestKey: string) {
  if (!z.uuidv4().safeParse(requestKey).success) throw new DemoBusinessError("business:demo_supplier_contact_invalid", "invalid");
  const data = normalizeValues(values);
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const fingerprint = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
  return writeBusinessDemo(state => {
    requireDemoSupplier(state, businessId, supplierId);
    const prior = state.supplierContacts.find(row => row.id === requestKey);
    if (prior) {
      if (prior.provider_id !== supplierId || prior.creation_fingerprint !== fingerprint) {
        throw new DemoBusinessError("business:demo_supplier_contact_conflict");
      }
      return prior;
    }
    const now = new Date().toISOString();
    const contact = {
      ...data, id: requestKey, provider_id: supplierId, creation_fingerprint: fingerprint,
      version: 1, created_at: now, updated_at: now,
    };
    state.supplierContacts.push(contact);
    return contact;
  });
}

export async function updateDemoSupplierContact(businessId: string, supplierId: string, id: string, version: number, values: DemoContactValues) {
  const data = normalizeValues(values);
  return writeBusinessDemo(state => {
    const contact = requireCurrentContact(state, businessId, supplierId, id, version);
    if (CONTACT_DAYS.some(day => contact.schedule[day]?.[0]?.from === null && !Object.hasOwn(values.schedule, day))) {
      throw new DemoBusinessError("business:demo_supplier_contact_conflict");
    }
    Object.assign(contact, data, { version: version + 1, updated_at: new Date().toISOString() });
    return contact;
  });
}

export function toggleDemoSupplierContact(businessId: string, supplierId: string, id: string, version: number, active: boolean) {
  return writeBusinessDemo(state => {
    const contact = requireCurrentContact(state, businessId, supplierId, id, version);
    Object.assign(contact, { is_active: active, version: version + 1, updated_at: new Date().toISOString() });
    return contact;
  });
}
