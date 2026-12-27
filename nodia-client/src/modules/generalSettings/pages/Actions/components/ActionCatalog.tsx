import type { ChangeEvent, MouseEvent } from "react";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { Skeleton } from "boneyard-js/react";
import CatalogLoading from "../../../CatalogLoading";
import { useTranslation } from "react-i18next";
import MobileRecordCard from "../../../../../components/MobileRecordCard/MobileRecordCard";
import { CatalogTablePanel, CatalogTableScroll } from "../../../catalogStyles";
import { ActionTable, ListPagination } from "../styles";

import { actionMenuId, actionTriggerId } from "../actionDomIds";
import type { ActionScope } from "../types";

export type ActionRecord<T> = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  value: T;
};

type ActionCatalogProps<T> = {
  scope: ActionScope;
  rows: ActionRecord<T>[];
  mobile: boolean;
  headingId: string;
  busy: boolean;
  loading: boolean;
  fetching: boolean;
  errorMessage?: string;
  total?: number;
  page: number;
  pageSize: number;
  menuAnchor: HTMLButtonElement | null;
  onPageChange: (event: unknown, page: number) => void;
  onPageSizeChange: (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  onRetry: () => void;
  onCreate: (event: MouseEvent<HTMLButtonElement>) => void;
  onEdit: (record: T) => void;
  onToggle: (record: T) => void;
  onDelete: (record: T) => void;
  onCopy: (id: string) => void;
  onMenu: (event: MouseEvent<HTMLButtonElement>, record: T) => void;
};

export default function ActionCatalog<T>({
  scope,
  rows,
  mobile,
  headingId,
  busy,
  loading,
  fetching,
  errorMessage,
  total,
  page,
  pageSize,
  menuAnchor,
  onPageChange,
  onPageSizeChange,
  onRetry,
  onCreate,
  onEdit,
  onToggle,
  onDelete,
  onCopy,
  onMenu,
}: ActionCatalogProps<T>) {
  const { t } = useTranslation(["actions", "core"]);
  const status = (active: boolean) => (
    <Chip
      size="small"
      variant="outlined"
      icon={active ? <CheckCircleOutlineOutlinedIcon /> : <BlockOutlinedIcon />}
      label={t(active ? "actions:status.active" : "actions:status.inactive")}
      sx={{
        borderRadius: 0,
        color: "text.primary",
        width: "max-content",
        maxWidth: "none",
        "& .MuiChip-icon": { fontSize: 14, color: "inherit" },
        "& .MuiChip-label": { px: 0.75 },
      }}
    />
  );
  return (
    <CatalogTablePanel aria-busy={fetching || undefined}>
      {fetching && !loading && (
        <LinearProgress
          sx={{ height: 2, position: "absolute", insetInline: 0, top: 0 }}
        />
      )}
      {errorMessage !== undefined && (
        <Alert
          severity="error"
          sx={{ my: 1.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={onRetry}
              disabled={busy}
              sx={{ minHeight: 44 }}
            >
              {t("core:retry")}
            </Button>
          }
        >
          <AlertTitle>{t("actions:error_state.title")}</AlertTitle>
          {errorMessage}
        </Alert>
      )}
      <Skeleton loading={loading} fallback={<CatalogLoading mobile={mobile} columns={6} minTableWidth={800} />}>
        {rows.length === 0 ? (
          errorMessage === undefined && (
            <Box sx={{ px: { sm: 2 }, py: 3, minHeight: 152 }}>
              <Typography component="p" variant="h6">
                {t("actions:empty_state.title")}
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                {t("actions:empty_state.description")}
              </Typography>
              <Button
                variant="outlined"
                sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                disabled={busy}
                onClick={onCreate}
                startIcon={<AddCircleOutlinedIcon />}
              >
                {t("actions:empty_state.cta")}
              </Button>
            </Box>
          )
        ) : mobile ? (
          <Box
            role="list"
            aria-labelledby={headingId}
            sx={{ display: "grid", gap: 1.5, py: 1.5 }}
          >
            {rows.map((row) => (
              <Box role="listitem" key={row.id}>
                <MobileRecordCard
                  title={row.name}
                  actionsTriggerId={actionTriggerId(scope, row.id)}
                  disabled={busy}
                  status={status(row.isActive)}
                  fields={[
                    { key: "id", label: t("actions:table.id"), value: row.id },
                    {
                      key: "key",
                      label: t("actions:table.key"),
                      value: row.key,
                    },
                    {
                      key: "description",
                      label: t("actions:table.description"),
                      value: row.description || t("actions:empty_value"),
                      fullWidth: true,
                    },
                  ]}
                  sx={{ "& .MuiButton-root": { borderRadius: 0 } }}
                  primaryAction={{
                    key: "edit",
                    label: t("actions:actions_menu.update"),
                    icon: <EditOutlinedIcon />,
                    onClick: () => onEdit(row.value),
                  }}
                  actions={[
                    {
                      key: "toggle",
                      label: t(
                        row.isActive
                          ? "actions:deactivate"
                          : "actions:activate",
                      ),
                      icon: row.isActive ? (
                        <BlockOutlinedIcon />
                      ) : (
                        <CheckCircleOutlineOutlinedIcon />
                      ),
                      onClick: () => onToggle(row.value),
                    },
                    {
                      key: "copy",
                      label: t("actions:copy"),
                      icon: <ContentCopyIcon />,
                      onClick: () => onCopy(row.id),
                    },
                    {
                      key: "delete",
                      label: t("actions:delete"),
                      color: "error",
                      icon: <DeleteOutlinedIcon />,
                      onClick: () => onDelete(row.value),
                    },
                  ]}
                />
              </Box>
            ))}
          </Box>
        ) : (
          <CatalogTableScroll
            role="region"
            aria-labelledby={headingId}
            tabIndex={0}
          >
            <ActionTable size="small" aria-labelledby={headingId}>
              <colgroup>
                <col style={{ width: 196 }} />
                <col style={{ width: "17%" }} />
                <col style={{ width: "17%" }} />
                <col />
                <col style={{ width: 104 }} />
                <col style={{ width: 76 }} />
              </colgroup>
              <TableHead>
                <TableRow>
                  <TableCell scope="col">{t("actions:table.id")}</TableCell>
                  <TableCell scope="col">{t("actions:table.name")}</TableCell>
                  <TableCell scope="col">{t("actions:table.key")}</TableCell>
                  <TableCell scope="col">
                    {t("actions:table.description")}
                  </TableCell>
                  <TableCell scope="col">{t("actions:table.active")}</TableCell>
                  <TableCell scope="col" align="center">
                    {t("actions:table.actions")}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const id = actionTriggerId(scope, row.id);
                  const menuOpen = menuAnchor?.id === id;
                  return (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            minHeight: 44,
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              minWidth: 0,
                              fontFamily: "monospace",
                              fontSize: "0.75rem",
                            }}
                          >
                            {row.id}
                          </Box>
                          <IconButton
                            aria-label={t("actions:copy")}
                            onClick={() => onCopy(row.id)}
                            disabled={busy}
                            sx={{ width: 44, height: 44, flexShrink: 0 }}
                          >
                            <ContentCopyIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </TableCell>
                      <TableCell
                        component="th"
                        scope="row"
                        sx={{ fontWeight: 600 }}
                      >
                        {row.name}
                      </TableCell>
                      <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>
                        {row.key}
                      </TableCell>
                      <TableCell>
                        {row.description || t("actions:empty_value")}
                      </TableCell>
                      <TableCell>{status(row.isActive)}</TableCell>
                      <TableCell align="center" sx={{ px: 0 }}>
                        <IconButton
                          id={id}
                          aria-label={t("actions:table.actions")}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          aria-controls={
                            menuOpen ? actionMenuId(scope) : undefined
                          }
                          onClick={(event) => onMenu(event, row.value)}
                          disabled={busy}
                          sx={{ width: 44, height: 44 }}
                        >
                          <MoreVertIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </ActionTable>
          </CatalogTableScroll>
        )}
      </Skeleton>
      {total !== undefined && (
        <ListPagination
          disabled={busy}
          getItemAriaLabel={(type) => t("actions:pagination." + type)}
          component="div"
          count={total}
          page={Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1))}
          onPageChange={onPageChange}
          rowsPerPage={pageSize}
          onRowsPerPageChange={onPageSizeChange}
          rowsPerPageOptions={[5, 10, 25, 50]}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          labelDisplayedRows={({ from, to, count }) =>
            from + "–" + to + " " + t("core:pagination.of") + " " + count
          }
        />
      )}
    </CatalogTablePanel>
  );
}
