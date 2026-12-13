import { useState, type ComponentProps } from "react";
import { checkoutText } from "./copy";
import type { Fields } from "./contracts";
import { amount, DeliveryWindow, OrderSummary } from "./OrderSummary";
import { Layout } from "./styles";
import { useCheckout, type CheckoutProps } from "./useCheckout";

function Input({ id, label, hint, onChange, ...props }: ComponentProps<"input"> & { label: string; hint: string }) {
  const [failed, setInvalid] = useState(false);
  const invalid = failed && Boolean(props.required || props.value);
  const describedBy = [props["aria-describedby"], invalid && id + "-error"].filter(Boolean).join(" ");
  return <div>
    <label htmlFor={id}>{label}
      <input id={id} {...props} aria-invalid={invalid} aria-describedby={describedBy || undefined}
        onInvalid={() => setInvalid(true)}
        onBlur={event => setInvalid(!event.currentTarget.validity.valid)}
        onChange={event => {
          if (event.currentTarget.validity.valid) setInvalid(false);
          onChange?.(event);
        }} />
    </label>
    {invalid && <small id={id + "-error"}>{hint}</small>}
  </div>;
}

export function CheckoutForm(props: CheckoutProps) {
  const { cart, locale } = props;
  const t = checkoutText[locale];
  const { fields, edit, choose, choices, selected, quote, busy, pending,
    accepted, setAccepted, message, run } = useCheckout(props);
  const disabled = Boolean(busy || pending);
  const field = (name: keyof Fields, config: ComponentProps<"input">) => (
    <Input key={name} id={"checkout-" + name} label={t[name]} required autoComplete="off"
      pattern={String.raw`.*\S.*`} {...config} value={fields[name]} onChange={event => edit(name, event.currentTarget.value)}
      hint={name === "regionCode" || name === "communeCode" ? t.invalidCode : name === "email" ? t.invalidEmail : t.required} />
  );
  const code = { maxLength: 16, pattern: String.raw`[a-zA-Z0-9\-]+`, "aria-describedby": "location-help" };
  return <Layout>
    <h1>{t.title}</h1>
    <p>{t.trial}</p>
    <div className="columns">
      <div>
        <form method="post" onSubmit={event => { event.preventDefault(); void run("options"); }}>
          <fieldset disabled={disabled} aria-labelledby="checkout-destination">
            <h2 id="checkout-destination">{t.destination}</h2>
            <small id="location-help">{t.help}</small>
            <div className="pair">
              {field("regionCode", { ...code, required: !!fields.communeCode, placeholder: "R1" })}
              {field("communeCode", { ...code, required: !!fields.regionCode, placeholder: "C1" })}
            </div>
            <button type="submit">{busy === "options" ? t.loading : t.find}</button>
          </fieldset>
        </form>
        <form method="post" onSubmit={event => { event.preventDefault(); void run("review"); }}>
          <fieldset disabled={disabled}>
            {choices && <>
              <h2 tabIndex={-1} id="checkout-method">{t.method}</h2>
              {choices.shippingStatus !== "available" && <p role="status">{t[choices.shippingStatus]}</p>}
              {!choices.options.length && <p>{t.none}</p>}
              {choices.options.map(item => <label key={item.deliveryOptionId} className="choice">
                <input type="radio" name="method" checked={selected === item}
                  onChange={() => choose(item.deliveryOptionId)} />
                <span>{t[item.kind]} · {amount(item.feeMinor, locale)}
                  <DeliveryWindow choice={item} locale={locale} />
                </span>
              </label>)}
            </>}
            {selected?.kind === "shipping" && <>
              <div className="pair">
                {field("street", { maxLength: 120, autoComplete: "shipping address-line1" })}
                {field("houseNumber", { maxLength: 24 })}
              </div>
              {field("addressExtra", { maxLength: 120, autoComplete: "shipping address-line2", required: false })}
            </>}
            <h2>{t.contact}</h2>
            {field("name", { maxLength: 120, autoComplete: "name" })}
            <div className="pair">
              {field("email", { type: "email", maxLength: 254, autoComplete: "email" })}
              {field("phone", { type: "tel", maxLength: 32, autoComplete: "tel", required: false })}
            </div>
            {!quote && <button className="primary" type="submit" disabled={!selected}>
              {busy === "review" ? t.loading : t.review}
            </button>}
          </fieldset>
        </form>
      </div>
      <aside aria-labelledby="order-summary">
        {message && <p role="alert" tabIndex={-1} id="checkout-error">{t[message]}</p>}
        <OrderSummary cart={cart} quote={quote} locale={locale} />
        {pending ? <button className="primary" type="button" disabled={!!busy} onClick={() => void run("confirm")}>
          {busy ? t.confirming : t.retry}
        </button> : quote && <>
          <div>
            <p>{t.seller} {quote.sellerName}</p>
            <a href={"mailto:" + quote.supportEmail}>{quote.supportEmail}</a>
          </div>
          <details>
            <summary>{t.conditions}</summary>
            <p lang={quote.termsLocale}>{quote.termsText}</p>
            <a download="terms.txt" href={"data:text/plain;charset=utf-8," + encodeURIComponent(
              [quote.sellerName, quote.supportEmail, quote.termsText].join("\n")
            )}>{t.save}</a>
          </details>
          <label className="choice">
            <input type="checkbox" disabled={disabled} checked={accepted}
              onChange={event => setAccepted(event.currentTarget.checked)} />
            {t.terms}
          </label>
          <button type="button" className="primary" disabled={disabled || !accepted}
            onClick={() => void run("confirm")}>{busy === "confirm" ? t.confirming : t.confirm}</button>
        </>}
      </aside>
    </div>
  </Layout>;
}
