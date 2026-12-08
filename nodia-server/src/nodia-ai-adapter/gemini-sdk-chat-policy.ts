export const GEMINI_SDK_CHAT_ROUTE = '/nodia-ai/agentic/sdk';

export const GEMINI_SDK_CHAT_CONTRACT = 'nodia-ai-gemini-sdk-chat/1' as const;

export const GEMINI_SDK_BUSINESS_PROFILE = 'business_reads' as const;

export const GEMINI_SDK_PRODUCT_UPDATE_PROFILE = 'product_update_proposal' as const;
export const GEMINI_SDK_PRODUCT_UPDATE_TOOL = 'nodia_products_prepare_update' as const;

export type GeminiSdkToolProfile =
  | 'product_catalog_reads'
  | typeof GEMINI_SDK_BUSINESS_PROFILE
  | typeof GEMINI_SDK_PRODUCT_UPDATE_PROFILE;

export function isGeminiSdkToolProfile(value: unknown): value is GeminiSdkToolProfile {
  return value === 'product_catalog_reads' ||
    value === GEMINI_SDK_BUSINESS_PROFILE ||
    value === GEMINI_SDK_PRODUCT_UPDATE_PROFILE;
}

export const GEMINI_SDK_PRODUCT_TOOLS = Object.freeze([
  'nodia_businesses_list',
  'nodia_products_list',
]);

export const GEMINI_SDK_PRODUCT_UPDATE_TOOLS: readonly string[] = Object.freeze([
  ...GEMINI_SDK_PRODUCT_TOOLS,
  'nodia_products_get',
  GEMINI_SDK_PRODUCT_UPDATE_TOOL,
]);
