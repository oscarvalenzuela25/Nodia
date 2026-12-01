import { cashToday } from "./cashValues";
import { projectDemoCashMonthlySummary } from "./demoBusinessAccountingReads";
import { readBusinessDemo, requireDemoBusiness, type BusinessDemoState } from "./demoBusinessState";

export function projectDemoBusinessOverview(state: BusinessDemoState, businessId: string, today: string) {
  requireDemoBusiness(state, businessId);
  const month = today.slice(0, 7);
  const products = state.products.filter(product => product.business_id === businessId);
  const invoices = (state.accounting?.invoices ?? []).filter(invoice => invoice.business_id === businessId);
  const { summary: cash } = projectDemoCashMonthlySummary(state, businessId, today);
  const monthlyBilled = invoices.reduce((total, invoice) =>
    (invoice.issueDate || invoice.created_at).startsWith(month) ? total + BigInt(invoice.total_amount) : total, 0n);
  const recentInvoices = invoices.filter(invoice => invoice.is_active)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .slice(0, 10)
    .map(invoice => ({ id: invoice.id, code: invoice.code, date: invoice.issueDate || invoice.created_at.slice(0, 10),
      amount: String(invoice.total_amount) }));
  return {
    productsCount: products.length,
    providersCount: state.suppliers.filter(supplier => supplier.business_id === businessId).length,
    listsCount: (state.shoppingLists ?? []).filter(list => list.business_id === businessId).length,
    monthlyBilled: String(monthlyBilled), monthlyIncome: cash.income.total_amount, monthlyExpense: cash.expense.total_amount,
    month, recentInvoices,
  };
}

export async function readDemoBusinessOverview(businessId: string, signal?: AbortSignal) {
  return projectDemoBusinessOverview(await readBusinessDemo(signal), businessId, cashToday());
}
