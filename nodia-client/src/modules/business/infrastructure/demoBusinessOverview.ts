import { cashToday } from "./cashValues";
import { projectDemoCashMonthlySummary } from "./demoBusinessAccountingReads";
import { readBusinessDemo, requireDemoBusiness, type BusinessDemoState } from "./demoBusinessState";

export function projectDemoBusinessOverview(state: BusinessDemoState, businessId: string, today: string) {
  requireDemoBusiness(state, businessId);
  const month = today.slice(0, 7);
  const products = state.products.filter(product => product.business_id === businessId);
  const providers = state.suppliers.filter(supplier => supplier.business_id === businessId);
  const providersById = new Map(providers.map(provider => [provider.id, provider.name]));
  const invoices = (state.accounting?.invoices ?? []).filter(invoice => invoice.business_id === businessId);
  const { summary: cash } = projectDemoCashMonthlySummary(state, businessId, today);
  const billed = new Map<string, bigint>([[month, 0n]]);
  for (const invoice of invoices) {
    const period = (invoice.issueDate || invoice.created_at).slice(0, 7);
    billed.set(period, (billed.get(period) ?? 0n) + BigInt(invoice.total_amount));
  }
  const billedByMonth = [...billed].sort(([left], [right]) => right.localeCompare(left))
    .map(([period, amount]) => ({ period, amount: String(amount) }));
  const recentInvoices = invoices.filter(invoice => invoice.is_active)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .slice(0, 10)
    .map(invoice => ({ id: invoice.id, code: invoice.code, date: invoice.issueDate || invoice.created_at.slice(0, 10),
      providerName: invoice.provider_id ? providersById.get(invoice.provider_id) : undefined,
      attachmentName: invoice.attachment?.name,
      amount: String(invoice.total_amount) }));
  return {
    productsCount: products.length,
    providersCount: providers.length,
    activeProviders: providers.filter(provider => provider.is_active).map(({ id, name }) => ({ id, name })),
    listsCount: (state.shoppingLists ?? []).filter(list => list.business_id === businessId).length,
    billedByMonth,
    monthlyBilled: String(billed.get(month) ?? 0n), monthlyIncome: cash.income.total_amount, monthlyExpense: cash.expense.total_amount,
    month, recentInvoices,
  };
}

export async function readDemoBusinessOverview(businessId: string, signal?: AbortSignal) {
  return projectDemoBusinessOverview(await readBusinessDemo(signal), businessId, cashToday());
}
