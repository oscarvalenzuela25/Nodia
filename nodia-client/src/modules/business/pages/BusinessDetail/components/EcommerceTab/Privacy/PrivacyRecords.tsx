import {
  Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography, useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CategoryCard, SectionPanel } from "../styles";
import { PrivacyFields, RequestsTableContainer } from "./styles";
import type { PrivacyDetail, PrivacySummary } from "./schemas";

function Datum({ label, children }: { label: string; children: ReactNode }) {
  return <Box sx={{ minWidth: 0 }}>
    <Typography component="dt" color="text.secondary" variant="caption">{label}</Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>{children}</Typography>
  </Box>;
}

function RequestStatus({ row }: { row: PrivacySummary }) {
  const { t } = useTranslation("business");
  return <Chip variant="outlined" size="small" label={t(`business:ecommerce.privacy_state_${row.state}`)}
    color={row.state === "closed" ? "success" : row.state === "decision_recorded" && row.decision === "proceed" ? "warning" : "default"} />;
}

export function PrivacyRecords({ items, disabled, open, actionId, date }: {
  items: readonly PrivacySummary[];
  disabled: boolean;
  open: (id: string) => void;
  actionId: (id: string) => string;
  date: (value: string) => string;
}) {
  const { t } = useTranslation("business");
  const mobile = useMediaQuery<Theme>(theme => theme.breakpoints.down("sm"));
  const rowButton = (row: PrivacySummary) => (
    <Button id={actionId(row.requestId)} variant="outlined" disabled={disabled} onClick={() => open(row.requestId)}
      aria-label={t("business:ecommerce.privacy_open_named", { id: row.requestId.slice(0, 8) })}
      sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>
      {t("business:ecommerce.privacy_open")}
    </Button>
  );

  return mobile ? <Stack component="ul" sx={{ listStyle: "none", m: 0, p: 0 }} spacing={1.5}>
    {items.map(row => <li key={row.requestId}><CategoryCard variant="outlined">
      <Stack spacing={1.5}>
        <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography component="h4" variant="subtitle1">{t(`business:ecommerce.privacy_kind_${row.kind}`)}</Typography>
          <RequestStatus row={row} />
        </Stack>
        <PrivacyFields>
          <Datum label={t("business:ecommerce.privacy_case_reference")}>{row.requestId.slice(0, 8)}</Datum>
          <Datum label={t("business:ecommerce.privacy_due_at")}>{date(row.dueAt)}</Datum>
        </PrivacyFields>
      </Stack>
      {rowButton(row)}
    </CategoryCard></li>)}
  </Stack> : (
    <RequestsTableContainer>
      <Table size="small" aria-label={t("business:ecommerce.privacy_requests_title")}>
        <TableHead>
          <TableRow>
            <TableCell scope="col">{t("business:ecommerce.privacy_case_reference")}</TableCell>
            <TableCell scope="col">{t("business:ecommerce.privacy_kind")}</TableCell>
            <TableCell scope="col">{t("business:ecommerce.privacy_state")}</TableCell>
            <TableCell scope="col">{t("business:ecommerce.privacy_due_at")}</TableCell>
            <TableCell scope="col" align="right">{t("business:ecommerce.privacy_table_actions")}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map(row => <TableRow key={row.requestId}>
            <TableCell component="th" scope="row">{row.requestId.slice(0, 8)}</TableCell>
            <TableCell>{t(`business:ecommerce.privacy_kind_${row.kind}`)}</TableCell>
            <TableCell><RequestStatus row={row} /></TableCell>
            <TableCell>{date(row.dueAt)}</TableCell>
            <TableCell align="right">{rowButton(row)}</TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </RequestsTableContainer>
  );
}

export function PrivacyCase({ row, date }: { row: PrivacyDetail; date: (value: string) => string }) {
  const { t } = useTranslation("business");
  return <>
    <SectionPanel variant="outlined">
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography variant="h6" component="h4">{t(`business:ecommerce.privacy_kind_${row.kind}`)}</Typography>
        <RequestStatus row={row} />
      </Stack>
      <PrivacyFields>
        <Datum label={t("business:ecommerce.privacy_case_reference")}>{row.requestId}</Datum>
        <Datum label={t("business:ecommerce.privacy_subject_reference")}>{row.subjectReference}</Datum>
        <Datum label={t("business:ecommerce.privacy_due_at")}>{date(row.dueAt)}</Datum>
        <Datum label={t("business:ecommerce.privacy_recorded_at")}>{date(row.recordedAt)}</Datum>
        <Datum label={t("business:ecommerce.privacy_responsible")}>
          {t("business:ecommerce.privacy_actor", { id: row.responsibleId })}
        </Datum>
        {row.decision && <Datum label={t("business:ecommerce.privacy_decision")}>
          {t(`business:ecommerce.privacy_decision_${row.decision}`)}
        </Datum>}
        <Datum label={t("business:ecommerce.privacy_artifact")}>{t("business:ecommerce.privacy_no_artifact")}</Datum>
      </PrivacyFields>
      {row.decision === "proceed" && <Alert severity="info">{t("business:ecommerce.privacy_pending_effect")}</Alert>}
    </SectionPanel>
    <SectionPanel variant="outlined">
      <Typography component="h4" variant="subtitle1">{t("business:ecommerce.privacy_history")}</Typography>
      <Stack component="ol" spacing={2} sx={{ pl: 2.5, my: 0 }}>
        {row.history.map(event => <Box component="li" key={event.version}>
          <Typography variant="subtitle2">{t(`business:ecommerce.privacy_event_${event.action}`)}</Typography>
          <Typography variant="body2" color="text.secondary">
            {date(event.occurredAt)} · {t("business:ecommerce.privacy_actor", { id: event.actorId })}
          </Typography>
          {event.evidenceReference && <PrivacyFields sx={{ mt: 1 }}>
            <Datum label={t("business:ecommerce.privacy_evidence_reference")}>{event.evidenceReference}</Datum>
            {event.reason && <Datum label={t("business:ecommerce.privacy_reason")}>
              {t(`business:ecommerce.privacy_reason_${event.reason}`)}
            </Datum>}
            {event.method && <Datum label={t("business:ecommerce.privacy_method")}>
              {t(`business:ecommerce.privacy_method_${event.method}`)}
            </Datum>}
          </PrivacyFields>}
        </Box>)}
      </Stack>
    </SectionPanel>
  </>;
}
