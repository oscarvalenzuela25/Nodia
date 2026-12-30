import type { MeasurementUnit } from "./measurementUnits";
export interface TranslateItem {
  key: string;
  es: string;
  en: string;
}

export interface BusinessOwner {
  id: string;
  name: string;
  email?: string;
  image_url?: string | null;
}

export interface BusinessCollaborator {
  id: string;
  user_id: string;
  position: string | null;
  action_ids: string[];
  is_active: boolean;
  user?: BusinessOwner;
}

export interface BusinessProviderSummary {
  id: string;
  name: string;
  products_count?: number;
}

export interface BusinessEntity {
  id: string;
  name: string;
  owner_id: string;
  has_description: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  owner?: BusinessOwner;
  collaborators?: BusinessCollaborator[];
  user_role?: "owner" | "collaborator";
  ecommerce_access?: "demo";
  user_position?: string | null;
  user_action_ids?: string[];
  collaborators_count?: number;
  has_collaborators?: boolean;
  products_count?: number;
  top_providers?: BusinessProviderSummary[];
  has_more_providers?: boolean;
  total_providers_count?: number;
  translates?: TranslateItem[];
}

export interface GetBusinessesResponse {
  data: BusinessEntity[];
  meta: {
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
  };
}

export interface BusinessFormData {
  id?: string;
  name: string;
  description_es?: string;
  description_en?: string;
  is_active?: boolean;
  translates?: TranslateItem[];
}

export interface CollaboratorAssignmentItem {
  user_id: string;
  position?: string;
  action_ids: string[];
}

