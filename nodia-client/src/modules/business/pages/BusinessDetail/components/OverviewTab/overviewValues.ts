import { isAxiosError } from "axios";

export const overviewLocale = (language: string) => language.startsWith("en") ? "en-US" : "es-CL";

export function isOverviewScopeError(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 401 || status === 403 || status === 404;
}

export function formatOverviewMonth(month: string, locale: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  const label = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
}

export function formatOverviewInvoiceDate(value: string | undefined, locale: string): string {
  if (!value) return "—";
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return locale === "en-US" ? `${iso[2]}/${iso[3]}/${iso[1]}` : `${iso[3]}/${iso[2]}/${iso[1]}`;
  const date = new Date(value);
  return Number.isFinite(date.valueOf())
    ? date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" })
    : "—";
}
