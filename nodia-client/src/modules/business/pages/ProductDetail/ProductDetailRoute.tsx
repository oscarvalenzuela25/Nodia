import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import RouteLoader from "../../../../components/RouteLoader";
import { notifyHttpError } from "../../../../config/httpFeedback";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import { useProductDetailReturn } from "../../infrastructure/productDetailNavigation";
import { loadProductDetail, type ProductDetailModule } from "./loadProductDetail";
import { DetailLayout, detailErrorAlertSx } from "./styles";

type LoadState = { page: ProductDetailModule["default"] } | "pending" | "failed";

export default function ProductDetailRoute({ load = loadProductDetail }: {
  load?: () => Promise<ProductDetailModule>;
}) {
  const { t } = useTranslation(["core", "product"]);
  const { businessId, productId } = useParams();
  const returnLink = useProductDetailReturn(businessId, productId);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>("pending");
  const retry = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let current = true;
    void load().then(({ default: page }) => {
      if (current) setState({ page });
    }).catch((error: unknown) => {
      if (!current) return;
      setState("failed");
      notifyHttpError(error);
    });
    return () => { current = false; };
  }, [load, attempt]);

  useEffect(() => {
    if (state === "failed") retry.current?.focus();
  }, [state]);

  if (state === "pending") return <RouteLoader />;
  if (state !== "failed") return <state.page focusOnMount={attempt > 0} />;

  return (
    <EditorialThemeProvider><DetailLayout>
      <Button component={Link} {...returnLink} startIcon={<ArrowBackOutlined />} sx={{ minHeight: 44, justifySelf: "start" }}>
        {t("product:detail.back")}
      </Button>
      <Alert severity="error" sx={detailErrorAlertSx} action={
        <Button ref={retry} color="inherit" onClick={() => {
          setState("pending");
          setAttempt((value) => value + 1);
        }}>
          {t("core:retry")}
        </Button>
      }>
        {t("product:detail.page_unavailable")}
      </Alert>
    </DetailLayout></EditorialThemeProvider>
  );
}