export interface AssignCollaboratorsPayload {
  users: CollaboratorAssignmentItem[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface GetBusinessesParams {
  page?: number;
  limit?: number;
  all?: boolean;
  all_businesses?: boolean;
  includes?: boolean;
  q?: Record<string, string | number | boolean>;
}

// ----------------------------------------------------
// Product Types
// ----------------------------------------------------
export type ProductPriceUpdateField = "sale_price" | "cost_price" | "cost_price_tax";
export type ProductPriceValues = Record<ProductPriceUpdateField, number>;
export type OcrPriceDivision = { divisor: number; fields: ProductPriceUpdateField[] };
export type ProductPriceUpdateRule = {
  target_product_id: string;
  fields: ProductPriceUpdateField[];
};

export interface ProductEntity {
  id: string;
  business_id: string;
  provider_id?: string | null;
  code: string | null;
  measurement_unit?: MeasurementUnit;
  barcode?: string | null;
  offer_price?: number | null;
  is_offer_enabled?: boolean;
  has_stock?: boolean | null;
  track_stock?: boolean;
  allow_zero_stock_sales?: boolean;
  version?: number;
  effective_price?: string | null;
  price_source?: "regular" | "offer" | null;
  image?: { id: string; url: string; mime_type: string; width: number; height: number; byte_size: number } | null;
  previous_price_snapshot?: ProductLogEntity | null;
  name: string;
  alias?: string | null;
  price_update_rule?: ProductPriceUpdateRule | null;
  ocr_price_division?: OcrPriceDivision | null;
  ocr_stock_multiplier?: number | null;
  price_update_divisor?: number;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  stock: number;
  is_active: boolean;
  is_publish?: boolean;
  publication_version?: number;
  created_at?: string;
  updated_at?: string;
  provider?: ProviderEntity | null;
}

export interface ProductWithLocalPhoto extends ProductEntity {
  localPhoto?: Blob;
}

export interface CreateProductPayload {
  business_id: string;
  provider_id?: string | null;
  code?: string | null;
  measurement_unit?: MeasurementUnit;
  barcode?: string | null;
  offer_price?: number | null;
  is_offer_enabled?: boolean;
  has_stock?: boolean;
  track_stock?: boolean;
  allow_zero_stock_sales?: boolean;
  stock?: number;
  name: string;
  alias?: string | null;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  is_active?: boolean;
}

export interface UpdateProductPayload {
  expected_version?: number;
  ocr_price_division?: OcrPriceDivision | null;
  ocr_stock_multiplier?: number | null;
  price_update_rule?: ProductPriceUpdateRule | null;
  price_update_divisor?: number;
  price_update_target_expected_version?: number;
  barcode?: string | null;
  offer_price?: number | null;
  is_offer_enabled?: boolean;
  has_stock?: boolean;
  track_stock?: boolean;
  allow_zero_stock_sales?: boolean;
  stock?: number;
  provider_id?: string | null;
  code?: string | null;
  measurement_unit?: MeasurementUnit;
  name?: string;
  alias?: string | null;
  cost_price?: number;
  cost_price_tax?: number;
  sale_price?: number;
  is_active?: boolean;
  is_publish?: boolean;
  expected_publication_version?: number;
}

export interface BulkUpdateProductItemPayload extends Omit<UpdateProductPayload, "ocr_price_division" | "ocr_stock_multiplier" | "is_publish" | "expected_publication_version"> {
  id: string;
}

export interface GetProductsResponse<Product extends ProductEntity = ProductEntity> {
  data: Product[];
  meta: PaginationMeta;
}

export interface ProductAvailabilitySummary {
  total: number;
  activity: string;
  tracked?: number;
  in_stock?: number;
  out_of_stock?: number;
  untracked?: number;
}

export interface ExportProductsParams {
  business_id?: string;
  lang?: string;
  q?: GetProductsParams["q"];
}

export interface GetProductsParams {
  page?: number;
  limit?: number;
  all?: boolean;
  includes?: boolean;
  q?: {
    search?: string;
    catalog_search?: string;
    code_presence?: "present" | "missing";
    barcode_presence?: "present" | "missing";
    id_in?: string | string[];
    business_id_eq?: string;
    provider_id_eq?: string;
    provider_id_in?: string[];
    code_cont?: string;
    code_eq?: string;
    code_in?: string[];
    barcode_cont?: string;
    barcode_eq?: string;
    name_cont?: string;
    name_in?: string[];
    is_active_eq?: boolean;
    sellable_stock_eq?: boolean;
    tracked_stock_lteq?: number;
    stock_status_in?: string[];
    price_change_in?: string[];
    s?: string;
    [key: string]: unknown;
  };
}

// ----------------------------------------------------
// Provider Types
// ----------------------------------------------------
export interface ProviderFieldConfig {
  value: string;
  instructions?: string;
}

export type ProviderFieldsMapping = Record<
  string,
  ProviderFieldConfig | string | unknown
>;

export interface ProviderEntity {
  id: string;
  business_id: string;
  name: string;
  tax: number;
  visit_alarm_time?: string | null;
  use_ocr: boolean;
  fields?: ProviderFieldsMapping;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface CreateProviderPayload {
  business_id: string;
  name: string;
  tax?: number;
  visit_alarm_time?: string | null;
  use_ocr?: boolean;
  fields?: Record<string, unknown>;
  is_active?: boolean;
}

export interface UpdateProviderPayload {
  name?: string;
  tax?: number;
  visit_alarm_time?: string | null;
  use_ocr?: boolean;
  fields?: Record<string, unknown>;
  is_active?: boolean;
}

export interface BulkUpdateProviderItemPayload extends UpdateProviderPayload {
  id: string;
}

export interface ImportProviderPayload extends CreateProviderPayload {
  id?: string;
  contacts?: import('../pages/BusinessDetail/components/ProvidersTab/components/ProviderBulkImport/helpers').ImportedContact[];
}
export interface ExportProvidersParams {
  business_id?: string;
  lang?: string;
  ids?: string[];
}

export interface GetProvidersResponse {
  data: ProviderEntity[];
  meta: PaginationMeta;
}

export interface GetProvidersParams {
  page?: number;
  limit?: number;
  all?: boolean;
  includes?: boolean;
  q?: {
    search?: string;
    name_cont?: string;
    business_id_eq?: string;
    is_active_eq?: boolean;
    use_ocr_eq?: boolean;
    s?: string;
    [key: string]: unknown;
  };
}

// ----------------------------------------------------
// Invoice Types
// ----------------------------------------------------
export interface InvoiceEntity {
  id: string;
  business_id: string;
  provider_id?: string | null;
  code: string | null;
  total_amount: number;
  path_storage: string;
  version?: number;
  cash_expense?: {
    movement_id: string;
    category: { id: string; name: string; is_active: boolean };
  } | null;
  data?: {
    issue_date?: string;
    notes?: string;
    [key: string]: unknown;
  };
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  provider?: ProviderEntity | null;
}

export interface CreateInvoicePayload {
  business_id: string;
  provider_id?: string | null;
  code?: string | null;
  total_amount?: number;
  path_storage: string;
  data?: Record<string, unknown>;
  is_active?: boolean;
}

export interface UpdateInvoicePayload {
  provider_id?: string | null;
  code?: string | null;
  total_amount?: number;
  path_storage?: string;
  data?: Record<string, unknown>;
  is_active?: boolean;
}

export interface GetInvoicesResponse {
  data: InvoiceEntity[];
  meta: PaginationMeta;
}

export interface GetInvoicesParams {
  page?: number;
  limit?: number;
  all?: boolean;
  includes?: boolean;
  q?: {
    business_id_eq?: string;
    provider_id_eq?: string;
    provider_id_in?: string[];
    code_cont?: string;
    code_eq?: string;
    code_in?: string[];
    issue_date_gteq?: string;
    issue_date_lteq?: string;
    is_active_eq?: boolean;
    s?: string;
    [key: string]: unknown;
  };
}

// ----------------------------------------------------
// Invoice Analysis Types
// ----------------------------------------------------
export interface ExtractedInvoiceItem {
  code?: string | null;
  name: string;
  quantity?: number | null;
  cost_price?: number | null;
  cost_price_tax?: number | null;
  unit_price?: number | null;
  total_price?: number | null;
  [key: string]: unknown;
}

export interface AnalyzeInvoiceResponse {
  business_id: string;
  provider_id: string | null;
  code: string;
  total_amount: number | null;
  data: {
    issue_date?: string;
    items: ExtractedInvoiceItem[];
    [key: string]: unknown;
  };
}

export interface AnalyzeInvoiceParams {
  analysisId?: string;
  signal?: AbortSignal;
  isCurrent?: () => boolean;
  onUploadProgress?: (event: import('axios').AxiosProgressEvent) => void;
  file: File;
  business_id: string;
  provider_id?: string;
  ai_provider?: string;
  ai_provider_id?: string;
  model?: string;
  model_type?: 'default' | 'ocr';
  extended_thinking?: boolean;
  engine?: 'agentic';
  mode?: 'api_key' | 'agentic';
  thinking_level?: string;
}

export type InvoiceAiConnectionMode = "agentic" | "api_key";

export interface InvoiceAiModel {
  id: string;
  name?: string;
  displayName?: string;
  inputModalities?: string[] | null;
  supportedReasoningEfforts?: string[];
}

export interface InvoiceSelectableModelsParams {
  provider_id: string;
  mode: InvoiceAiConnectionMode;
}

export type InvoiceSelectableModelsResponse = Array<{
  providerId: string;
  mode: InvoiceAiConnectionMode;
  models_source: "provider" | "unavailable" | "configuration";
  models: InvoiceAiModel[];
}>;

export interface VerifyIaProviderItem {
  id: string;
  key: string;
  name: string;
  mode: string;
  use_api_key?: boolean;
  use_agentic?: boolean;
  default_mode?: string | null;
  active_mode?: 'api_key' | 'agentic' | null;
  is_default?: boolean;
  is_active: boolean;
  can_use_model: boolean;
  availability_reason?: import("./invoiceAiFailure").InvoiceAiAvailabilityReason | null;
  error?: string | null;
  fields?: {
    selected_model?: string | null;
    ocr_model?: string | null;
    ocr_focus_model?: string | null;
    enable_extended_thinking?: boolean;
    available_models?: unknown[];
    [key: string]: unknown;
  };
  default_model?: string | null;
  ocr_model?: string | null;
  supports_thinking?: boolean;
  extended_thinking_enabled?: boolean;
}

export type VerifyIaProvidersResponse = VerifyIaProviderItem[] | {
  gemini?: boolean;
  mistral?: boolean;
  [key: string]: boolean | undefined;
};

export interface CreateInvoiceWithFileParams {
  file?: File;
  business_id: string;
  provider_id?: string | null;
  code?: string | null;
  total_amount?: number;
  path_storage?: string;
  data?: Record<string, unknown>;
  is_active?: boolean;
}

// ----------------------------------------------------
// Product Log Types
// ----------------------------------------------------
export interface ProductLogEntity {
  id: string;
  product_id: string;
  code: string | null;
  measurement_unit?: MeasurementUnit;
  barcode?: string | null;
  offer_price?: number | null;
  is_offer_enabled?: boolean | null;
  has_stock?: boolean | null;
  track_stock?: boolean | null;
  allow_zero_stock_sales?: boolean | null;
  price_update_rule?: ProductPriceUpdateRule | null;
  price_update_divisor?: number | null;
  ocr_price_division?: OcrPriceDivision | null;
  ocr_stock_multiplier?: number | null;
  is_publish?: boolean | null;
  product_version?: number | null;
  event_type?: string;
  source?: string;
  changed_fields?: string[];
  image_id?: string | null;
  name: string;
  alias?: string | null;
  cost_price: number;
  cost_price_tax: number;
  sale_price: number;
  stock: number;
  created_at: string;
  updated_at: string;
}

export interface GetProductLogsResponse {
  data: ProductLogEntity[];
  meta: PaginationMeta;
}

export interface GetProductLogsParams {
  page?: number;
  limit?: number;
  all?: boolean;
  includes?: boolean;
  q?: {
    product_id_eq?: string;
    product_id_in?: string[];
    code_cont?: string;
    code_eq?: string;
    code_in?: string[];
    name_cont?: string;
    s?: string;
    [key: string]: unknown;
  };
}

export interface QueryProductLogsPayload {
  product_ids?: string[];
  codes?: string[];
  q?: {
    product_id_eq?: string;
    product_id_in?: string[];
    code_cont?: string;
    code_eq?: string;
    code_in?: string[];
    name_cont?: string;
    s?: string;
    [key: string]: unknown;
  };
  all?: boolean;
  page?: number;
  limit?: number;
  includes?: boolean;
  s?: string;
}
