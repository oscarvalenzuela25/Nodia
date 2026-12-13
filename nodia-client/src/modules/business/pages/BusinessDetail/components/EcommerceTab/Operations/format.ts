export function money(minor: string, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" }).format(BigInt(minor));
}

export function dateTime(instant: string, locale: string, timeZone?: string | null) {
  const options = { dateStyle: "medium", timeStyle: "short" } as const;
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: timeZone ?? undefined }).format(new Date(instant));
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(new Date(instant));
  }
}

export function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
