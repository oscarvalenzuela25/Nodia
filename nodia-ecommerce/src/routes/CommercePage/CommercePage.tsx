import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import type { purchasePage } from "../../commerce/transport.server";
import type { StorefrontSnapshot } from "../../storefront/contract";
import { copy, type Language } from "../../commerce/copy";
import { CartPage } from "./CartPage";
import { Access, Tracking } from "./Tracking";

export default function CommercePage() {
  const { purchase, locale, contact, displayName } = useOutletContext<{
    locale: string; displayName: string; contact: StorefrontSnapshot["content"]["contact"];
    purchase: NonNullable<ReturnType<typeof purchasePage>>;
  }>();
  const { t } = useTranslation("ecommerce");
  const language: Language = locale.startsWith("en") ? "en" : "es";
  const { screen } = purchase;
  return <>
    <title>{copy[language][screen] + " | " + displayName}</title>
    <meta name="robots" content="noindex, nofollow" />
    {screen !== "checkout" && <p>{t("labHint")}</p>}
    {screen === "access" ? <Access locale={language} contact={contact} /> :
      purchase.id ? <Tracking locale={language} contact={contact} id={purchase.id} order={screen === "order"} /> :
      <CartPage locale={language} checkout={screen === "checkout"} />}
  </>;
}
