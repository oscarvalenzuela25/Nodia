import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { attemptSchema, CommerceError, commerceRequest, launchPath, orderSchema, readCart, type Attempt } from "../../commerce/api";
import { copy, money, type Language } from "../../commerce/copy";
import { Flow } from "./styles";

interface Props {
  locale: Language;
  contact?: { email: string; phone: string } | null;
}

function Support({ locale, contact }: Props) {
  const t = copy[locale];
  return <div className="notice">
    <p>{t.help}</p>
    {contact?.email ? <a href={"mailto:" + contact.email}>{contact.email}</a> :
      contact?.phone ? <a href={"tel:" + contact.phone}>{contact.phone}</a> :
      contact && <a href="/paginas/contacto">{t.contact}</a>}
  </div>;
}

export function Access({ locale, contact }: Props) {
  const t = copy[locale];
  const token = useRef("");
  const [state, setState] = useState<"loading" | "invalid" | "ready" | "busy" | "error">("loading");
  useEffect(() => {
    token.current ||= /^#token=([a-f0-9]{64})$/.exec(location.hash)?.[1] ?? "";
    history.replaceState(history.state, "", location.pathname);
    const timer = window.setTimeout(() => setState(token.current ? "ready" : "invalid"), 0);
    return () => window.clearTimeout(timer);
  }, []);
  async function redeem() {
    if (!token.current || state === "busy") return;
    setState("busy");
    try {
      const { data } = await commerceRequest<unknown>("/order-access/redeem", { method: "POST", body: { token: token.current } });
      const { orderId } = z.object({ orderId: z.uuidv4() }).parse(data);
      token.current = "";
      location.replace("/pedido/" + orderId);
    } catch (error) {
      if (error instanceof CommerceError && error.status < 500 && error.status !== 429) {
        token.current = "";
        setState("invalid");
      } else setState("error");
    }
  }
  return <Flow>
    <h1>{t.access}</h1>
    {state === "error" && <p role="alert">{t.error}</p>}
    {state === "invalid" ? <p role="alert">{t.invalid}</p> :
      <button disabled={state === "loading" || state === "busy"} onClick={() => void redeem()}>{t.redeem}</button>}
    <Support locale={locale} contact={contact} />
  </Flow>;
}

type Order = z.infer<typeof orderSchema>;
type Snapshot = { order: Order } | { attempt: Attempt; csrf: string };
async function observe(id: string, order: boolean): Promise<Snapshot> {
  if (order) {
    const result = await commerceRequest<unknown>("/orders/" + id);
    return { order: orderSchema.refine(value => value.orderId === id).parse(result.data) };
  }
  const result = await commerceRequest<unknown>("/checkout/attempts/" + id);
  const attempt = attemptSchema.extend({ attemptId: z.literal(id) }).parse(result.data);
  return { attempt, csrf: launchPath(attempt) ? (await readCart()).csrf : "" };
}

