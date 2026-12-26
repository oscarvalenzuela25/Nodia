import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, Checkbox, LinearProgress, Stack, Typography } from "@mui/material";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { visuallyHidden } from "@mui/utils";
import { Skeleton } from "boneyard-js/react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { isShoppingListScopeError, isUncertainListWrite, shoppingListStatus } from "./infrastructure/services";
import type { ShoppingListDetail, ShoppingListItem, ShoppingListSummary } from "./infrastructure/services";
import { invalidateShoppingListWrite, notifyShoppingListError, shoppingListKeys, shoppingListTransport, useHasListScope, useListScopeGuard, useShoppingListDetail } from "./infrastructure/useServices";
import type { ShoppingListScope } from "./infrastructure/useServices";
import { formatListQuantity } from "./listDraft";
import { mergeListMark } from "./listMarks";
import {
  CheckControl, CheckItemText, ChecklistDrawer, CheckRow, DrawerContent, DrawerHeader, DrawerTitle,
} from "./listChecklistStyles";
import { TouchIconButton } from "./styles";

interface ChecklistProps {
  scope: ShoppingListScope;
  selected: ShoppingListSummary;
  onClose: () => void;
}

type RestoreChecklistFocus = (target: HTMLElement | null, afterRead?: HTMLInputElement | null) => void;
type ChecklistRead = { detail: ShoppingListDetail } | { failedAt: number };

export default function ListChecklist({ scope, selected, onClose }: ChecklistProps) {
  const { t } = useTranslation(["business", "core"]);
  const titleId = useId();
  const progressId = useId();
  const active = useHasListScope(scope);
  const detail = useShoppingListDetail(scope, selected.id, true);
  const [accessLost, setAccessLost] = useState(false);
  const [confirmedReads, setConfirmedReads] = useState(0);
  const readGeneration = useRef(0);
  const closeButton = useRef<HTMLButtonElement | null>(null);
  const readError = useRef<HTMLDivElement | null>(null);
  const readFocusTarget = useRef<HTMLElement | null>(null);
  const restoreReadFocus = useRef<RestoreChecklistFocus | undefined>(undefined);
  const focusTicket = useRef(0);
  const visibleDetail = !accessLost && !isShoppingListScopeError(detail.error) ? detail.data : undefined;
  const items = visibleDetail?.items;
  const marked = items?.filter(item => item.checked).length ?? 0;
  const hasReadError = detail.isError || accessLost;
  const title = visibleDetail?.name ?? selected.name;
  const readRetryButton = () => readError.current?.querySelector<HTMLButtonElement>("button:enabled") ?? null;

  const refresh = async (): Promise<ChecklistRead> => {
    const result = await detail.refetch({ cancelRefetch: false });
    if (result.isError || !result.data) return { failedAt: readGeneration.current };
    setAccessLost(false);
    readGeneration.current += 1;
    setConfirmedReads(readGeneration.current);
    return { detail: result.data };
  };

  const captureFocus = (region: HTMLElement | null) => {
    const origin = document.activeElement;
    if (!origin || !region?.contains(origin)) return undefined;
    const ticket = ++focusTicket.current;
    return (target: HTMLElement | null, afterRead?: HTMLInputElement | null) => {
      requestAnimationFrame(() => {
        const current = document.activeElement;
        if (!closeButton.current || ticket !== focusTicket.current ||
            (current !== origin && current !== document.body && current !== closeButton.current.closest("[role=dialog]"))) return;
        if (target?.isConnected && !target.matches(":disabled")) {
          target.focus();
          return;
        }
        const retryButton = readRetryButton();
        if (retryButton && afterRead) readFocusTarget.current = afterRead;
        (retryButton ?? closeButton.current).focus();
      });
    };
  };

  const retryRead = async () => {
    restoreReadFocus.current = captureFocus(readError.current);
    if ("failedAt" in await refresh()) {
      restoreReadFocus.current?.(readRetryButton());
      restoreReadFocus.current = undefined;
    }
  };

  useLayoutEffect(() => {
    if (detail.isFetching || hasReadError || !restoreReadFocus.current) return;
    restoreReadFocus.current(readFocusTarget.current ?? closeButton.current);
    restoreReadFocus.current = undefined;
    readFocusTarget.current = null;
  }, [confirmedReads, detail.isFetching, hasReadError]);

  return <ChecklistDrawer
    anchor="right"
    open
    onClose={onClose}
    slotProps={{ paper: {
      role: "dialog", "aria-modal": true, "aria-labelledby": titleId,
      onFocusCapture: (event: FocusEvent<HTMLElement>) => {
        if (event.target !== event.currentTarget) focusTicket.current += 1;
      },
    } }}
  >
    <DrawerHeader>
      <DrawerTitle>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">{t("business:market_lists.checklist")}</Typography>
          <h2 id={titleId} title={title}>{title}</h2>
        </Box>
        <TouchIconButton ref={closeButton} aria-label={t("core:close")} onClick={onClose} autoFocus>
          <CloseOutlinedIcon />
        </TouchIconButton>
      </DrawerTitle>
      {items && items.length > 0 && <Box sx={{ display: "grid", gap: 0.75 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 0.5 }}>
          <Typography id={progressId} variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }} role="status">
            {t("business:market_lists.marked", { marked, count: items.length })}
          </Typography>
          <Typography variant="caption" color="text.secondary">{t("business:market_lists.auto_save")}</Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={100 * marked / items.length}
          color={marked === items.length ? "success" : "primary"}
          aria-label={t("business:market_lists.checked_progress")}
          aria-describedby={progressId}
          sx={{ height: 4 }}
        />
      </Box>}
    </DrawerHeader>
    <DrawerContent aria-busy={detail.isFetching}>
      {hasReadError && <div ref={readError} data-checklist-read-error>
        <QueryErrorAlert isError isFetching={detail.isFetching} onRetry={retryRead} />
      </div>}
      <Skeleton loading={detail.isLoading} fallback={<Stack aria-hidden="true" sx={{ gap: 1 }}>
        {[0, 1, 2].map(index => <Box key={index} sx={{ height: 48, bgcolor: "action.hover" }} />)}
      </Stack>}>
        {items && (items.length > 0 ? (
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: "none" }}>
              {items.map(item => <ChecklistItem
                key={item.id}
                scope={scope}
                listId={selected.id}
                item={item}
                querying={!active || detail.isFetching}
                confirmedReads={confirmedReads}
                hasReadError={hasReadError}
                refresh={refresh}
                pauseAccess={() => setAccessLost(true)}
                captureFocus={captureFocus}
              />)}
            </Box>
          ) : <Typography color="text.secondary" sx={{ py: 2 }}>
            {t("business:market_lists.empty_items")}
          </Typography>)}
      </Skeleton>
    </DrawerContent>
  </ChecklistDrawer>;
}

