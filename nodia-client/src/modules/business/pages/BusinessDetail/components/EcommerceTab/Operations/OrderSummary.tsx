import { Alert, Box, Divider, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SectionPanel } from "../styles";
import { dateTime, money } from "./format";
import { OrderFacts } from "./OrderFacts";
import type { OrderDetail } from "./orderSchemas";

export function OrderSummary({ order, timeZone, capabilities }: { order: OrderDetail; timeZone: string; capabilities: readonly string[] }) {
  const { t, i18n } = useTranslation("business");
  const currency = (value: string) => money(value, order.currency, i18n.language);
  const customer = capabilities.includes("orders:read_private") ? order.customer : undefined;
  const chargedAt = order.timeline.find(event => event.kind === "payment_recorded")?.occurredAt;
  return (
    <Stack spacing={2}>
      <SectionPanel variant="outlined">
        <Typography component="h4" variant="subtitle1">{t("business:ecommerce.orders_lines")}</Typography>
        <Stack component="ul" spacing={1} divider={<Divider component="li" />} sx={{ listStyle: "none", m: 0, p: 0 }}>
          {order.lines.map(line => (
            <Box component="li" key={line.orderLineId} sx={{ display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(8em, auto)" }, gap: 0.5 }}>
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{line.title}</Typography>
                <Typography variant="caption" color="text.secondary">{t("business:ecommerce.orders_quantity", {
                  quantity: line.quantity, price: currency(line.unitEffectiveMinor),
                })}</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums", textAlign: { sm: "right" } }}>
                {currency(line.totalMinor)}
              </Typography>
            </Box>
          ))}
        </Stack>
        <Divider />
        <OrderFacts fields={([
          "subtotalMinor", "discountMinor", "shippingMinor", "netMinor", "taxMinor",
        ] as const).map(key => [t("business:ecommerce.orders_amounts." + key), currency(order.totals[key])])} />
        <Typography variant="h6" component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
          {t("business:ecommerce.orders_total_named", { value: currency(order.totalMinor) })}
        </Typography>
      </SectionPanel>
      <SectionPanel variant="outlined">
        <Typography component="h4" variant="subtitle1">{t("business:ecommerce.orders_column.paymentState")}</Typography>
        <OrderFacts fields={[
          [t("business:ecommerce.orders_column.paymentState"), t("business:ecommerce.order_status." + order.paymentState)],
          [t("business:ecommerce.orders_attempt"), capabilities.includes("payments:read") ? order.links.attemptId : null],
          [t("business:ecommerce.orders_payment_recorded"), chargedAt && dateTime(chargedAt, i18n.language, timeZone)],
        ]} />
      </SectionPanel>
      {customer && <SectionPanel variant="outlined">
        <Typography component="h4" variant="subtitle1">{t("business:ecommerce.orders_customer")}</Typography>
        <OrderFacts fields={[
          [t("business:ecommerce.orders_contact_name"), customer.contact.name],
          [t("business:ecommerce.orders_contact_email"), customer.contact.email],
          [t("business:ecommerce.orders_contact_phone"), customer.contact.phone],
          [t("business:ecommerce.orders_address"), customer.address && [
            customer.address.street + " " + customer.address.houseNumber, customer.address.addressExtra,
            customer.address.communeCode, customer.address.regionCode, customer.address.countryCode,
          ].filter(Boolean).join(", ")],
        ]} />
      </SectionPanel>}
      {capabilities.includes("orders:read_private") && order.customerStatus === "unavailable" &&
        <Alert severity="warning">{t("business:ecommerce.orders_customer_unavailable")}</Alert>}
    </Stack>
  );
}
