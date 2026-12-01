import { z } from "zod";
import { isCivilDate } from "../../../utils/civilDates";
import { contactValuesSchema } from "../pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts/types";

const id = z.uuidv4();
const timestamp = z.iso.datetime({ offset: true });

export const demoSupplierValuesSchema = z.object({
  name: z.string().trim().min(2).max(255).toLowerCase(),
  tax: z.int().min(0).max(100),
  is_active: z.boolean(),
});

export const demoSupplierSchema = demoSupplierValuesSchema.extend({
  id,
  business_id: id,
  revision: z.int().positive(),
  use_ocr: z.literal(false),
  created_at: timestamp,
  updated_at: timestamp,
});

export const demoContactValuesSchema = contactValuesSchema.extend({ visit_date: z.string().refine(isCivilDate).nullable() });

export const demoSupplierContactSchema = demoContactValuesSchema.extend({
  id,
  provider_id: id,
  version: z.int().min(1).max(2_147_483_647),
  creation_fingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
  created_at: timestamp,
  updated_at: timestamp,
});

export type DemoSupplier = z.infer<typeof demoSupplierSchema>;
export type DemoSupplierContact = z.infer<typeof demoSupplierContactSchema>;
export type DemoContactValues = z.infer<typeof demoContactValuesSchema>;
