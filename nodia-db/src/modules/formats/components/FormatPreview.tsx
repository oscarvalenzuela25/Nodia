import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FormatScroll } from "./formatStyles";

const maxPreview = 32_768;

export function FormatWarnings({ warnings }: { warnings: readonly string[] }) {
  const { t } = useTranslation("formats");
  if (!warnings.length) return null;
  return (
    <Alert severity="warning" sx={{ overflowWrap: "anywhere" }}>
      <Typography variant="subtitle2">{t("warnings")}</Typography>
      <Box component="ul" sx={{ m: 0, ps: 2.5 }}>
        {warnings.slice(0, 12).map((warning, index) => <li key={index}>{warning}</li>)}
      </Box>
      {warnings.length > 12 && <Typography variant="caption">{t("more_warnings", { count: warnings.length - 12 })}</Typography>}
    </Alert>
  );
}

export function TextPreview({ text }: { text: string }) {
  const { t } = useTranslation("formats");
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">{t("preview")}</Typography>
      <FormatScroll aria-label={t("preview")} role="region" tabIndex={0} dir="ltr">
        <Box component="pre" sx={{ m: 0, fontSize: "0.8125rem", lineHeight: 1.5 }}>{text.slice(0, maxPreview)}</Box>
      </FormatScroll>
      {text.length > maxPreview && <Typography variant="caption" color="text.secondary">{t("preview_truncated")}</Typography>}
    </Stack>
  );
}

export function OutputActions({ copy, download }: { copy?: () => void; download: () => void }) {
  const { t } = useTranslation("formats");
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
      <Button variant="contained" sx={{ minHeight: 44 }} onClick={download}>{t("download")}</Button>
      {copy && <Button variant="outlined" sx={{ minHeight: 44 }} onClick={copy}>{t("copy")}</Button>}
    </Stack>
  );
}