export function Tracking({ id, order, locale, contact }: Props & { id: string; order: boolean }) {
  const t = copy[locale];
  const [result, setResult] = useState<Snapshot>();
  const [error, setError] = useState<"error" | "invalid">();
  const [busy, setBusy] = useState(true);
  const [cycle, setCycle] = useState(0);
  const submitted = useRef(false);
  const reload = () => setCycle(count => count + 1);

  useEffect(() => {
    let active = true;
    let timer: number;
    async function check() {
      if (!active || submitted.current) return;
      setBusy(true);
      try {
        const next = await observe(id, order);
        if (!active || submitted.current) return;
        setResult(next);
        setError(undefined);
        if ("attempt" in next) {
          const { status, nextCheckAfterSeconds } = next.attempt;
          const delay = status === "preparing_payment" ? 3 : nextCheckAfterSeconds;
          if (delay && delay < 2147483) timer = window.setTimeout(() => {
            if (!document.hidden) void check();
          }, delay * 1000);
        }
      } catch (reason) {
        if (!active) return;
        setResult(undefined);
        setError(reason instanceof CommerceError && [401, 403, 404, 410].includes(reason.status) ? "invalid" : "error");
      } finally {
        if (active) setBusy(false);
      }
    }
    function resume(event: PageTransitionEvent) {
      if (event.persisted) {
        submitted.current = false;
        reload();
      }
    }
    function visible() {
      if (!document.hidden && !submitted.current) reload();
    }
    timer = window.setTimeout(() => void check(), 0);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [id, order, cycle]);

  const payment = result && "attempt" in result ? result : undefined;
  const path = payment && launchPath(payment.attempt);
  const receipt = result && "order" in result ? result.order : undefined;
  return <Flow>
    <h1>{order ? t.order : t.attempt} {receipt?.orderNumber}</h1>
    {error && <p role="alert">{t[error]}</p>}
    {!result && busy && <p role="status">{t.loading}</p>}
    {receipt && <Receipt order={receipt} locale={locale} />}
    {payment && <>
      <p role="status" className="status">{t[payment.attempt.status]}</p>
      <p>{t.reference} · {id}</p>
      {["preparing_payment", "payment_ready", "verifying_payment"].includes(payment.attempt.status) &&
        <p>{t.deadline} · {new Date(payment.attempt.reservationExpiresAt).toLocaleString(locale)}</p>}
      {path && payment.csrf && <form method="post" target="_self" action={path} onSubmit={event => {
        if (submitted.current || busy) return event.preventDefault();
        submitted.current = true;
        setBusy(true);
      }}>
        <input type="hidden" name="csrfToken" value={payment.csrf} />
        <button type="submit" className="primary" disabled={busy}>{t.launch}</button>
      </form>}
      <a href={"/pedido/" + payment.attempt.orderId}>{t.detail}</a>
    </>}
    <div className="actions">
      <button type="button" disabled={busy} onClick={reload}>{t.retry}</button>
      <a href="/carrito">{t.back}</a>
    </div>
    <Support locale={locale} contact={contact} />
  </Flow>;
}

function Receipt({ order, locale }: { order: Order; locale: Language }) {
  const t = copy[locale];
  const { totals, deliverySummary: delivery } = order;
  const { startsAt, endsAt, timeZone } = delivery.promise;
  const date = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium", timeStyle: "short" });
  return <div className="columns">
    <div>
      <div role="status">
        <p className="status">{t[order.orderState]}</p>
        <p>{t.payment} · {t[order.paymentState]}</p>
        <p>{t.fulfillment} · {t[order.fulfillmentState]}</p>
        {order.returnState !== "none" && <p>{t.returns} · {t.returnStates[order.returnState]}</p>}
      </div>
      <article>
        <strong>{t[delivery.kind]}</strong>
        <p>{t.promise} · {date.formatRange(new Date(startsAt), new Date(endsAt))} ({timeZone})</p>
        {delivery.instructions && ["preparing", "ready_for_pickup", "unfulfilled"].includes(order.fulfillmentState)
          && <p>{delivery.instructions}</p>}
        {delivery.carrier && <p>{delivery.carrier} · {t.tracking}{" "}
          {delivery.trackingUrl
            ? <a href={delivery.trackingUrl} rel="noreferrer">{delivery.trackingCode}</a>
            : delivery.trackingCode}
        </p>}
      </article>
      <h2>{t.history}</h2>
      <ol>{order.events.map((event, index) => <li key={event.kind + ":" + index}>{t[event.kind]} ·{" "}
        <time dateTime={event.occurredAt}>{date.format(new Date(event.occurredAt))}</time>
      </li>)}</ol>
    </div>
    <aside>
      <h2>{t.summary}</h2>
      {order.lines.map(line => <div className="row" key={line.variantId}>
        <span>{line.quantity} × {line.title}</span><strong>{money(line.totalMinor, locale)}</strong>
      </div>)}
      <div className="row">{t.subtotal}<span>{money(totals.subtotalMinor, locale)}</span></div>
      {totals.discountMinor !== "0" && <div className="row">{t.discount}<span>−{money(totals.discountMinor, locale)}</span></div>}
      <div className="row">{t[delivery.kind]}<span>{money(totals.shippingMinor, locale)}</span></div>
      <div className="row">{t.taxes}<span>{money(totals.taxMinor, locale)}</span></div>
      <strong className="row total">{t.total}<span>{money(totals.totalMinor, locale)} CLP</span></strong>
    </aside>
  </div>;
}
