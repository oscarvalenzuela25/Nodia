import {
  Box, Card, Divider, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
  useMediaQuery, useTheme,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { money } from "../Operations/format";

type Column<Item> = { label: string; value: (item: Item) => ReactNode; numeric?: boolean };

export function FinanceLedger<Item>({ rows, rowId, columns, title, action }: {
  rows: Item[];
  rowId: (item: Item) => string;
  columns: Column<Item>[];
  title: string;
  action?: (item: Item) => ReactNode;
}) {
  const { t } = useTranslation("business");
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  return mobile ? (
    <Stack component="ul" aria-label={title} sx={{ listStyle: "none", p: 0, m: 0, gap: 1 }}>
      {rows.map(item => (
        <Card component="li" key={rowId(item)} variant="outlined" sx={{ p: 2 }}>
          <Box component="dl" sx={{ m: 0, display: "grid", gap: 1.5, overflowWrap: "anywhere" }}>
            {columns.map(col => (
              <Box key={col.label}>
                <Typography component="dt" variant="caption" color="text.secondary">{col.label}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}>
                  {col.value(item)}
                </Typography>
              </Box>
            ))}
          </Box>
          {action && <Box sx={{ mt: 2, "& button": { width: "100%", minHeight: 44 } }}>{action(item)}</Box>}
        </Card>
      ))}
    </Stack>
  ) : (
    <TableContainer role="region" aria-label={title} tabIndex={0} sx={theme => ({
      overflowX: "auto",
      border: 1, borderRadius: 2, borderColor: "divider",
      scrollbarWidth: "thin",
      scrollbarColor: alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.2) + " transparent",
      "&::-webkit-scrollbar": { height: 6, width: 6 },
      "&::-webkit-scrollbar-track": { background: "transparent !important" },
      "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
      "&::-webkit-scrollbar-thumb": { borderRadius: 9999, backgroundColor: alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.2) },
      "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.35) },
      "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
    })}>
      <Table aria-label={title} size="small" sx={{
        // Emergency breaks must not shrink the intrinsic widths of table columns.
        "& td, & th": { overflowWrap: "break-word", fontVariantNumeric: "tabular-nums" },
      }}>
        <TableHead>
          <TableRow>
            {columns.map(col => (
              <TableCell key={col.label} scope="col" align={col.numeric ? "right" : undefined}>{col.label}</TableCell>
            ))}
            {action && <TableCell scope="col" align="right">{t("business:ecommerce.finance_actions")}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(item => (
            <TableRow key={rowId(item)}>
              {columns.map((col, index) => index === 0
                ? <TableCell component="th" scope="row" key={col.label}>{col.value(item)}</TableCell>
                : <TableCell key={col.label} align={col.numeric ? "right" : undefined}
                    sx={col.numeric ? { whiteSpace: "nowrap" } : undefined}>{col.value(item)}</TableCell>)}
              {action && <TableCell align="right">{action(item)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function FinanceAmount({ value, currency }: { value: string | null; currency: string | null }) {
  const { t, i18n } = useTranslation("business");
  if (value === null || currency === null) return t("business:ecommerce.finance_unknown");
  if (currency === "CLP") return money(value, currency, i18n.language);
  return t("business:ecommerce.finance_minor", { currency, amount: new Intl.NumberFormat(i18n.language).format(BigInt(value)) });
}

export function FinanceFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <Box component="dl" sx={{
      m: 0, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2,minmax(0,1fr))" },
      gap: 2, overflowWrap: "anywhere",
    }}>
      {items.map(({ label, value }) => (
        <Box key={label}>
          <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>{value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

export function FinanceSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack spacing={2}>
      <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
      <Divider />
      {children}
    </Stack>
  );
}

export function FinanceIssue({ code }: { code: string | null }) {
  const { t, i18n } = useTranslation("business");
  const key = "business:ecommerce.finance_error_" + code;
  return code && i18n.exists(key) ? t(key)
    : t(code ? "business:ecommerce.finance_import_failed_classified" : "business:ecommerce.finance_unknown");
}
