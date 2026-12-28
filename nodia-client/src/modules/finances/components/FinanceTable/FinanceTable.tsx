import { Fragment, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import MoreVertOutlinedIcon from "@mui/icons-material/MoreVertOutlined";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { Skeleton } from "boneyard-js/react";
import { RecordCardSkeleton, TableSkeleton } from "../../../../components/skeletons";
import InputSearch from "../../../../components/inputs/InputSearch";
import { TableToolbar } from "../../../../components/TableToolbar";
import type { FinancePage } from "../../types";
import {
  ScrollContainer,
  TableHeading,
  TablePanel,
  ResponsivePagination,
  CreateButton,
} from "./styles";

export interface FinanceColumn<T> {
  key: string;
  labelKey: string;
  align?: "left" | "right" | "center";
  render: (record: T) => ReactNode;
}

export interface FinanceRowActions {
  onEdit: () => void;
  onToggle: () => void;
  onDelete?: () => void;
  onPayment?: () => void;
  paymentDisabled: boolean;
  disabled: boolean;
  trigger?: ReactNode;
  paymentAction?: ReactNode;
}

export interface FinanceTableProps<
  T extends { id: string; name: string; is_active: boolean },
> {
  rows: T[];
  columns: FinanceColumn<T>[];
  search: string;
  onSearchChange: (search: string) => void;
  onCreate: () => void;
  createLabelKey?: string;
  onEdit: (record: T) => void;
  onToggle: (record: T) => void;
  onDelete?: (record: T) => void;
  renderMobileRow?: (record: T, actions: FinanceRowActions) => ReactNode;
  onPayment?: (record: T) => void;
  onViewHistory?: (record: T) => void;
  canPay?: (record: T) => boolean;
  meta?: FinancePage<T>["meta"];
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  errorKey?: string;
  onRetry: () => void;
  disabled?: boolean;
  titleKey?: string;
  headingAction?: ReactNode;
  layerOpen?: boolean;
  filters?: ReactNode;
}

const FinanceTable = <
  T extends { id: string; name: string; is_active: boolean },
>({
  rows,
  columns,
  search,
  onSearchChange,
  onCreate,
  createLabelKey = "finance:create",
  onEdit,
  onToggle,
  onDelete,
  renderMobileRow,
  onPayment,
  onViewHistory,
  canPay,
  meta,
  page,
  limit,
  onPageChange,
  onLimitChange,
  isLoading = false,
  isFetching = false,
  isError = false,
  errorKey = "finance:load_error",
  onRetry,
  disabled = false,
  titleKey,
  headingAction,
  layerOpen,
  filters,
}: FinanceTableProps<T>) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const headingId = useId();
  const menuId = useId();
  const results = useRef<HTMLDivElement>(null);
  const restore = useRef<{ target?: string; waitForLayer?: boolean } | null>(null);
  const [action, setAction] = useState<{
    anchor: HTMLButtonElement;
    record: T;
    mobile: boolean;
  } | null>(null);
  const [menuReturn, setMenuReturn] = useState<string | null>(null);
  const busy = disabled || isLoading || isFetching;
  const cardLayout = mobile && Boolean(renderMobileRow);
  const idForAction = (record: T, key: string) => `${headingId}-${key}-${record.id}`;
  if (action && action.mobile !== cardLayout) {
    setMenuReturn(idForAction(action.record, "actions"));
    setAction(null);
  }
  useEffect(() => {
    if (busy || !restore.current || (restore.current.waitForLayer && layerOpen)) return;
    const frame = requestAnimationFrame(() => {
      const fallback = results.current;
      const returnTo = restore.current;
      if (!fallback || !returnTo) return;
      const target = returnTo.target && fallback.ownerDocument.getElementById(returnTo.target);
      const focused = fallback.ownerDocument.activeElement;
      if (focused === fallback.ownerDocument.body || focused?.closest("[role='dialog']"))
        (target instanceof HTMLButtonElement && !target.disabled ? target : fallback).focus();
      restore.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, isError, page, limit, layerOpen]);
  const closeMenu = () => setAction(null);
  const restoreMenu = () => {
    const fallback = results.current;
    if (!menuReturn || !fallback) return;
    const { ownerDocument } = fallback;
    const focused = ownerDocument.activeElement;
    if (focused === ownerDocument.body || focused?.closest("[role='menu']")) {
      const replacement = ownerDocument.getElementById(menuReturn);
      (replacement instanceof HTMLButtonElement && !replacement.disabled ? replacement : fallback).focus();
    }
    setMenuReturn(null);
  };
  const perform = (callback: (record: T) => void) => {
    if (!action || busy) return;
    if (layerOpen !== undefined) restore.current = { target: action.anchor.id, waitForLayer: true };
    callback(action.record);
    closeMenu();
  };
  const paymentInline = columns.some((column) => column.key === "remaining");
  const hasPaymentColumn = paymentInline && Boolean(onPayment);
  const registerPayment = (record: T) => {
    if (layerOpen !== undefined) restore.current = { target: idForAction(record, "payment"), waitForLayer: true };
    onPayment?.(record);
  };
  const paymentButton = (record: T) => (
    <Button
      id={idForAction(record, "payment")}
      type="button"
      variant="outlined"
      disabled={busy || Boolean(canPay && !canPay(record))}
      onClick={() => registerPayment(record)}
      sx={{
        minHeight: 44,
        mt: cardLayout ? 0.5 : undefined,
        whiteSpace: "nowrap",
        width: cardLayout ? "100%" : undefined,
      }}
    >
      {t("finance:register_payment")}
    </Button>
  );
  const trigger = (record: T) => (
    <IconButton
      id={idForAction(record, "actions")}
      color="primary"
      disabled={busy}
      aria-label={t("finance:row_actions", { name: record.name })}
      aria-haspopup="menu"
      aria-controls={action?.record.id === record.id ? menuId : undefined}
      aria-expanded={action?.record.id === record.id ? true : undefined}
      onClick={(event) => setAction({ anchor: event.currentTarget, record, mobile: cardLayout })}
      sx={{ width: 44, height: 44 }}
    >
      <MoreVertOutlinedIcon fontSize="small" />
    </IconButton>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <TableToolbar
        title={titleKey && (
          <TableHeading>
            <Typography id={headingId} component="h2" variant="h6" sx={{ fontFamily: "var(--nodia-editorial-display)", fontWeight: 600 }}>
              {t(titleKey)}
            </Typography>
            {headingAction}
          </TableHeading>
        )}
        filter={filters}
        search={
          <InputSearch
            value={search}
            onChange={onSearchChange}
            placeholder={t("finance:search")}
            disabled={busy}
            fullWidth
          />
        }
        actions={
          <CreateButton
            variant="contained"
            color="primary"
            startIcon={<AddCircleOutlinedIcon />}
            id={`${headingId}-create`}
            onClick={() => {
              if (layerOpen !== undefined) restore.current = { target: `${headingId}-create`, waitForLayer: true };
              onCreate();
            }}
            disabled={busy}
          >
            {t(createLabelKey)}
          </CreateButton>
        }
      />
      {isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" variant="outlined" disabled={busy} onClick={() => {
              restore.current = {};
              onRetry();
            }}>
              {t("finance:retry")}
            </Button>
          }
        >
          {t(errorKey)}
        </Alert>
      )}
      <TablePanel
        ref={results}
        aria-busy={isFetching || isLoading || undefined}
        data-card-layout={cardLayout ? "" : undefined}
        tabIndex={-1}
        role="group"
        aria-label={t(titleKey ?? "finance:records")}
      >
        {isFetching && !isLoading && (
          <LinearProgress
            sx={{ position: "absolute", top: 0, left: 0, right: 0, height: 2 }}
          />
        )}
        <Skeleton
          loading={isLoading}
          fallback={cardLayout ? <RecordCardSkeleton /> : (
            <Box aria-hidden="true">
              <TableSkeleton
                columns={[
                  ...columns.flatMap((column) => {
                    const placeholder = { header: t(column.labelKey), align: column.align };
                    return hasPaymentColumn && column.key === "remaining"
                      ? [placeholder, { header: t("finance:payment"), align: "center" as const }]
                      : [placeholder];
                  }),
                  { header: t("finance:actions"), align: "right", width: 80 },
                ]}
              />
            </Box>
          )}
        >
          {mobile && renderMobileRow ? (
            <Box sx={{ display: "grid", gap: 2 }}>
              {rows.map((record) => (
                <Box key={record.id} sx={{ minWidth: 0 }}>
                  {renderMobileRow(record, {
                    onEdit: () => onEdit(record),
                    onToggle: () => onToggle(record),
                    onDelete: onDelete ? () => onDelete(record) : undefined,
                    onPayment: onPayment && !paymentInline ? () => onPayment(record) : undefined,
                    paymentDisabled: Boolean(canPay && !canPay(record)),
                    disabled: busy,
                    trigger: trigger(record),
                    paymentAction: paymentInline && onPayment ? paymentButton(record) : undefined,
                  })}
                </Box>
              ))}
              {!isLoading && !isError && rows.length === 0 && (
                <Typography
                  color="text.secondary"
                  sx={{ py: 4, textAlign: "center" }}
                >
                  {t("finance:empty_records")}
                </Typography>
              )}
            </Box>
          ) : (
            <ScrollContainer
              tabIndex={0}
              role="region"
              aria-labelledby={titleKey ? headingId : undefined}
              aria-label={titleKey ? undefined : t("finance:records")}
            >
              <Table
                sx={{ minWidth: 650 }}
                aria-label={t(titleKey ?? "finance:records")}
              >
                <TableHead>
                  <TableRow>
                    {columns.map((column) => (
                      <Fragment key={column.key}>
                        <TableCell align={column.align}>{t(column.labelKey)}</TableCell>
                        {hasPaymentColumn && column.key === "remaining" && (
                          <TableCell align="center">{t("finance:payment")}</TableCell>
                        )}
                      </Fragment>
                    ))}
                    <TableCell align="right" data-finance-actions>{t("finance:actions")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((record) => (
                    <TableRow key={record.id} hover>
                      {columns.map((column) => (
                        <Fragment key={column.key}>
                          <TableCell align={column.align}
                            component={column.key === "name" ? "th" : "td"}
                            scope={column.key === "name" ? "row" : undefined}>
                            {column.render(record)}
                          </TableCell>
                          {hasPaymentColumn && column.key === "remaining" && (
                            <TableCell align="center">{paymentButton(record)}</TableCell>
                          )}
                        </Fragment>
                      ))}
                      <TableCell align="right" data-finance-actions>
                        {trigger(record)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!isLoading && !isError && rows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length + 1 + Number(hasPaymentColumn)}
                        align="center"
                        sx={{ py: 6 }}
                      >
                        <Typography color="text.secondary">
                          {t("finance:empty_records")}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollContainer>
          )}
        </Skeleton>
        <ResponsivePagination
          sx={cardLayout ? { bgcolor: "transparent" } : undefined}
          component="div"
          count={meta?.total_items ?? 0}
          page={Math.max(
            0,
            Math.min(page - 1, Math.ceil((meta?.total_items ?? 0) / limit) - 1),
          )}
          rowsPerPage={limit}
          rowsPerPageOptions={[5, 10, 25, 50, 100]}
          onPageChange={(_, next) => {
            restore.current = {};
            onPageChange(next + 1);
          }}
          onRowsPerPageChange={(event) => {
            restore.current = {};
            onLimitChange(Number(event.target.value));
          }}
          disabled={busy}
          labelRowsPerPage={t("finance:rows_per_page")}
          getItemAriaLabel={(type) => t(`finance:pagination_${type}`)}
          labelDisplayedRows={({ from, to, count }) =>
            t("finance:pagination", { from, to, count })
          }
        />
      </TablePanel>
      <Menu
        id={menuId}
        anchorEl={action?.anchor ?? null}
        open={Boolean(action)}
        onClose={closeMenu}
        slotProps={{ transition: { onExited: restoreMenu } }}
      >
        <MenuItem disabled={busy} onClick={() => perform(onEdit)}>
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("finance:update")} />
        </MenuItem>
        <MenuItem disabled={busy} onClick={() => perform(onToggle)}>
          <ListItemIcon>
            {action?.record.is_active ? (
              <BlockOutlinedIcon fontSize="small" color="error" />
            ) : (
              <CheckCircleOutlineOutlinedIcon
                fontSize="small"
                color="success"
              />
            )}
          </ListItemIcon>
          <ListItemText
            primary={t(
              action?.record.is_active
                ? "finance:deactivate"
                : "finance:activate",
            )}
          />
        </MenuItem>
        {onViewHistory && (
          <MenuItem disabled={busy} onClick={() => perform(onViewHistory)}>
            <ListItemIcon>
              <HistoryOutlinedIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText primary={t("finance:movement_history")} />
          </MenuItem>
        )}
        {onPayment && !paymentInline && (
          <MenuItem
            disabled={
              busy || !action || Boolean(canPay && !canPay(action.record))
            }
            onClick={() => perform(onPayment)}
          >
            <ListItemIcon>
              <PaymentsOutlinedIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText primary={t("finance:register_payment")} />
          </MenuItem>
        )}
        {onDelete && (
          <MenuItem disabled={busy} onClick={() => perform(onDelete)}>
            <ListItemIcon>
              <DeleteOutlineIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText primary={t("finance:delete")} />
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default FinanceTable;
