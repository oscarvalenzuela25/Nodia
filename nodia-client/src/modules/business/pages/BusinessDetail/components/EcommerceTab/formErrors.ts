import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";

export function focusEcommerceError(formId: string) {
  requestAnimationFrame(() => document.getElementById(formId)?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
}

export function applyEcommerceErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  fields: Record<string, string> | undefined,
  formId: string,
  prefix = "",
) {
  let applied = false;
  for (const [path, message] of Object.entries(fields ?? {})) {
    if (!path.startsWith(prefix)) continue;
    const name = path.slice(prefix.length);
    const value = name.split(".").reduce<unknown>((parent, key) =>
      parent && typeof parent === "object" && Object.hasOwn(parent, key)
        ? (parent as Record<string, unknown>)[key]
        : undefined, form.getValues());
    if (typeof value !== "string") continue;
    form.setError(name as FieldPath<T>, { type: "server", message });
    applied = true;
  }
  if (applied) focusEcommerceError(formId);
}
