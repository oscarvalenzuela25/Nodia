import { useEffect, useState } from "react";
import { Alert, Box, Button, LinearProgress, Paper, Stack, ToggleButton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { cvPdfTemplateSchema } from "../../infrastructure/generationSchema";
import type { CvPdfDescription, CvPdfTemplate, CvVerifiedBytes } from "../../infrastructure/pdfVersions";
import CvPdfReview from "../CvPdfReview";

type PreviewFile = { description: CvPdfDescription; bytes: CvVerifiedBytes };
type Props = {
  originalTemplate: CvPdfTemplate;
  versionNumber: number;
  queryKey: readonly unknown[];
  load: (template: CvPdfTemplate, signal: AbortSignal) => Promise<PreviewFile>;
  describeError: (error: unknown) => string;
  onError: (error: unknown) => void;
  local?: boolean;
  disabled?: boolean;
};

export default function CvSavedTemplatePreview({
  originalTemplate, versionNumber, queryKey, load, describeError, onError, local = false, disabled = false,
}: Props) {
  const { t } = useTranslation("nodiaCv");
  const [template, setTemplate] = useState(originalTemplate);
  const preview = useQuery({
    queryKey: [...queryKey, template],
    queryFn: ({ signal }) => load(template, signal),
    retry: false,
    gcTime: 0,
    networkMode: local ? "always" : "online",
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    meta: { errorNotification: "handled-locally" },
  });
  useEffect(() => {
    if (preview.error) onError(preview.error);
  }, [preview.error, onError]);
  const busy = preview.isFetching || disabled;

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2">{t("pdf_template")}</Typography>
      <Box role="group" aria-label={t("pdf_template")} sx={{
        display: "grid", gap: 0.75, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 125px), 1fr))",
      }}>
        {cvPdfTemplateSchema.options.map(option => (
          <ToggleButton key={option} value={option} color="primary" size="small"
            selected={option === template} disabled={busy} onClick={() => setTemplate(option)}
            sx={{ minHeight: 44, minWidth: 0, textTransform: "none", overflowWrap: "anywhere" }}>
            {t(`pdf_templates.${option}`)}
          </ToggleButton>
        ))}
      </Box>
      {preview.isLoading && (
        <Stack spacing={1} aria-busy="true">
          <Typography variant="body2" color="text.secondary" role="status">{t("version_preview_loading")}</Typography>
          <Skeleton loading name="nodia-cv-saved-preview"><Paper variant="outlined" sx={{ height: 168 }} /></Skeleton>
        </Stack>
      )}
      {preview.isError && (
        <Alert severity="error" action={
          <Button variant="outlined" color="inherit" disabled={busy} sx={{ minHeight: 44 }}
            onClick={() => { void preview.refetch(); }}>{t("core:retry")}</Button>
        }>{describeError(preview.error)}</Alert>
      )}
      {preview.data && !preview.isError && (
        <>
          {preview.isFetching && <LinearProgress aria-label={t("version_preview_loading")} />}
          <CvPdfReview key={`${template}:${preview.data.description.sha256}`} showPdfOnOpen
            description={preview.data.description} bytes={preview.isFetching ? null : preview.data.bytes}
            filename={`nodia-cv-${versionNumber}-${template}.pdf`} />
        </>
      )}
    </Stack>
  );
}
