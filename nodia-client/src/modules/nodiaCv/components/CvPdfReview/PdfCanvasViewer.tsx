import { useEffect, useId, useRef, useState } from "react";
import ZoomInOutlined from "@mui/icons-material/ZoomInOutlined";
import ZoomOutOutlined from "@mui/icons-material/ZoomOutOutlined";
import { Alert, Box, Button, IconButton, LinearProgress, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import CvPageNavigation from "../CvPageNavigation";
import { scrollSurface, versionTouchTarget } from "../CvSavedVersions/styles";

GlobalWorkerOptions.workerSrc = workerUrl;

export type CvPdfViewerProps = { buffer: ArrayBuffer; pageCount: number; onRetry: () => void };
const fit = 100;
const maxZoom = 200;
const zoomStep = 25;

export default function PdfCanvasViewer({ buffer, pageCount, onRetry }: CvPdfViewerProps) {
  const { t } = useTranslation("nodiaCv");
  const pageId = useId();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(fit);
  const [painted, setPainted] = useState("");
  const [failed, setFailed] = useState(false);
  const renderWidth = Math.round(width * zoom / fit);
  const frame = `${page}:${renderWidth}`;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // The worker takes ownership of its typed array. Keep the verified original for downloads.
    const loading = getDocument({
      data: new Uint8Array(buffer.slice(0)), stopAtErrors: true, useWorkerFetch: false, useWasm: false,
    });
    let current = true;
    void loading.promise.then((value) => {
      if (!current) return;
      if (value.numPages !== pageCount) setFailed(true);
      else setDocument(value);
    }).catch(() => { if (current) setFailed(true); });
    return () => {
      current = false;
      void loading.destroy().catch(() => undefined);
    };
  }, [buffer, pageCount]);

  useEffect(() => {
    const element = canvas.current;
    if (!document || !element || !renderWidth) return;
    let current = true;
    let painting: RenderTask | undefined;
    void document.getPage(page).then(async (value) => {
      if (!current) return;
      const original = value.getViewport({ scale: 1 });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = value.getViewport({ scale: renderWidth * ratio / original.width });
      element.width = Math.ceil(viewport.width);
      element.height = Math.ceil(viewport.height);
      painting = value.render({ canvas: element, viewport });
      await painting.promise;
      if (current) setPainted(frame);
    }).catch(() => { if (current) setFailed(true); });
    return () => {
      current = false;
      painting?.cancel();
    };
  }, [document, frame, page, renderWidth]);

  if (failed) return (
    <Alert severity="error">
      <Stack spacing={1}>
        <Typography variant="body2">{t("pdf_view_failed")}</Typography>
        <Button variant="outlined" color="inherit" onClick={onRetry} sx={{ minHeight: 44, alignSelf: { sm: "flex-start" } }}>
          {t("core:retry")}
        </Button>
      </Stack>
    </Alert>
  );
  return (
    <Stack spacing={1} useFlexGap sx={{ minWidth: 0 }}>
      <Stack direction="row" useFlexGap sx={{ gap: { xs: 0.5, sm: 1 }, justifyContent: "space-between", flexWrap: "wrap" }}>
        <CvPageNavigation label={t("pdf_pagination")} page={page} pageCount={pageCount} onPageChange={setPage} />
        <Stack direction="row" role="group" aria-label={t("pdf_zoom_label")} sx={{ alignItems: "center" }}>
          <IconButton sx={versionTouchTarget} aria-label={t("pdf_zoom_out")} aria-disabled={zoom === fit} aria-controls={pageId}
            onClick={() => setZoom(current => Math.max(fit, current - zoomStep))}>
            <ZoomOutOutlined fontSize="small" />
          </IconButton>
          <Button size="small" color="inherit" sx={{ ...versionTouchTarget, fontVariantNumeric: "tabular-nums" }}
            aria-label={t("pdf_zoom_fit", { zoom })} aria-controls={pageId} onClick={() => setZoom(fit)}>
            {t("pdf_zoom_value", { zoom })}
          </Button>
          <IconButton sx={versionTouchTarget} aria-label={t("pdf_zoom_in")} aria-disabled={zoom === maxZoom} aria-controls={pageId}
            onClick={() => setZoom(current => Math.min(maxZoom, current + zoomStep))}>
            <ZoomInOutlined fontSize="small" />
          </IconButton>
          <Box component="span" role="status" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" }}>
            {t("pdf_zoom_value", { zoom })}
          </Box>
        </Stack>
      </Stack>
      <Box ref={host} id={pageId} tabIndex={0} role="region" aria-label={t("pdf_document_area")} aria-busy={painted !== frame}
        sx={[scrollSurface, { width: "100%", maxWidth: 650, alignSelf: "center", overflowX: "auto", bgcolor: "background.default" }]}>
        <Box sx={{ width: `${zoom}%`, aspectRatio: "210 / 297", position: "relative", boxSizing: "border-box",
          border: 1, borderColor: "divider", bgcolor: "#fff", overflow: "hidden" }}>
          {painted !== frame && <LinearProgress aria-label={t("pdf_view_loading")} sx={{ position: "absolute", inset: "0 0 auto" }} />}
          <Box component="canvas" key={frame} ref={canvas} role="img" aria-label={t("pdf_page_image", { page })}
            sx={{ display: "block", width: "100%", height: "auto", visibility: painted === frame ? "visible" : "hidden" }} />
        </Box>
      </Box>
    </Stack>
  );
}
