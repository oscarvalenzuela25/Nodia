import { Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
  useMediaQuery, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SectionPanel } from "../styles";
import { dateTime, money } from "./format";
import type { OrderSummary } from "./orderSchemas";
import { OrderTableContainer } from "./styles";

const columns = ["order", "created", "orderState", "paymentState", "fulfillmentState", "total"] as const;

export function OrderList({ items, timeZone, disabled, open, focusId }: {
  items: OrderSummary[]; timeZone: string; disabled: boolean;
  open: (id: string) => void; focusId: (id: string) => string;
}) {
  const { t, i18n } = useTranslation("business");
  const desktop = useMediaQuery(useTheme().breakpoints.up("sm"));
  if (!items.length) return <Alert severity="info">{t("business:ecommerce.orders_empty")}</Alert>;
  const openButton = ({ orderId, orderNumber }: OrderSummary) => (
    <Button id={focusId(orderId)} variant="outlined" disabled={disabled} onClick={() => open(orderId)}
      sx={{ minHeight: 44, alignSelf: { sm: "flex-start" } }}>
      {t("business:ecommerce.order_number", { number: orderNumber })}
    </Button>
  );
  const data = (order: OrderSummary) => [
    dateTime(order.createdAt, i18n.language, timeZone),
    t("business:ecommerce.order_status." + order.orderState),
    t("business:ecommerce.order_status." + order.paymentState),
    t("business:ecommerce.order_status." + order.fulfillmentState),
    money(order.totalMinor, order.currency, i18n.language),
  ];
  return desktop ? (
    <OrderTableContainer tabIndex={0} role="region" aria-label={t("business:ecommerce.orders")}>
      <Table size="small" aria-label={t("business:ecommerce.orders")}>
        <TableHead>
          <TableRow>{columns.map(column => <TableCell key={column} scope="col" align={column === "total" ? "right" : "left"}>
            {t("business:ecommerce.orders_column." + column)}
          </TableCell>)}</TableRow>
        </TableHead>
        <TableBody>{items.map(order => {
          const [created, state, payment, fulfillment, total] = data(order);
          return (
            <TableRow key={order.orderId}>
              <TableCell component="th" scope="row">{openButton(order)}</TableCell>
              <TableCell>{created}</TableCell>
              <TableCell><Chip size="small" variant="outlined" label={state} /></TableCell>
              <TableCell>{payment}</TableCell>
              <TableCell>{fulfillment}</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                {total}
              </TableCell>
            </TableRow>
          );
        })}</TableBody>
      </Table>
    </OrderTableContainer>
  ) : (
    <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {items.map(order => (
        <li key={order.orderId}>
          <SectionPanel variant="outlined">
            <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 1.25, m: 0 }}>
              {data(order).map((value, index) => (
                <Box key={columns[index + 1]} sx={{ gridColumn: index === 4 ? "1 / -1" : undefined }}>
                  <Typography component="dt" variant="caption" color="text.secondary">
                    {t("business:ecommerce.orders_column." + columns[index + 1])}
                  </Typography>
                  <Typography component="dd" variant={index === 4 ? "subtitle1" : "body2"} sx={{ m: 0 }}>{value}</Typography>
                </Box>
              ))}
            </Box>
            {openButton(order)}
          </SectionPanel>
        </li>
      ))}
    </Stack>
  );
}
