import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Box, Button, CircularProgress, LinearProgress, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import { isAxiosError } from "axios";
import { Skeleton } from "boneyard-js/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";

import { canUseDemoMarketData, demoStorageErrorKey } from "../../../../../../../../demo/demoQuerySync";
import EditorialThemeProvider from "../../../../../../../../providers/EditorialThemeProvider";
import useAuthStore, { hasValidatedSession } from "../../../../../../../../store/authStore";
import { getDemoInvoiceAttachment } from "../../../../../../infrastructure/demoBusinessAccountingReads";
import { getInvoiceViewUrl } from "../../../../../../infrastructure/services";
import type { InvoiceEntity } from "../../../../../../infrastructure/types";
import { PreviewActions, PreviewContent, PreviewIdentity, PreviewModal, PreviewSurface } from "./styles";

interface PreviewDialogProps {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
}

interface InvoicePreviewModalProps extends PreviewDialogProps {
  invoice: InvoiceEntity | null;
}

type PreviewFile = { url: string; type: "pdf" | "image"; name: string };

interface AttachmentPreviewProps extends PreviewDialogProps {
  code?: string | null;
  file?: PreviewFile;
  name?: string;
  loading: boolean;
  fetching: boolean;
  readError: boolean;
  missing: boolean;
  onRetry?: () => Promise<{ isError: boolean }>;
  actions?: (busy: boolean) => ReactNode;
}

const errorLayout = {
  minWidth: 0,
  overflowWrap: "anywhere",
  flexWrap: { xs: "wrap", sm: "nowrap" },
  "& .MuiAlert-action": { p: 0, ml: { xs: 0, sm: "auto" }, width: { xs: "100%", sm: "auto" } },
};

