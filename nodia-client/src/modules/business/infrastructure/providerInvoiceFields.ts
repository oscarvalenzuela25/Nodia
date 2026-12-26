export const providerInvoiceFields = [
  "code",
  "cost_price",
  "cost_price_tax",
  "packages",
  "units_per_package",
] as const;

export function readProviderInvoiceField(field: unknown) {
  if (typeof field === "string") return { value: field, instructions: "" };
  if (!field || typeof field !== "object") return { value: "", instructions: "" };
  return {
    value: "value" in field && typeof field.value === "string" ? field.value : "",
    instructions: "instructions" in field && typeof field.instructions === "string" ? field.instructions : "",
  };
}
