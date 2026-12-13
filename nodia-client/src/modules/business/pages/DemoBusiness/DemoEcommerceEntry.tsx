import { useRef } from "react";
import { Alert, Box, Button, LinearProgress } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { DemoEcommerceTabProps } from "./DemoEcommerceTab";

export default function DemoEcommerceEntry(props: DemoEcommerceTabProps) {
  const { t } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const section = useQuery({
    queryKey: ["demo-business-ecommerce-section-code"],
    queryFn: async ({ signal }) => {
      const module = await import("./DemoEcommerceTab");
      signal.throwIfAborted();
      return module;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const Ecommerce = section.data?.default;

  return <Box ref={container} tabIndex={-1}>
    {Ecommerce ? <Ecommerce {...props} /> : section.errorUpdatedAt > 0 ? (
      <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={section.isFetching}
        onClick={() => {
          container.current?.focus();
          void section.refetch();
        }}>{t("core:retry")}</Button>}>
        {t("business:demo_ecommerce.load_panel_error")}
      </Alert>
    ) : <LinearProgress aria-label={t("business:demo_ecommerce.loading")} />}
  </Box>;
}