function AttachmentPreview({
  open, onClose, onExited, code, file, name, loading, fetching, readError, missing, onRetry, actions,
}: AttachmentPreviewProps) {
  const { t } = useTranslation(["business", "core"]);
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [imageStatus, setImageStatus] = useState<{ url: string; attempt: number; ready: boolean }>();
  const retryOrigin = useRef<{ source: HTMLButtonElement; readError: boolean } | null>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const previewRegion = useRef<HTMLDivElement>(null);

  const currentImage = imageStatus && imageStatus.url === file?.url && imageStatus.attempt === attempt ? imageStatus : undefined;
  const imageError = Boolean(currentImage?.ready === false);
  const error = readError || imageError;
  const busy = fetching || retrying;
  const imageLoading = file?.type === "image" && !currentImage;

  useLayoutEffect(() => {
    const recovery = retryOrigin.current;
    if (!recovery || recovery.readError !== readError || busy || loading || !open) return;
    const frame = window.requestAnimationFrame(() => {
      const target = (error ? retryButton.current : null) ?? previewRegion.current;
      if (!target) return;
      retryOrigin.current = null;
      const { source } = recovery;
      const { activeElement } = source.ownerDocument;
      if (activeElement === source || activeElement?.contains(target)) target.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [attempt, busy, error, loading, open, readError]);

  const retry = async (source: HTMLButtonElement) => {
    if (!onRetry || busy) return;
    const restoreFocus = source.ownerDocument.activeElement === source;
    setRetrying(true);
    try {
      const result = await onRetry();
      if (restoreFocus) retryOrigin.current = { source, readError: result.isError };
      setAttempt((value) => value + 1);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <EditorialThemeProvider>
      <PreviewModal
        open={open}
        onClose={onClose}
        onExited={onExited}
        title={t("business:invoice_preview_title")}
        size="lg"
        actions={
          <PreviewActions>
            {actions?.(busy)}
            <Button variant="contained" onClick={onClose} data-testid="preview-close-btn">
              {t("core:close")}
            </Button>
          </PreviewActions>
        }
      >
        {(code !== undefined || name) && (
          <PreviewIdentity>
            {code !== undefined && <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {t("business:invoice_code")}: {code || "-"}
            </Typography>}
            {name && <Typography variant="body2" color="text.secondary">{name}</Typography>}
          </PreviewIdentity>
        )}

        <PreviewContent ref={previewRegion} tabIndex={-1} role="region"
          aria-label={t("business:invoice_view_file_column")} aria-busy={busy || loading || imageLoading}>
          {loading ? (
            <Skeleton loading fallback={
              <PreviewSurface data-testid="preview-skeleton-loader" aria-busy>
                <Typography color="text.secondary" variant="body2" role="status">{t("business:invoice_preview_loading")}</Typography>
              </PreviewSurface>
            }>
              <PreviewSurface />
            </Skeleton>
          ) : error ? (
            <Alert severity="error" sx={errorLayout} data-testid={imageError ? "preview-image-error" : undefined}
              action={onRetry && <Button ref={retryButton} color="inherit" startIcon={<RefreshOutlined />} disabled={busy}
                sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                onClick={(event) => { void retry(event.currentTarget); }}>
                {t("core:retry")}
              </Button>}>
              {t(imageError ? "business:invoice_preview_empty_file_title" : "business:invoice_preview_error")}
            </Alert>
          ) : missing ? (
            <Alert severity="info">{t("business:invoice_preview_no_attachment")}</Alert>
          ) : file ? (
            <PreviewSurface>
              {busy && <LinearProgress sx={{ position: "absolute", insetInline: 0, top: 0 }} />}
              {file.type === "pdf" ? (
                <iframe key={attempt} src={file.url} title={file.name} referrerPolicy="no-referrer" data-testid="preview-iframe" />
              ) : (
                <>
                  {imageLoading && <Box role="status" data-testid="preview-image-spinner" sx={{ display: "grid", justifyItems: "center", gap: 1, py: 3 }}>
                    <CircularProgress size={24} aria-hidden />
                    <Typography variant="body2" color="text.secondary">{t("business:invoice_preview_loading")}</Typography>
                  </Box>}
                  <Box component="img" key={attempt} src={file.url} alt={file.name} referrerPolicy="no-referrer"
                    data-testid="preview-image" sx={{ display: imageLoading ? "none" : "block" }}
                    onLoad={() => setImageStatus({ url: file.url, attempt, ready: true })}
                    onError={() => setImageStatus({ url: file.url, attempt, ready: false })} />
                </>
              )}
            </PreviewSurface>
          ) : null}
        </PreviewContent>
      </PreviewModal>
    </EditorialThemeProvider>
  );
}

export function InvoicePreviewModal({ invoice, ...dialog }: InvoicePreviewModalProps) {
  const { open } = dialog;
  const { t } = useTranslation(["business", "core"]);
  const actorId = useAuthStore((state) => state.user?.id);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const hasSession = useAuthStore(hasValidatedSession) && Boolean(actorId);
  const invoiceId = invoice?.id;
  const path = invoice?.path_storage;
  const key = ["invoice-view-url", actorId, sessionVersion, invoice?.business_id, invoiceId, path] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      if (!invoiceId || !path) return null;
      const data = await getInvoiceViewUrl(invoiceId, { signal, expectedAuthSessionVersion: sessionVersion });
      if (typeof data?.url !== "string" || !data.url.trim() || data.path_storage !== path) {
        throw new Error("Invalid invoice attachment reference");
      }
      const url = new URL(data.url, document.baseURI);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid invoice attachment URL");
      return data.url;
    },
    enabled: Boolean(open && hasSession && invoiceId && path),
    staleTime: 10 * 60 * 1000,
  });

  const denied = !hasSession ||
    (isAxiosError(query.error) && [401, 403, 404].includes(query.error.response?.status ?? 0));
  const readError = denied || query.isError;
  const filename = !denied && path ? path.split("/").pop() || path : undefined;
  const url = !readError && query.data ? query.data : undefined;
  const file: PreviewFile | undefined = filename && path && url ? {
    url,
    name: filename,
    type: path.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
  } : undefined;
  const handleCopyPath = async () => {
    if (!path || denied) return;
    try {
      await navigator.clipboard.writeText(path);
      sileo.success({ title: t("business:invoice_path_copied_toast"), description: path });
    } catch {
      sileo.error({ title: t("business:invoice_path_copy_error_toast") });
    }
  };

  return <AttachmentPreview {...dialog} key={JSON.stringify(key)}
    code={!denied && invoice ? invoice.code : undefined} name={filename} file={file}
    loading={hasSession && query.isLoading} fetching={query.isFetching} readError={readError} missing={!path}
    onRetry={hasSession && path ? () => query.refetch({ cancelRefetch: false }) : undefined}
    actions={(busy) => <>
      {filename && <Button variant="outlined" startIcon={<ContentCopyOutlined />} onClick={handleCopyPath}
        disabled={busy} data-testid="preview-copy-path-btn">
        {t("business:invoice_copy_path")}
      </Button>}
      {url && <Button variant="outlined" startIcon={<OpenInNewOutlined />} disabled={busy}
        onClick={() => window.open(url, "_blank", "noopener,noreferrer")} data-testid="preview-open-new-tab-btn">
        {t("business:invoice_open_new_tab")}
      </Button>}
    </>}
  />;
}

export default InvoicePreviewModal;

export function DemoInvoicePreview({ businessId, invoice, open = true, ...dialog }: Omit<PreviewDialogProps, "open"> & {
  businessId: string;
  invoice: Pick<InvoiceEntity, "id"> & Partial<Pick<InvoiceEntity, "code">>;
  open?: boolean;
}) {
  const { t } = useTranslation(["business", "core"]);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const canRead = useAuthStore(canUseDemoMarketData);
  const key = ["demo", "invoice-attachment", sessionVersion, businessId, invoice.id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await getDemoInvoiceAttachment(businessId, invoice.id, signal)) ?? null,
    enabled: open && canRead,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const attachment = canRead && !query.isError ? query.data : undefined;
  const blob = attachment?.bytes;
  const [preview, setPreview] = useState<{ blob: Blob; url: string }>();
  const url = blob && preview?.blob === blob ? preview.url : undefined;

  useEffect(() => {
    if (!blob) return;
    const nextUrl = URL.createObjectURL(blob);
    const task = window.setTimeout(() => setPreview({ blob, url: nextUrl }), 0);
    return () => { window.clearTimeout(task); URL.revokeObjectURL(nextUrl); };
  }, [blob]);

  useEffect(() => {
    if (!query.error) return;
    const errorKey = demoStorageErrorKey(query.error);
    if (errorKey) sileo.error({ title: t(errorKey) });
  }, [query.error, t]);

  const file: PreviewFile | undefined = attachment && blob && url ? {
    url,
    name: attachment.name,
    type: blob.type === "application/pdf" ? "pdf" : "image",
  } : undefined;

  return <AttachmentPreview {...dialog} open={open} key={JSON.stringify(key)}
    code={canRead ? invoice.code : undefined} name={attachment?.name} file={file}
    loading={query.isLoading || Boolean(attachment && !file)}
    fetching={query.isFetching} readError={!canRead || query.isError} missing={attachment === null}
    onRetry={canRead ? () => query.refetch({ cancelRefetch: false }) : undefined}
    actions={(busy) => file && <Button variant="outlined" component="a" startIcon={<DownloadOutlined />}
      disabled={busy} href={busy ? undefined : file.url} download={file.name}>
      {t("business:invoice_download_file")}
    </Button>}
  />;
}
