import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import EditorialAlert from "../../../components/EditorialAlert";
import { FormatScroll } from "./formatStyles";

const maxPreview = 32_768;

export function FormatWarnings({ warnings }: { warnings: readonly string[] }) {
  const { t } = useTranslation("formats");
  if (!warnings.length) return null;
  return (
    <EditorialAlert severity="warning">
      <Typography variant="subtitle2">{t("warnings")}</Typography>
      <Box component="ul" sx={{ m: 0, ps: 2.5 }}>
        {warnings.slice(0, 12).map((warning, index) => <li key={index}>{warning}</li>)}
      </Box>
      {warnings.length > 12 && <Typography variant="caption">{t("more_warnings", { count: warnings.length - 12 })}</Typography>}
    </EditorialAlert>
  );
}

export function TextPreview({ text }: { text: string }) {
  const { t } = useTranslation("formats");
  const label = useId();
  const hint = useId();
  const truncated = text.length > maxPreview;
  return (
    <Stack spacing={0.5}>
      <Typography id={label} component="h3" variant="subtitle2">{t("preview")}</Typography>
      <FormatScroll aria-labelledby={label} aria-describedby={truncated ? hint : undefined} role="region" tabIndex={0} dir="ltr">
        <Box component="pre" sx={{ m: 0, fontSize: "0.8125rem", lineHeight: 1.6, tabSize: 2 }}>{text.slice(0, maxPreview)}</Box>
      </FormatScroll>
      <Typography id={hint} hidden={!truncated} variant="caption" color="text.secondary">{t("preview_truncated")}</Typography>
    </Stack>
  );
}

export function OutputActions({ copy, copyPending, download, hidden }: {
  copy?: () => void;
  copyPending?: boolean;
  download: () => void;
  hidden?: boolean;
}) {
  const { t } = useTranslation("formats");
  return (
    <>
      {copy && <Button variant="outlined" hidden={hidden} style={hidden ? { display: "none" } : undefined}
        aria-disabled={copyPending || undefined}
        sx={{ "&[aria-disabled=true]": { color: "text.secondary", cursor: "wait" } }}
        onClick={() => { if (!copyPending) copy(); }}
        startIcon={<ContentCopyOutlined aria-hidden />}>{t("copy")}</Button>}
      <Button variant="contained" hidden={hidden} style={hidden ? { display: "none" } : undefined}
        onClick={download} startIcon={<DownloadOutlined aria-hidden />}>{t("download")}</Button>
    </>
  );
}
