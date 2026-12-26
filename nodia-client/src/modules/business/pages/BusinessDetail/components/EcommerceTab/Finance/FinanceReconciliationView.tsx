import { Alert, Button, GlobalStyles, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SectionPanel } from "../styles";
import { browserZone } from "./dates";
import { FinanceCases } from "./FinanceCases";
import { FinanceImports } from "./FinanceImports";
import type { FinanceProps } from "./FinanceReportsView";
import { FinanceActions, reconciliationNotificationStyles } from "./styles";

export function FinanceReconciliationView(props: FinanceProps) {
  const { t } = useTranslation("business");
  const canRead = props.capabilities.includes("finance:read");
  const canImport = props.capabilities.includes("settlements:import");
  const [view, setView] = useState<"cases" | "imports">(canRead ? "cases" : "imports");
  const [importId, setImportId] = useState<string>();
  const timeZone = props.timeZone ?? browserZone();
  const current = canRead ? view : "imports";
  return (
    <SectionPanel variant="outlined">
      <GlobalStyles styles={reconciliationNotificationStyles} />
      <Typography component="h3" variant="h6">{t("business:ecommerce.finance_reconciliation_heading")}</Typography>
      {canRead && (
        <FinanceActions aria-label={t("business:ecommerce.finance_reconciliation_heading")} role="group">
          <Button variant={current === "cases" ? "contained" : "outlined"} aria-pressed={current === "cases"}
            onClick={() => { setImportId(undefined); setView("cases"); }} disabled={props.busy}>
            {t("business:ecommerce.finance_cases")}
          </Button>
          <Button variant={current === "imports" ? "contained" : "outlined"} aria-pressed={current === "imports"}
            onClick={() => setView("imports")} disabled={props.busy}>
            {t("business:ecommerce.finance_imports")}
          </Button>
        </FinanceActions>
      )}
      {canRead || canImport ? (
        <Stack sx={{ minWidth: 0 }}>
          {current === "cases" && <FinanceCases {...props} timeZone={timeZone} key={importId ?? "all"} importId={importId}
            clearImport={() => setImportId(undefined)} />}
          {current === "imports" && <FinanceImports {...props} timeZone={timeZone}
            openCases={id => { setImportId(id); setView("cases"); }} />}
        </Stack>
      ) : <Alert severity="info">{t("business:ecommerce.finance_read_required")}</Alert>}
    </SectionPanel>
  );
}
