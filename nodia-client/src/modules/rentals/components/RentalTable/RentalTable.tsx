import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import AddCircleOutlined from "@mui/icons-material/AddCircleOutlined";
import { Skeleton } from "boneyard-js/react";
import InputSearch from "../../../../components/inputs/InputSearch";
import { RecordCardSkeleton, TableSkeleton } from "../../../../components/skeletons";
import { TableToolbar } from "../../../../components/TableToolbar";
import type { RentalPageMeta } from "../../types";
import {
  CreateButton,
  RowActionsCell,
  ResponsivePagination,
  ScrollContainer,
  TableHeading,
  TablePanel,
} from "./styles";

export type RentalColumn<T> = {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
};
export type RentalRowAction = {
  key: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
};
export type RentalTableProps<T extends { id: string }> = {
  rows: T[];
  columns: RentalColumn<T>[];
  meta?: RentalPageMeta;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  query: {
    isLoading: boolean;
    isFetching: boolean;
    isError: boolean;
    error?: unknown;
    refetch: () => unknown;
  };
  search?: string;
  onSearchChange?: (search: string) => void;
  filters?: ReactNode;
  toolbarActions?: ReactNode;
  onCreate?: () => void;
  actions?: (row: T, cardLayout: boolean) => RentalRowAction[];
  rowActionName?: (row: T) => string;
  busy?: boolean;
  children?: ReactNode;
  title?: string;
  hideTitle?: boolean;
  createLabel?: string;
  renderMobileRow?: (
    row: T,
    busy: boolean,
    actions: RentalRowAction[],
    trigger?: ReactNode,
  ) => ReactNode;
  renderCardRow?: (row: T, busy: boolean) => ReactNode;
};
export default function RentalTable<T extends { id: string }>({
  rows,
  columns,
  meta,
  page,
  limit,
  onPageChange,
  onLimitChange,
  query,
  search,
  onSearchChange,
  filters,
  toolbarActions,
  onCreate,
  actions,
  rowActionName,
  busy: externalBusy,
  children,
  title,
  hideTitle,
  renderMobileRow,
  renderCardRow,
  createLabel,
}: RentalTableProps<T>) {
  const { t } = useTranslation();
  const menuId = useId();
  const results = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const showCards =
    Boolean(renderCardRow) || (isMobile && Boolean(renderMobileRow));
  const [menu, setMenu] = useState<{
    anchor: HTMLButtonElement;
    id: string;
    cards: boolean;
  } | null>(null);
  const [returnAction, setReturnAction] = useState<string | null>(null);
  const busy = Boolean(externalBusy || query.isLoading || query.isFetching);
  useEffect(() => {
    if (!meta || query.isLoading || query.isFetching || query.isError) return;
    const last = Math.max(1, meta.total_pages);
    let active = true;
    if (page > last)
      queueMicrotask(() => {
        if (active) onPageChange(last);
      });
    return () => {
      active = false;
    };
  }, [
    meta,
    page,
    query.isLoading,
    query.isFetching,
    query.isError,
    onPageChange,
  ]);
  const row = menu ? rows.find((item) => item.id === menu.id) : undefined;
  const actionId = (id: string) => `${menuId}-actions-${id}`;
  if (menu && (menu.cards !== showCards || !row)) {
    setMenu(null);
    setReturnAction(actionId(menu.id));
  }
  const restoreMenuFocus = () => {
    const fallback = results.current;
    if (!returnAction || !fallback) return;
    const doc = fallback.ownerDocument;
    const focused = doc.activeElement;
    if (focused === doc.body || focused?.closest('[role="menu"]')) {
      const action = doc.getElementById(returnAction);
      (action instanceof HTMLButtonElement && !action.disabled ? action : fallback).focus();
    }
    setReturnAction(null);
  };
  const renderActionsTrigger = (item: T) => (
    <IconButton
      id={actionId(item.id)}
      sx={{ width: 44, height: 44 }}
      aria-label={showCards && rowActionName
        ? t("layout:mobile_cards.actions", { name: rowActionName(item) })
        : t("rental:row_actions", { id: item.id })}
      aria-haspopup="menu"
      aria-expanded={menu?.id === item.id ? true : undefined}
      aria-controls={menu?.id === item.id ? menuId : undefined}
      disabled={busy}
      onClick={(event) => setMenu({
        anchor: event.currentTarget,
        id: item.id,
        cards: showCards,
      })}
    >
      <MoreVertOutlined />
    </IconButton>
  );
  const colspan = columns.length + (actions ? 1 : 0);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <TableToolbar
        title={title && !hideTitle ? <TableHeading>{title}</TableHeading> : undefined}
        filter={filters}
        search={onSearchChange && (
          <InputSearch
            value={search ?? ""}
            onChange={onSearchChange}
            placeholder={t("rental:search")}
            disabled={busy}
            fullWidth
          />
        )}
        actions={(onCreate || toolbarActions) && (
          <>
            {toolbarActions}
            {onCreate && (
              <CreateButton
                variant="contained"
                startIcon={<AddCircleOutlined />}
                disabled={busy}
                onClick={onCreate}
              >
                {createLabel ?? t("rental:create")}
              </CreateButton>
            )}
          </>
        )}
      />
      {children}
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              disabled={busy}
              onClick={() => void query.refetch()}
            >
              {t("rental:retry")}
            </Button>
          }
        >
          {t("rental:load_error")}
        </Alert>
      )}
      <TablePanel
        aria-busy={query.isFetching || query.isLoading || undefined}
        sx={
          showCards
            ? { border: 0, boxShadow: "none", bgcolor: "transparent" }
            : undefined
        }
      >
        {busy && !query.isLoading && (
          <LinearProgress
            sx={{ position: "absolute", top: 0, left: 0, right: 0, height: 2 }}
          />
        )}
        <Skeleton
          loading={query.isLoading}
          fallback={showCards ? <RecordCardSkeleton twoColumnsOnDesktop={Boolean(renderCardRow)} /> : (
            <Box aria-hidden="true">
              <TableSkeleton
                columns={[
                  ...columns.map(({ label, align }) => ({ header: label, align })),
                  ...(actions ? [{ header: t("rental:actions"), align: "right" as const, width: 80 }] : []),
                ]}
                rows={4}
              />
            </Box>
          )}
        >
          {showCards ? (
            <Box
              ref={results}
              role={rows.length ? "list" : "group"}
              aria-label={title ?? t("rental:records")}
              tabIndex={-1}
              sx={{
                display: "grid",
                gap: 2,
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
                gridTemplateColumns: renderCardRow
                  ? { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }
                  : undefined,
              }}
            >
              {rows.map((item) => (
                <Box role="listitem" key={item.id} sx={{ minWidth: 0 }}>
                  {renderCardRow
                    ? renderCardRow(item, busy)
                    : renderMobileRow?.(
                        item,
                        busy,
                        actions?.(item, true) ?? [],
                        rowActionName && actions ? renderActionsTrigger(item) : undefined,
                      )}
                </Box>
              ))}
              {!query.isLoading && !rows.length && (
                <Typography sx={{ gridColumn: "1 / -1", py: 6, textAlign: "center" }}>
                  {t(query.isError ? "rental:load_error" : "rental:empty")}
                </Typography>
              )}
            </Box>
          ) : (
            <ScrollContainer
              ref={results}
              tabIndex={0}
              role="region"
              aria-label={title ?? t("rental:records")}
            >
              <Table
                sx={{ minWidth: 650, fontVariantNumeric: "tabular-nums" }}
                aria-label={title ?? t("rental:records")}
              >
                <TableHead>
                  <TableRow>
                    {columns.map((column) => (
                      <TableCell key={column.key} align={column.align}>
                        {column.label}
                      </TableCell>
                    ))}
                    {actions && (
                      <RowActionsCell align="right">{t("rental:actions")}</RowActionsCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((item) => (
                    <TableRow key={item.id}>
                      {columns.map((column) => (
                        <TableCell key={column.key} align={column.align}>
                          {column.render(item)}
                        </TableCell>
                      ))}
                      {actions && (
                        <RowActionsCell align="right">
                          {renderActionsTrigger(item)}
                        </RowActionsCell>
                      )}
                    </TableRow>
                  ))}
                  {!query.isLoading && !rows.length && (
                    <TableRow>
                      <TableCell
                        colSpan={colspan}
                        sx={{ py: 6, textAlign: "center" }}
                      >
                        <Typography>
                          {query.isError
                            ? t("rental:load_error")
                            : t("rental:empty")}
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
          sx={
            showCards
              ? { mt: 2, bgcolor: theme.editorial ? "transparent" : "background.paper", borderRadius: theme.editorial ? 0 : 2 }
              : undefined
          }
          component="div"
          count={meta?.total_items ?? 0}
          page={Math.max(0, page - 1)}
          rowsPerPage={limit}
          rowsPerPageOptions={[10, 20, 50, 100]}
          onPageChange={(_, next) => {
            if (!busy) onPageChange(next + 1);
          }}
          onRowsPerPageChange={(event) => {
            if (!busy) onLimitChange(Number(event.target.value));
          }}
          labelRowsPerPage={t("rental:rows_per_page")}
          labelDisplayedRows={({ from, to, count }) =>
            t("rental:pagination", { from, to, count })
          }
          disabled={busy}
          getItemAriaLabel={(type) =>
            t(type === "previous" ? "rental:previous_page" : "rental:next_page")
          }
          slotProps={{
            actions: {
              previousButton: { disabled: busy || page <= 1 },
              nextButton: {
                disabled: busy || page >= (meta?.total_pages ?? 1),
              },
            },
          }}
        />
      </TablePanel>
      <Menu
        id={menuId}
        anchorEl={menu?.anchor}
        open={Boolean(menu && row)}
        onClose={() => setMenu(null)}
        slotProps={{ transition: { onExited: restoreMenuFocus } }}
      >
        {row &&
          actions?.(row, showCards).map((action) => (
            <MenuItem
              sx={{ minHeight: 44 }}
              key={action.key}
              disabled={busy || action.disabled}
              onClick={() => {
                if (busy || action.disabled) return;
                setMenu(null);
                action.onClick();
              }}
            >
              {action.label}
            </MenuItem>
          ))}
      </Menu>
    </Box>
  );
}
