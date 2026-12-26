import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import { useTranslation } from "react-i18next";
import type { CvPdfDescription, CvVerifiedBytes } from "../../infrastructure/pdfVersions";
import type { CvPdfViewerProps } from "./PdfCanvasViewer";
import { scrollSurface } from "../CvSavedVersions/styles";

let viewerModule: Promise<typeof import("./PdfCanvasViewer")> | undefined;
const loadViewer = () => {
  viewerModule ??= import("./PdfCanvasViewer").catch((error: unknown) => {
    viewerModule = undefined;
    throw error;
  });
  return viewerModule;
};
const control = { minHeight: 44, minWidth: 0, overflowWrap: "anywhere" };
const downloadControl = {
  ...control, gridColumn: "1 / -1", justifySelf: "stretch",
  "@container (min-width: 26rem)": { gridColumn: "auto", justifySelf: "start" },
};
type Props = {
  description: CvPdfDescription;
  bytes: CvVerifiedBytes | null;
  filename: string;
  showTextOnOpen?: boolean;
  showPdfOnOpen?: boolean;
};

export default function CvPdfReview({ description, bytes, filename, showTextOnOpen = false, showPdfOnOpen = false }: Props) {
  const { t } = useTranslation("nodiaCv");
  const bodyId = useId();
  const [mode, setMode] = useState<"text" | "pdf" | null>(showPdfOnOpen ? "pdf" : showTextOnOpen ? "text" : null);
  const [viewer, setViewer] = useState<ComponentType<CvPdfViewerProps> | "error">();
  const [generation, setGeneration] = useState(0);
  const downloads = useRef(new Map<string, number>());
  const verified = bytes?.sha256 === description.sha256 ? bytes : null;
  const shouldLoadViewer = mode === "pdf" && Boolean(verified) && !viewer;
  useEffect(() => {
    if (!shouldLoadViewer) return;
    let current = true;
    void loadViewer().then(
      module => { if (current) setViewer(() => module.default); },
      () => { if (current) setViewer("error"); },
    );
    return () => { current = false; };
  }, [shouldLoadViewer]);

  useEffect(() => {
    const activeDownloads = downloads.current;
    return () => {
      for (const [url, timeout] of activeDownloads) {
        window.clearTimeout(timeout);
        URL.revokeObjectURL(url);
      }
      activeDownloads.clear();
    };
  }, []);

  const showPdf = () => {
    if (viewer === "error") {
      setViewer(undefined);
      setMode("pdf");
    } else {
      setMode(mode === "pdf" ? null : "pdf");
    }
  };
  const showText = () => setMode(mode === "text" ? null : "text");
  const download = () => {
    if (!verified) return;
    const url = URL.createObjectURL(new Blob([verified.buffer], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    const timeout = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      downloads.current.delete(url);
    }, 30_000);
    downloads.current.set(url, timeout);
  };
  const Viewer = viewer === "error" ? undefined : viewer;
  const verification = (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <Alert severity={verified ? "success" : "info"}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {t(verified ? "pdf_read_verified" : "pdf_read_server")}
        </Typography>
        <Typography variant="body2">{t("pdf_read_summary", { count: description.page_count })}</Typography>
      </Alert>
      {description.missing_contact && <Alert severity="warning">{t("pdf_missing_contact")}</Alert>}
      <Typography variant="caption" color="text.secondary">{t("pdf_external_import_pending")}</Typography>
    </Stack>
  );

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0, containerType: "inline-size" }}>
      {!showPdfOnOpen && verification}
      <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        "@container (min-width: 26rem)": { gridTemplateColumns: "repeat(3, max-content)" } }}>
        <Button variant={mode === "pdf" ? "contained" : "outlined"} startIcon={<PictureAsPdfOutlined />}
          aria-expanded={mode === "pdf"} aria-controls={bodyId} loading={shouldLoadViewer} disabled={!verified}
          sx={control} onClick={showPdf}>
          {t("pdf_open")}
        </Button>
        <Button variant={mode === "text" ? "contained" : "outlined"} startIcon={<DescriptionOutlined />}
          aria-expanded={mode === "text"} aria-controls={bodyId} sx={control} onClick={showText}>
          {t("pdf_extracted_text")}
        </Button>
        <Button variant="outlined" startIcon={<DownloadOutlined />} disabled={!verified} sx={downloadControl} onClick={download}>
          {t("pdf_download")}
        </Button>
      </Box>
      <Box id={bodyId} hidden={mode === null} sx={{ minWidth: 0 }}>
        {mode === "text" && (
          <Box component="pre" tabIndex={0} aria-label={t("pdf_extracted_text")} sx={[scrollSurface, {
            m: 0, p: 1.5, maxHeight: "min(55dvh, 28rem)", overflow: "auto", overflowWrap: "anywhere",
            whiteSpace: "pre-wrap", border: 1, borderColor: "divider", borderRadius: 1, fontSize: "0.875rem", lineHeight: 1.45,
          }]}>
            {description.extracted_text}
          </Box>
        )}
        {mode === "pdf" && viewer === "error" && (
          <Alert severity="error" action={
            <Button variant="outlined" color="inherit" sx={{ minHeight: 44 }} onClick={showPdf}>
              {t("core:retry")}
            </Button>
          }>{t("pdf_view_failed")}</Alert>
        )}
        {mode === "pdf" && Viewer && verified && (
          <Viewer key={generation} buffer={verified.buffer} pageCount={description.page_count}
            onRetry={() => setGeneration(generation + 1)} />
        )}
      </Box>
      {showPdfOnOpen && verification}
    </Stack>
  );
}
