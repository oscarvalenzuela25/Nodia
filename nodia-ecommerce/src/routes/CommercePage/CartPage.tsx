import { useCallback, useEffect, useRef, useState } from "react";
import { CommerceError, readCart, setQuantity, type Cart } from "../../commerce/api";
import { CheckoutForm } from "../../commerce/checkout/CheckoutForm";
import { copy, money, type Language } from "../../commerce/copy";
import { Flow } from "./styles";

type Session = Awaited<ReturnType<typeof readCart>>;
type Change = { variantId: string; quantity: number };

export function CartPage({ locale, checkout }: { locale: Language; checkout: boolean }) {
  const t = copy[locale];
  const [session, setSession] = useState<Session>();
  const current = useRef<Session | undefined>(undefined);
  const [previous, setPrevious] = useState<Cart | null>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stockError, setStockError] = useState(false);
  const [conflict, setConflict] = useState<Change>();
  const serial = useRef(0);
  const cart = session?.cart;

  const accept = useCallback((next: Session) => {
    setPrevious(current.current?.cart);
    current.current = next;
    setSession(next);
    setFailed(false);
    setStockError(false);
  }, []);
  const refresh = useCallback(async () => {
    const turn = ++serial.current;
    setBusy(true);
    try {
      const next = await readCart();
      if (turn !== serial.current) return;
      accept(next);
      return next.cart;
    } catch {
      if (turn === serial.current) setFailed(true);
    } finally {
      if (turn === serial.current) setBusy(false);
    }
  }, [accept]);

  useEffect(() => {
    const invalidate = () => { serial.current++; };
    const load = () => void refresh();
    const restore = (event: PageTransitionEvent) => { if (event.persisted) load(); };
    const timer = window.setTimeout(load, 0);
    window.addEventListener("pageshow", restore);
    return () => {
      invalidate();
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
    };
  }, [refresh]);

  async function change(intent: Change) {
    if (busy || !cart || !session?.csrf) return;
    const turn = ++serial.current;
    setBusy(true);
    setConflict(undefined);
    try {
      const updated = await setQuantity(cart, session.csrf, intent.variantId, intent.quantity);
      if (turn === serial.current) accept({ cart: updated, csrf: session.csrf });
    } catch (error) {
      if (turn !== serial.current) return;
      if (error instanceof CommerceError && error.status === 412) {
        const latest = await refresh();
        if (latest?.cartId === cart.cartId) setConflict(intent);
      } else if (error instanceof CommerceError && ["INVENTORY_INSUFFICIENT", "INVENTORY_UNAVAILABLE"].includes(error.code)) {
        await refresh();
        setStockError(true);
      } else setFailed(true);
    } finally {
      if (turn === serial.current) setBusy(false);
    }
  }

  const priced = cart && cart.subtotalMinor !== null && cart.discountMinor !== null;
  const editable = cart?.status === "open" && !!session?.csrf;
  const ready = editable && priced && !!cart.lines.length && cart.lines.every(item => item.availability === "available");
  const issue = failed && <div role="alert" className="notice">
    <p>{session ? t.failed : t.error}</p><button type="button" disabled={busy} onClick={() => void refresh()}>{t.retry}</button>
  </div>;
  if (checkout && ready) return <>{issue}<CheckoutForm locale={locale} cart={cart} csrf={session.csrf} refresh={refresh} /></>;

  const attempt = cart?.activeAttemptId ?? cart?.lastAttemptId;
  const disabled = busy || failed;
  const target = cart?.lines.find(line => line.variantId === conflict?.variantId);
  return <Flow>
    <h1>{t.cart}</h1>
    {issue}
    {!session && !failed && <p role="status">{t.loading}</p>}
    {attempt && <div className="notice">
      {!editable && <p>{t.locked}</p>}
      <a href={"/checkout/estado/" + attempt}>{editable ? t.last : t.status}</a>
    </div>}
    {session && !session.csrf && <p role="status">{t.paused}</p>}
    {session?.csrf && (!cart || !cart.lines.length) && <p>{t.empty}</p>}
    {stockError && <p className="notice" role="alert">{t.stock}</p>}
    {conflict && <div className="notice" role="alert"><p>{t.changed}</p>
      {editable && target && target.quantity !== conflict.quantity &&
        <button type="button" disabled={disabled} onClick={() => void change(conflict)}>
          {t.apply} · {target.title} · {conflict.quantity || t.remove}
        </button>}
    </div>}
    {cart && cart.lines.length > 0 && <div className="columns">
      <div aria-busy={busy}>
        {cart.lines.map(line => {
          const { variantId, quantity, unitEffectiveMinor: price } = line;
          const last = previous?.cartId === cart.cartId ?
            previous.lines.find(item => item.variantId === variantId)?.unitEffectiveMinor : null;
          const title = line.title || t.unavailable;
          return <article key={variantId}>
            <div className="row"><strong>{title}</strong>
              {price !== null && <strong>{money(BigInt(price) * BigInt(quantity), locale)}</strong>}
            </div>
            {price !== null && <p>{money(price, locale)} {t.unit}
              {last && price !== last && <> · {t.before} <s>{money(last, locale)}</s></>}
            </p>}
            {line.availability !== "available" && <p role="status">{t[line.availability]}</p>}
            <div className="actions">
              {editable && <button disabled={disabled || quantity <= 1 || line.availability === "unavailable"}
                aria-label={t.minus + " · " + title} onClick={() => void change({ variantId, quantity: quantity - 1 })}>−</button>}
              <output>{quantity}</output>
              {editable && <>
                <button disabled={disabled || quantity >= 99 || line.availability !== "available"}
                  aria-label={t.plus + " · " + title} onClick={() => void change({ variantId, quantity: quantity + 1 })}>+</button>
                <button disabled={disabled} aria-label={t.remove + " · " + title}
                  onClick={() => void change({ variantId, quantity: 0 })}>{t.remove}</button>
              </>}
            </div>
          </article>;
        })}
      </div>
      <aside>
        <h2>{t.summary}</h2>
        {cart.subtotalMinor !== null && cart.discountMinor !== null && <>
          <div className="row">{t.subtotal}<span>{money(cart.subtotalMinor, locale)}</span></div>
          {cart.discountMinor !== "0" && <div className="row">{t.discount}<span>−{money(cart.discountMinor, locale)}</span></div>}
          <strong className="row total">{t.estimate}<span>{money(BigInt(cart.subtotalMinor) - BigInt(cart.discountMinor), locale)}</span></strong>
        </>}
        {editable && <p>{ready ? t.delivery : t.missing}</p>}
        {ready && !disabled && <a className="primary" href="/checkout">{t.checkout}</a>}
        <button type="button" disabled={busy} onClick={() => void refresh()}>{t.retry}</button>
      </aside>
    </div>}
    <a href="/productos">{t.products}</a>
  </Flow>;
}
