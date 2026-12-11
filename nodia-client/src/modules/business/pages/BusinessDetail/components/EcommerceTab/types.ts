import type { z } from "zod";
import type { categoryFields, configurationFields, draftSections } from "./schemas";

export const storeViews = ["overview", "content", "categories", "settings", "domains", "permissions", "publications", "transfers"] as const;
export type StoreView = (typeof storeViews)[number];

export type EcommerceScope = {
  businessId: string;
  actorId: string;
  sessionVersion: number;
  delegated?: true;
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
  | "publish_store_content"
  | "create_category"
  | "update_category"
  | "change_category_status"
  | "update_store"
  | "transition_store"
  | "update_staff"
  | "register_domain"
  | "verify_domain"
  | "set_canonical_domain"
  | "revoke_domain"
  | "renew_domain_challenge"
  | "create_listing"
  | "update_listing"
  | "archive_listing"
  | "reserve_listing_media"
  | "save_listing_media"
  | "publish_listing"
  | "withdraw_listing"
  | "prepare_catalog_import"
  | "confirm_catalog_import";

export type EcommerceCommand<Result> = {
  method: "POST" | "PUT" | "PATCH";
  path: string;
  storeId?: string;
  operation: EcommerceOperation;
  recoverByReplay?: true;
  body: object;
  parse: (body: unknown, requestKey: string) => Result;
};
