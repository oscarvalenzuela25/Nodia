import { Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

export function CursorControls({ page, next, busy, onPrevious, onNext }: {
  page: number; next: boolean; busy: boolean; onPrevious: () => void; onNext: () => void;
}) {
  const { t } = useTranslation("business");
  if (page === 1 && !next) return null;
  return (
    <Stack component="nav" aria-label={t("business:ecommerce.operations_pages")} spacing={1.5}
      direction="row" sx={{ alignItems: "center", justifyContent: { xs: "center", sm: "flex-end" }, flexWrap: "wrap" }}>
      <Button variant="outlined" disabled={busy || page <= 1} onClick={onPrevious} sx={{ minHeight: 44 }}>
        {t("business:ecommerce.previous")}
      </Button>
      <Typography variant="body2" role="status">{t("business:ecommerce.operations_page", { page })}</Typography>
      <Button variant="outlined" disabled={busy || !next} onClick={onNext} sx={{ minHeight: 44 }}>
        {t("business:ecommerce.next")}
      </Button>
    </Stack>
  );
}
