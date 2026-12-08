export const GEMINI_SDK_CHAT_ROUTE = '/nodia-ai/agentic/sdk';

export const GEMINI_SDK_CHAT_CONTRACT = 'nodia-ai-gemini-sdk-chat/1' as const;

export const GEMINI_SDK_BUSINESS_PROFILE = 'business_reads' as const;

export type GeminiSdkToolProfile =
  | 'product_catalog_reads'
  | typeof GEMINI_SDK_BUSINESS_PROFILE;

export const GEMINI_SDK_PRODUCT_TOOLS = Object.freeze([
  'nodia_businesses_list',
  'nodia_products_list',
]);
