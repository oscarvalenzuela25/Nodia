import { Alert, Button, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { CursorControls } from "../Operations/CursorControls";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationKeys } from "../infrastructure/operationServices";
import { isEcommerceAccessError } from "../infrastructure/services";
import { CardActions, FieldGrid, TableResults } from "../styles";
import type { StoreScope } from "../types";
import { OpenPrivacyDialog, PrivacyTransitionDialog } from "./PrivacyDialogs";
import { PrivacyCase, PrivacyRecords } from "./PrivacyRecords";
import { privacyKinds, privacyStates } from "./schemas";
import type { PrivacyAction, PrivacyFilters, PrivacyReceipt, PrivacySummary } from "./schemas";
import { readPrivacyDetail, readPrivacyPage } from "./services";

type SelectedTransition = { action: PrivacyAction; request: PrivacySummary };

export function PrivacyView({ scope, busy, capabilities }: {
  scope: StoreScope;
  busy: boolean;
  capabilities: readonly string[];
}) {
  const { t, i18n } = useTranslation("business");
  const client = useQueryClient();
  const listHeading = useRef<HTMLHeadingElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<string | undefined>(undefined);
  const rowId = useId();
  const [filters, setFilters] = useState<PrivacyFilters>({});
  const [cursors, setCursors] = useState<string[]>([]);
  const [selection, setSelection] = useState<string>();
  const [registering, setRegistering] = useState(false);
  const [transition, setTransition] = useState<SelectedTransition>();
  const allowed = capabilities.includes("privacy:manage");
  const filter = { ...filters, cursor: cursors.at(-1) };
  const list = useOperationQuery(scope, ["privacy", "list", filter], allowed && !selection,
    signal => readPrivacyPage(scope, filter, signal));
  const detail = useOperationQuery(scope, ["privacy", "request", selection], allowed && Boolean(selection),
    signal => readPrivacyDetail(scope, selection ?? "", signal));
  const page = isEcommerceAccessError(list.error) ? undefined : list.data;
  const request = isEcommerceAccessError(detail.error) ? undefined : detail.data;
  const loading = busy || list.isFetching || detail.isFetching;
  const controlsDisabled = loading || Boolean(selection ? detail.error : list.error);
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });
  const date = (value: string) => dateFormatter.format(new Date(value));
  const actionId = (id: string) => rowId + "-" + id;

  useEffect(() => {
    if (selection) detailHeading.current?.focus();
  }, [selection]);

  useEffect(() => {
    if (!selection && !loading && returnFocus.current) {
      const target = document.getElementById(returnFocus.current) ?? listHeading.current;
      target?.focus();
      returnFocus.current = undefined;
    }
  }, [selection, loading]);

  const updateFilters = (next: PrivacyFilters) => {
    setFilters(next);
    setCursors([]);
  };
  const saved = (receipt: PrivacyReceipt) => {
    void client.invalidateQueries({ queryKey: operationKeys(scope, "privacy", "list") });
    void client.invalidateQueries({ queryKey: operationKeys(scope, "privacy", "request", receipt.requestId), exact: true });
    setRegistering(false);
    setTransition(undefined);
    setSelection(receipt.requestId);
  };

  if (!allowed) return <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>;

  return (
    <Stack spacing={2} aria-busy={loading}>
      {selection ? <>
        <Stack spacing={1.5} direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
          <Typography component="h3" variant="h6" ref={detailHeading} tabIndex={-1}>
            {t("business:ecommerce.privacy_detail_title")}
          </Typography>
          <CardActions>
            <Button variant="outlined" onClick={() => {
              if (!returnFocus.current) returnFocus.current = rowId;
              setSelection(undefined);
            }}>
              {t("business:ecommerce.privacy_back")}
            </Button>
          </CardActions>
        </Stack>
        <StoreReadFeedback error={detail.error} loading={detail.isLoading} fetching={detail.isFetching} retry={detail.refetch} />
        {request && <>
          <PrivacyCase row={request} date={date} />
          {request.nextAction && <CardActions>
            <Button variant="contained" disabled={controlsDisabled} onClick={() => {
              if (request.nextAction) setTransition({ action: request.nextAction, request });
            }}>
              {t(`business:ecommerce.privacy_action_${request.nextAction}`)}
            </Button>
          </CardActions>}
        </>}
      </> : <>
        <Stack spacing={1.5} direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
          <Typography component="h3" variant="h6" ref={listHeading} tabIndex={-1} id={rowId}>
            {t("business:ecommerce.privacy_requests_title")}
          </Typography>
          {page?.enabled && <CardActions>
            <Button variant="contained" disabled={controlsDisabled} onClick={() => setRegistering(true)}>
              {t("business:ecommerce.privacy_new")}
            </Button>
          </CardActions>}
        </Stack>
        {page && !page.enabled && <Alert severity="info">{t("business:ecommerce.privacy_unavailable")}</Alert>}
        <FieldGrid>
          <SelectSingleInput label={t("business:ecommerce.privacy_kind")} searchable={false} clearable={false}
            value={filters.kind ?? "all"} disabled={loading}
            options={[{ value: "all", label: t("business:ecommerce.privacy_all_kinds") },
              ...privacyKinds.map(value => ({ value, label: t(`business:ecommerce.privacy_kind_${value}`) }))]}
            onChange={value => updateFilters({ ...filters, kind: privacyKinds.find(kind => kind === value) })} />
          <SelectSingleInput label={t("business:ecommerce.privacy_state")} searchable={false} clearable={false}
            value={filters.state ?? "all"} disabled={loading}
            options={[{ value: "all", label: t("business:ecommerce.privacy_all_states") },
              ...privacyStates.map(value => ({ value, label: t(`business:ecommerce.privacy_state_${value}`) }))]}
            onChange={value => updateFilters({ ...filters, state: privacyStates.find(state => state === value) })} />
        </FieldGrid>
        <StoreReadFeedback error={list.error} loading={list.isLoading} fetching={list.isFetching} retry={list.refetch} />
        <TableResults>
          {page && (page.items.length
            ? <PrivacyRecords items={page.items} disabled={controlsDisabled} date={date} actionId={actionId} open={id => {
              returnFocus.current = actionId(id);
              setSelection(id);
            }} />
            : <Alert severity="info">{t("business:ecommerce.privacy_empty")}</Alert>)}
          <CursorControls page={cursors.length + 1} next={Boolean(page?.nextCursor)} busy={controlsDisabled}
            onPrevious={() => setCursors(current => current.slice(0, -1))}
            onNext={() => {
              const next = page?.nextCursor;
              if (next) setCursors(current => [...current, next]);
            }} />
        </TableResults>
      </>}
      {registering && <OpenPrivacyDialog scope={scope} disabled={controlsDisabled || !page?.enabled} onSaved={saved}
        onClose={() => setRegistering(false)} />}
      {transition && <PrivacyTransitionDialog scope={scope} {...transition} disabled={controlsDisabled || !request} onSaved={saved}
        onClose={() => setTransition(undefined)} review={async () => {
          const updated = await detail.refetch();
          return updated.isError ? undefined : updated.data;
        }} />}
    </Stack>
  );
}
