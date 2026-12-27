import type { ReactNode } from "react";
import { Alert, AlertTitle, Box, Button, LinearProgress, Typography } from "@mui/material";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import CatalogLoading from "../../../CatalogLoading";
import { CatalogPagination, CatalogTablePanel } from "../../../catalogStyles";

type Props = {
  scope: "module" | "group";
  mobile: boolean;
  children: ReactNode;
  count: number;
  total?: number;
  page: number;
  pageSize: number;
  pageSizes: number[];
  loading: boolean;
  fetching: boolean;
  disabled: boolean;
  ordering: boolean;
  error?: string;
  onRetry: () => void;
  onCreate: () => void;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
};

export default function ModuleCatalogResults({
  scope, mobile, children, count, total, page, pageSize, pageSizes, loading, fetching,
  disabled, ordering, error, onRetry, onCreate, onPage, onPageSize,
}: Props) {
  const { t } = useTranslation(["modules", "core"]);
  const empty = scope === "group" ? "modules:groups.empty_state" : "modules:empty_state";
  return (
    <CatalogTablePanel aria-busy={fetching || undefined}>
      {fetching && !loading && (
        <LinearProgress sx={{ height: 2, position: "absolute", top: 0, insetInline: 0, zIndex: 4 }} />
      )}
      {error !== undefined && (
        <Alert severity="error" sx={{ my: 1.5 }} action={
          <Button color="inherit" size="small" onClick={onRetry} disabled={fetching} sx={{ minHeight: 44 }}>
            {t("core:retry")}
          </Button>
        }>
          <AlertTitle>{t(scope === "group" ? "modules:groups.load_error" : "modules:error_state.title")}</AlertTitle>
          {error}
        </Alert>
      )}
      <Skeleton loading={loading} fallback={<CatalogLoading mobile={mobile} columns={scope === "group" ? 6 : 7} />}>
        {count > 0 ? children : error === undefined && (
          <Box sx={{ px: { sm: 2 }, py: 3, minHeight: 144 }}>
            <Typography component="p" variant="h6">{t(`${empty}.title`)}</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>{t(`${empty}.description`)}</Typography>
            {!ordering && (
              <Button
                variant="outlined"
                disabled={disabled}
                startIcon={<AddCircleOutlinedIcon />}
                onClick={onCreate}
                sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
              >
                {t(`${empty}.cta`)}
              </Button>
            )}
          </Box>
        )}
      </Skeleton>
      {total !== undefined && (
        <CatalogPagination
          component="div"
          disabled={disabled}
          count={total}
          page={Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1))}
          rowsPerPage={pageSize}
          rowsPerPageOptions={pageSizes}
          onPageChange={(_, newPage) => onPage(newPage)}
          onRowsPerPageChange={(event) => onPageSize(Number(event.target.value))}
          getItemAriaLabel={(type) => t(`modules:pagination.${type}`)}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} ${t("core:pagination.of")} ${count}`}
        />
      )}
    </CatalogTablePanel>
  );
}
