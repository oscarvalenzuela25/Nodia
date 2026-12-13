import { useEffect, useRef, useState } from "react";
import { commerceRequest, CommerceError, readCart, type Cart } from "../api";
import {
  attemptBody, deliveryChoices, destination, emptyFields, quoteBody, readQuote, receipt, recoveredId,
  replacement, type Choices, type Fields, type Quote,
} from "./contracts";
import type { CheckoutCopy } from "./copy";

export interface CheckoutProps {
  cart: Cart;
  csrf: string;
  refresh: () => Promise<Cart | null | void>;
  locale: "es" | "en";
}
type Review = {
  version: string;
  cartId: string;
  choices: Choices;
  selectedId?: string;
  quote?: Quote;
};
type Action = "options" | "review" | "confirm";
type Intent = { key: string; body: ReturnType<typeof attemptBody>; before: Cart };

export function useCheckout({ cart, csrf, refresh }: CheckoutProps) {
  const [fields, setFields] = useState(emptyFields);
  const [review, setReview] = useState<Review>();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<keyof CheckoutCopy>();
  const [busy, setBusy] = useState<Action>();
  const [pending, setPending] = useState<Intent>();
  const locked = useRef(false);
  const navigating = useRef(false);
  const focusMethods = useRef(false);
  const previousQuote = useRef<{ payload: string; key: string } | null>(null);
  const stale = review && (review.version !== cart.version || review.cartId !== cart.cartId);
  const current = stale ? undefined : review;
  const selected = current?.choices.options.find(item => item.deliveryOptionId === current.selectedId);
  const quote = current?.quote;
  const message = stale ? "cartChanged" : error;

  useEffect(() => {
    if (!quote || pending || busy) return;
    const expire = () => {
      if (Date.parse(quote.expiresAt) <= Date.now()) {
        setReview(value => value?.quote === quote ? { ...value, quote: undefined } : value);
        setAccepted(false);
        setError("expired");
      }
    };
    const timer = window.setTimeout(expire, Math.max(0, Date.parse(quote.expiresAt) - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [quote, busy, pending]);

  useEffect(() => {
    if (busy) return;
    if (message) document.getElementById("checkout-error")?.focus();
    else if (quote) document.getElementById("order-summary")?.focus();
    else if (focusMethods.current) document.getElementById("checkout-method")?.focus();
    focusMethods.current = false;
  }, [message, quote, busy, current?.choices]);

  function edit(name: keyof Fields, value: string) {
    setFields(valueBefore => ({ ...valueBefore, [name]: value }));
    setError(undefined);
    setAccepted(false);
    if (name === "regionCode" || name === "communeCode") setReview(undefined);
    else if (current?.quote) {
      setReview({ ...current, quote: undefined });
    }
  }

  function choose(selectedId: string) {
    if (!current) return;
    setReview({ ...current, selectedId, quote: undefined });
    setAccepted(false);
    setError(undefined);
  }

  async function findOptions() {
    setReview(undefined);
    const { data } = await commerceRequest("/checkout/delivery-options", {
      method: "POST", csrf, body: { cartVersion: cart.version, destination: destination(fields) },
    });
    const choices = deliveryChoices.parse(data);
    focusMethods.current = true;
    const first = choices.options.find(item => item.kind === "shipping") ?? choices.options[0];
    setReview({ version: cart.version, cartId: cart.cartId, choices, selectedId: first?.deliveryOptionId });
  }

  async function requestQuote() {
    if (!current || !selected || quote) return;
    const body = quoteBody(cart.version, selected, fields);
    const payload = JSON.stringify(body);
    const key = previousQuote.current?.payload === payload ? previousQuote.current.key : crypto.randomUUID();
    previousQuote.current = { key, payload };
    const { data } = await commerceRequest("/checkout/quotes", { method: "POST", csrf, key, body });
    previousQuote.current = null;
    const next = readQuote(data, cart, selected);
    if (!next) throw new Error("INVALID_QUOTE");
    setReview({ ...current, quote: next });
  }

  async function confirm() {
    if (!pending && (!quote || !accepted)) return;
    if (!pending && quote && Date.parse(quote.expiresAt) <= Date.now()) throw new CommerceError("QUOTE_EXPIRED", 409);
    const intent = pending ?? (quote && { key: crypto.randomUUID(), body: attemptBody(quote, fields), before: cart });
    if (!intent) return;
    let id: string | null;
    try {
      const { data } = await commerceRequest("/checkout/attempts", {
        method: "POST", csrf, body: intent.body, key: intent.key,
      });
      id = receipt.parse(data).attemptId;
    } catch (reason) {
      if (reason instanceof CommerceError && reason.status >= 400 && reason.status < 500 && reason.status !== 408) {
        setPending(undefined);
        throw reason;
      }
      // A dropped receipt cannot authorize a second order. Retain the exact command in memory only.
      setPending(intent);
      const session = await readCart().catch(() => null);
      id = recoveredId(intent.before, session?.cart ?? null);
      if (!id) {
        setError("uncertain");
        return;
      }
    }
    window.location.assign("/checkout/estado/" + id);
    navigating.current = true;
  }

  async function run(action: Action) {
    if (locked.current || (pending && action !== "confirm")) return;
    locked.current = true;
    setBusy(action);
    setError(undefined);
    setAccepted(false);
    try {
      if (action === "options") await findOptions();
      else if (action === "review") await requestQuote();
      else await confirm();
    } catch (reason) {
      const failure = reason instanceof CommerceError ? reason : null;
      switch (failure?.code) {
        case "QUOTE_CHANGED": {
          const result = replacement.safeParse(failure.details);
          const updated = result.success && result.data.quote.cartVersion !== cart.version
            ? await refresh().catch(() => undefined) : cart;
          const next = updated && updated.cartId === cart.cartId && selected && result.success &&
            readQuote(result.data.quote, updated, selected, true);
          if (current && next && selected) {
            const options = current.choices.options.map(item => item === selected ? next.delivery : item);
            setReview({ ...current, version: next.cartVersion, choices: { ...current.choices, options },
              selectedId: next.delivery.deliveryOptionId, quote: next });
            setError("changed");
          } else {
            setReview(undefined);
            setError("optionsChanged");
          }
          break;
        }
        case "QUOTE_EXPIRED":
          previousQuote.current = null;
          if (current) setReview({ ...current, quote: undefined });
          setError("expired");
          break;
        case "DELIVERY_OPTION_UNAVAILABLE":
          setReview(undefined);
          setError("optionsChanged");
          break;
        case "INVENTORY_INSUFFICIENT":
        case "INVENTORY_UNAVAILABLE":
        case "INVALID_CART":
        case "VERSION_CONFLICT":
        case "CART_EXPIRED":
        case "CART_LOCKED":
        case "CSRF_INVALID":
          setReview(undefined);
          setError(failure.code.startsWith("INVENTORY_") ? "inventory" : "cartChanged");
          await refresh().catch(() => setError("problem"));
          break;
        case "CHECKOUT_UNAVAILABLE": setError("paused"); break;
        default: setError(failure?.status === 400 ? "invalid" : "problem");
      }
    } finally {
      if (!navigating.current) {
        locked.current = false;
        setBusy(undefined);
      }
    }
  }
  return { fields, edit, choose, choices: current?.choices, selected, quote, busy, pending,
    accepted, setAccepted, message, run };
}
