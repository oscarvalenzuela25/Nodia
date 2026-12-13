import { Alert, Button, LinearProgress } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import { demoStorageErrorKey } from "../../../../demo/demoQuerySync";
import DemoStorefrontFrame from "../../infrastructure/DemoStorefrontFrame";
import { readDemoEcommerceStorefront } from "../../infrastructure/demoEcommerce";

const StorefrontModal = styled(BaseModal)(({ theme }) => ({
  "& .MuiDialog-paper": {
    height: "min(820px, calc(100dvh - 64px))",
    [theme.breakpoints.down("sm")]: {
      height: "100%",
      maxHeight: "100%",
      maxWidth: "100%",
      margin: 0,
      borderRadius: 0,
    },
  },
  "& .MuiDialogContent-root": {
    minHeight: 0,
    overflow: "hidden",
    padding: 0,
    gap: 0,
    "& > iframe": { display: "block", width: "100%", minHeight: 0, flex: 1, border: 0 },
  },
}));

export default function DemoEcommercePreview({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const preview = useQuery({
    queryKey: ["demo", "business", "ecommerce", "storefront"],
    queryFn: ({ signal }) => readDemoEcommerceStorefront(signal),
    networkMode: "always",
    retry: false,
    gcTime: 0,
    meta: { errorNotification: "handled-locally" },
  });
  const error = preview.isError ? demoStorageErrorKey(preview.error) : undefined;
  const title = t("business:demo_ecommerce.storefront_title");
  // Revalidation can signal a selection change, removal or workspace reset.
  const storefront = preview.isSuccess && !preview.isFetching ? preview.data : null;

  return <StorefrontModal open title={title} size="xl" onClose={onClose}>
    {preview.isFetching && <LinearProgress aria-label={t("business:demo_ecommerce.loading")} sx={{ height: 2 }} />}
    {error && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={preview.isFetching}
      onClick={() => { void preview.refetch(); }}>{t("core:retry")}</Button>}>{t(error)}</Alert>}
    <DemoStorefrontFrame title={title} storefront={storefront} />
  </StorefrontModal>;
}
