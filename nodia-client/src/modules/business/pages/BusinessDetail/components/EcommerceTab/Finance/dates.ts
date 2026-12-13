import { Temporal } from "temporal-polyfill";

export function civilWindow(from: string, through: string, timeZone: string) {
  const start = from ? Temporal.PlainDate.from(from) : undefined;
  const end = through ? Temporal.PlainDate.from(through) : undefined;
  if ((start && start.toString() !== from) || (end && end.toString() !== through) ||
      (start && end && Temporal.PlainDate.compare(start, end) > 0)) throw new RangeError("Invalid date range");
  return {
    from: start?.toZonedDateTime(timeZone).toInstant().toString(),
    to: end?.add({ days: 1 }).toZonedDateTime(timeZone).toInstant().toString(),
  };
}

export function browserZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function reportDays(timeZone: string) {
  const today = Temporal.Now.plainDateISO(timeZone);
  return { from: today.with({ day: 1 }).toString(), through: today.toString() };
}
