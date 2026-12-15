import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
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
    <>
      {copy && <Button variant="outlined" onClick={copy} startIcon={<ContentCopyOutlined aria-hidden />}>{t("copy")}</Button>}
      <Button variant="contained" onClick={download} startIcon={<DownloadOutlined aria-hidden />}>{t("download")}</Button>
    </>
  );
}