type ChecklistItemProps = {
  scope: ShoppingListScope;
  listId: string;
  item: ShoppingListItem;
  querying: boolean;
  confirmedReads: number;
  hasReadError: boolean;
  refresh: () => Promise<ChecklistRead>;
  pauseAccess: () => void;
  captureFocus: (row: HTMLLIElement | null) => RestoreChecklistFocus | undefined;
};

function ChecklistItem({ scope, listId, item, querying, confirmedReads, hasReadError, refresh, pauseAccess, captureFocus }: ChecklistItemProps) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const rowId = useId();
  const nameId = `${rowId}-name`;
  const quantityId = `${rowId}-quantity`;
  const unavailableId = `${rowId}-unavailable`;
  const quantity = formatListQuantity(item.quantity, i18n.resolvedLanguage ?? i18n.language);
  const queryClient = useQueryClient();
  const canUseResult = useListScopeGuard(scope);
  const inFlight = useRef(false);
  const rowElement = useRef<HTMLLIElement | null>(null);
  const checkbox = useRef<HTMLInputElement | null>(null);
  const retryButton = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef<RestoreChecklistFocus | undefined>(undefined);
  const [settled, setSettled] = useState(0);
  const [recovering, setRecovering] = useState(false);
  const [retryIntent, setRetry] = useState<{ checked: boolean; failedReadAt?: number }>();
  const waitingForRead = retryIntent?.failedReadAt !== undefined && confirmedReads <= retryIntent.failedReadAt;
  const retry = retryIntent && (waitingForRead || retryIntent.checked !== item.checked) ? retryIntent : undefined;
  const mark = useMutation({
    retry: false,
    mutationFn: (payload: { checked: boolean; check_version: number }) =>
      shoppingListTransport(scope).updateListCheck(scope.businessId, listId, item.id, payload),
  });

  const recheck = async (wanted: boolean) => {
    setRecovering(true);
    try {
      const read = await refresh();
      if (canUseResult()) {
        if ("failedAt" in read) {
          setRetry({ checked: wanted, failedReadAt: read.failedAt });
        } else {
          const row = read.detail.items.find(entry => entry.id === item.id);
          setRetry(row && row.checked !== wanted ? { checked: wanted } : undefined);
        }
      }
    } finally {
      if (canUseResult()) setRecovering(false);
    }
  };

  const save = async (checked: boolean) => {
    if (!canUseResult() || inFlight.current || querying || mark.isPending || recovering) return;
    inFlight.current = true;
    restoreFocus.current = captureFocus(rowElement.current);
    try {
      if (retry && waitingForRead) {
        await recheck(retry.checked);
        return;
      }
      setRetry(undefined);
      if (checked === item.checked) return;
      const result = await mark.mutateAsync({ check_version: item.check_version, checked });
      if (!canUseResult()) return;
      queryClient.setQueryData<ShoppingListDetail>(shoppingListKeys.detail(scope, listId), old => old && ({
        ...old, items: old.items.map(entry => mergeListMark(entry, result)),
      }));
      if (scope.demo) invalidateShoppingListWrite(queryClient, scope, listId);
      sileo.success({ title: t("business:market_lists.check_saved") });
    } catch (error) {
      if (!canUseResult()) return;
      notifyShoppingListError(scope, error);
      const status = shoppingListStatus(error);
      if (status === 401 || status === 403) {
        pauseAccess();
        void queryClient.invalidateQueries({ queryKey: shoppingListKeys.list(scope) });
        void refresh();
      } else if (status === 409 || status === 404 || isUncertainListWrite(error)) {
        await recheck(checked);
      } else {
        setRetry({ checked });
      }
    } finally {
      inFlight.current = false;
      if (canUseResult()) setSettled(previous => previous + 1);
    }
  };

  const busy = mark.isPending || recovering;
  useLayoutEffect(() => {
    if (busy || querying || inFlight.current || !restoreFocus.current) return;
    // The failed read can reach the row before the query observer publishes the shared alert.
    if (waitingForRead && !hasReadError) return;
    restoreFocus.current(checkbox.current?.disabled ? retryButton.current : checkbox.current, checkbox.current);
    restoreFocus.current = undefined;
  }, [busy, querying, settled, waitingForRead, hasReadError]);
  useLayoutEffect(() => () => { restoreFocus.current?.(null); }, []);

  return <CheckRow ref={rowElement}>
    <CheckControl
      disableTypography
      control={<Checkbox
        checked={item.checked}
        color="success"
        disabled={busy || querying || waitingForRead}
        onChange={(_, checked) => { void save(checked); }}
        slotProps={{ input: {
          ref: checkbox,
          "aria-labelledby": nameId,
          "aria-describedby": item.available ? quantityId : `${quantityId} ${unavailableId}`,
        } }}
        sx={{ minWidth: 44, minHeight: 44, flexShrink: 0 }}
      />}
      label={<CheckItemText>
        <Box component="span" sx={{ display: "grid", minWidth: 0 }}>
          <Typography id={nameId} component="span" variant="body2" sx={{ fontWeight: 600, textDecoration: item.checked ? "line-through" : "none" }}>
            {item.name}
          </Typography>
          {!item.available && <Typography id={unavailableId} component="span" variant="caption" color="text.secondary">
            {t("business:market_lists.unavailable")}
          </Typography>}
        </Box>
        <Typography component="span" variant="body2" aria-hidden="true" className="checklist-quantity" sx={{ color: "text.secondary" }}>
          × {quantity}
        </Typography>
        <Box component="span" id={quantityId} sx={visuallyHidden}>
          {t("business:market_lists.checked_quantity", { quantity })}
        </Box>
      </CheckItemText>}
    />
    {busy && <Typography variant="caption" role="status" sx={{ display: "block", mt: 0.5, px: 1, color: "text.secondary" }}>
      {t(recovering ? "business:market_lists.reconciling_check" : "business:market_lists.saving_check")}
    </Typography>}
    {retry && !busy && <Alert severity="warning" sx={{ mb: 1, flexWrap: "wrap", "& .MuiAlert-message": { flex: "1 1 140px" } }}
      action={waitingForRead && hasReadError ? undefined : (
        <Button ref={retryButton} color="inherit" variant="outlined" size="small" disabled={querying} onClick={() => void save(retry.checked)}
          sx={{ minHeight: 44 }}>
          {t("core:retry")}
        </Button>
      )}>{t(waitingForRead ? "business:market_lists.check_needs_read" : "business:market_lists.check_retry")}</Alert>}
  </CheckRow>;
}
