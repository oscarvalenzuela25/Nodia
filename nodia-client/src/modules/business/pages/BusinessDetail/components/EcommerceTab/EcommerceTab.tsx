import { Alert, LinearProgress, Skeleton as Placeholder, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useEcommerceStore } from "./infrastructure/useServices";
import { StorePanel } from "./styles";
import type { EcommerceScope } from "./types";

export default function EcommerceTab(scope: EcommerceScope) {
  const { t } = useTranslation("business");
  const { query, canRead } = useEcommerceStore(scope);
  const accessDenied = isEcommerceAccessError(query.error);
  const showContent = query.isLoading || (query.data !== undefined && !accessDenied);

  return (
    <StorePanel variant="outlined" aria-busy={query.isFetching}>
      <Typography component="h2" variant="h6">
        {t("business:ecommerce.store")}
      </Typography>
      {query.isFetching && !query.isPending && (
        <LinearProgress
          aria-label={t("business:ecommerce.store")}
          sx={{ position: "absolute", top: 0, insetInline: 0 }}
        />
      )}
      {accessDenied ? (
        <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>
      ) : (
        <QueryErrorAlert isError={query.isError} isFetching={!canRead || query.isFetching} onRetry={query.refetch} />
      )}
      {showContent && (
        <Skeleton loading={query.isLoading} fallback={<Placeholder variant="text" width="60%" />}>
          <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {query.data?.store?.displayName ?? t("business:ecommerce.not_configured")}
          </Typography>
        </Skeleton>
      )}
    </StorePanel>
  );
}
