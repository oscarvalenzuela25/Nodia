import type { ExtractedInvoiceData } from '../common/ai/ai.types.js';
import { truncateExtractedUnitPrice } from '../common/ai/invoice-unit-price.js';
import { invoiceAnalysisResponse } from './invoice-analysis-response.js';
import type { AnalyzeInvoiceResponse } from './types/invoice.types.js';

export function manualInvoiceAnalysisResponse(
  businessId: string,
  providerId: string | null,
  extraction: ExtractedInvoiceData,
): AnalyzeInvoiceResponse {
  const response = invoiceAnalysisResponse(businessId, providerId, extraction);
  response.data.items = extraction.items.map(item => ({
    ...item,
    ...(item.cost_price !== undefined && { cost_price: truncateExtractedUnitPrice(item.cost_price) }),
    ...(item.cost_price_tax !== undefined && { cost_price_tax: truncateExtractedUnitPrice(item.cost_price_tax) }),
    ...(item.unit_price !== undefined && { unit_price: truncateExtractedUnitPrice(item.unit_price) }),
  }));
  return response;
}
