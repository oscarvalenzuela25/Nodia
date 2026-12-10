import type { z } from "zod";
import type { categoryFields, configurationFields, draftSections } from "./schemas";

export type EcommerceScope = {
  businessId: string;
  actorId: string;
  sessionVersion: number;
};

export type StoreScope = EcommerceScope & { storeId: string };

export type StoreConfiguration = z.infer<typeof configurationFields>;
export type DraftSections = z.infer<typeof draftSections>;
export type CategoryFields = z.infer<typeof categoryFields>;

export type CategoryFilter = {
  status: "active" | "inactive" | "all";
  search: string;
  cursor?: string;
};

export type EcommerceOperation =
  | "create_store"
  | "save_draft"
  | "create_category"
  | "update_category"
  | "change_category_status";

export type EcommerceCommand<Result> = {
  method: "POST" | "PUT" | "PATCH";
  path: string;
  storeId?: string;
  operation: EcommerceOperation;
  body: object;
  parse: (body: unknown, requestKey: string) => Result;
};
