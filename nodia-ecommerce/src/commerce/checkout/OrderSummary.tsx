import type { Cart } from "../api";
import type { Choice, Quote } from "./contracts";
import { checkoutText } from "./copy";

type Locale = keyof typeof checkoutText;
const language = { es: "es-CL", en: "en-US" };

export function amount(minor: string, locale: Locale) {
  return BigInt(minor).toLocaleString(language[locale], { currency: "CLP", style: "currency", maximumFractionDigits: 0 });
}

export function DeliveryWindow({ choice, locale }: { choice: Choice; locale: Locale }) {
  const { startDate, endDate, startTime, endTime, timeZone } = choice.promise;
  // These are civil dates for the store. Converting them to the shopper's zone could change the day.
  const format = new Intl.DateTimeFormat(language[locale], { timeZone: "UTC", month: "short", day: "numeric" });
  const days = format.formatRange(new Date(startDate), new Date(endDate));
  return <>
    <small>{days} · {startTime} – {endTime} ({timeZone})</small>
    {choice.kind === "pickup" && <small>{choice.instructions}</small>}
  </>;
}

export function OrderSummary({ cart, quote, locale }: { cart: Cart; quote?: Quote; locale: Locale }) {
  const t = checkoutText[locale];
  const lines = quote?.lines ?? cart.lines.map(line => ({
    ...line, totalMinor: line.unitEffectiveMinor === null ? null : String(BigInt(line.unitEffectiveMinor) * BigInt(line.quantity)),
  }));
  const { subtotalMinor, discountMinor } = quote?.totals ?? cart;
  return <>
    <div className="row"><h2 id="order-summary" tabIndex={-1}>{t.summary}</h2><a href="/carrito">{t.edit}</a></div>
    <ul>
      {lines.map(line => <li key={line.variantId} className="row">
        <span>{line.quantity} × {line.title ?? t.unavailable}</span>
        <strong>{line.totalMinor === null ? t.unavailable : amount(line.totalMinor, locale)}</strong>
      </li>)}
    </ul>
    {subtotalMinor !== null && <div className="row"><span>{t.subtotal}</span>{amount(subtotalMinor, locale)}</div>}
    {discountMinor !== null && discountMinor !== "0" &&
      <div className="row"><span>{t.savings}</span>−{amount(discountMinor, locale)}</div>}
    {quote ? <>
      <div>
        <div className="row"><span>{t[quote.delivery.kind]}</span>{amount(quote.totals.shippingMinor, locale)}</div>
        <DeliveryWindow choice={quote.delivery} locale={locale} />
      </div>
      <div className="row total"><span>{t.total} ({quote.totals.currency})</span>{amount(quote.totals.totalMinor, locale)}</div>
      <small className="row"><span>{t.tax}</span>{amount(quote.totals.taxMinor, locale)}</small>
      <small>{t.valid} <time dateTime={quote.expiresAt}>
        {new Date(quote.expiresAt).toLocaleTimeString(language[locale])}
      </time></small>
    </> : <small>{t.estimate}</small>}
  </>;
}
