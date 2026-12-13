import { Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SectionPanel } from "../styles";
import type { OrderDetail } from "./orderSchemas";
import { OrderFacts } from "./OrderFacts";
import { dateTime } from "./format";

export function OrderHistory({ order, canReadPrivate, timeZone }: { order: OrderDetail; canReadPrivate: boolean; timeZone: string }) {
  const { t, i18n } = useTranslation("business");
  const when = (value: string) => dateTime(value, i18n.language, timeZone);
  return (
    <Stack component="ol" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {order.timeline.map(event => (
        <li key={event.version ?? event.kind}>
          <SectionPanel variant="outlined">
            <Typography component="h4" variant="subtitle1">{t("business:ecommerce.order_event." + event.kind)}</Typography>
            <OrderFacts fields={[
              [t("business:ecommerce.orders_occurred"), when(event.occurredAt)],
              [t("business:ecommerce.orders_recorded"), when(event.recordedAt)],
              [t("business:ecommerce.operations_revision"), event.version],
              [t("business:ecommerce.orders_actor"), event.actorRole && [
                t("business:ecommerce.order_actor." + event.actorRole, { defaultValue: event.actorRole }),
                canReadPrivate && event.actorId,
              ].filter(Boolean).join(" · ")],
              [t("business:ecommerce.reason"), canReadPrivate ? event.details?.reason : null],
              [t("business:ecommerce.orders_evidence"), canReadPrivate ? event.details?.evidenceReference : null],
            ]} />
          </SectionPanel>
        </li>
      ))}
    </Stack>
  );
}
