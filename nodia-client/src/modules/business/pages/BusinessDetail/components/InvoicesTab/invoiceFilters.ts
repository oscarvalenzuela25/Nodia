export type InvoiceFilters = {
  codes: string[];
  providers: string[];
  from: string;
  to: string;
  active: "active" | "inactive" | null;
};

export const initialInvoiceFilters: InvoiceFilters = {
  codes: [], providers: [], from: "", to: "", active: "active",
};
