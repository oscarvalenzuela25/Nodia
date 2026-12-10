import { Alert, LinearProgress, Skeleton as Placeholder, Stack } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { isEcommerceAccessError } from "./infrastructure/services";

export function StoreLoading() {
  return (
    <Skeleton loading fallback={<Placeholder variant="rounded" height={72} />}>
      <Stack sx={{ minHeight: 72 }} />
    </Skeleton>
  );
}

export function StoreReadFeedback({ error, loading, fetching, retry }: {
  error: unknown;
  loading: boolean;
  fetching: boolean;
  retry: () => unknown;
}) {
  const { t } = useTranslation("business");
  if (isEcommerceAccessError(error)) {
    return <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>;
  }

  return <>
    {loading && <StoreLoading />}
    {fetching && !loading && <LinearProgress aria-label={t("business:ecommerce.loading")} />}
    <QueryErrorAlert isError={Boolean(error)} isFetching={fetching} onRetry={retry} />
  </>;
}
