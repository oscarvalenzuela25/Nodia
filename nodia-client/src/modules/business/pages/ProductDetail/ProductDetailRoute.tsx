import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import RouteLoader from "../../../../components/RouteLoader";
import { notifyHttpError } from "../../../../config/httpFeedback";
import { useProductDetailReturn } from "../../infrastructure/productDetailNavigation";
import { loadProductDetail, type ProductDetailModule } from "./loadProductDetail";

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
  if (state !== "failed") return <state.page />;

  return (
    <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
      <Button component={Link} {...returnLink} startIcon={<ArrowBackOutlined />} sx={{ minHeight: 44 }}>
        {t("product:detail.back")}
      </Button>
      <Alert severity="error" sx={{ width: "100%", flexWrap: { xs: "wrap", sm: "nowrap" }, "& .MuiAlert-action": { p: 0, ml: { xs: 0, sm: "auto" }, width: { xs: "100%", sm: "auto" } } }} action={
        <Button ref={retry} color="inherit" onClick={() => {
          setState("pending");
          setAttempt((value) => value + 1);
        }} sx={{ width: { xs: "100%", sm: "auto" }, minHeight: 44 }}>
          {t("core:retry")}
        </Button>
      }>
        {t("product:detail.page_unavailable")}
      </Alert>
    </Stack>
  );
}
