import { useEffect, useId, useRef, useState } from "react";
import { Alert, Box, Button, IconButton, Typography } from "@mui/material";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import { useTranslation } from "react-i18next";
import { invoiceAttachmentMimeTypes } from "../../../../../../infrastructure/invoiceAttachment";
import { FileDropzoneBox, SelectedFileContainer } from "./styles";

interface Props {
  file: File | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  disabled: boolean;
  validating: boolean;
  invalid: boolean;
}

function ImagePreview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const element = image.current;
    if (!element) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <Box
      component="img"
      ref={image}
      alt={file.name}
      sx={{ maxHeight: 128, maxWidth: "100%", objectFit: "contain", justifySelf: "start", gridColumn: "1 / -1" }}
    />
  );
}

function formatFileSize(bytes: number, locale: string) {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${format.format(bytes)} B`;
  if (bytes < 1024 * 1024) return `${format.format(bytes / 1024)} KB`;
  return `${format.format(bytes / (1024 * 1024))} MB`;
}

export default function InvoiceAttachmentPicker({ file, onSelect, onRemove, disabled, validating, invalid }: Props) {
  const { t, i18n } = useTranslation("business");
  const hintId = useId();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <FileDropzoneBox
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = disabled ? "none" : "copy";
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setDragging(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setDragging(false);
        const selected = event.dataTransfer.files[0];
        if (!disabled && selected) onSelect(selected);
      }}
      sx={dragging ? { borderColor: "primary.main", bgcolor: "action.hover" } : undefined}
      data-testid="invoice-dropzone"
      aria-busy={validating}
    >
      <input
        type="file"
        ref={input}
        hidden
        disabled={disabled}
        accept={[".pdf", ".png", ".jpg", ".jpeg", ".webp", ...invoiceAttachmentMimeTypes].join(",")}
        onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!disabled && selected) onSelect(selected);
        }}
        data-testid="invoice-file-input"
      />
      <Button
        ref={chooser}
        type="button"
        variant="outlined"
        disabled={disabled}
        startIcon={<AttachFileOutlined />}
        aria-describedby={invalid ? `${hintId} ${errorId}` : hintId}
        aria-invalid={invalid || undefined}
        onClick={() => input.current?.click()}
        sx={{ minHeight: 44, justifySelf: { xs: "stretch", sm: "start" } }}
      >
        {t(file ? "invoice_file_replace" : "invoice_file_choose")}
      </Button>
      <Typography id={hintId} variant="caption" color="text.secondary">
        {t("invoice_file_dropzone_hint")}
      </Typography>
      {invalid && <Alert id={errorId} severity="error">{t("invoice_attachment_invalid")}</Alert>}
      {file && (
        <SelectedFileContainer data-testid="invoice-file-selected">
          {file.type.startsWith("image/") ? <ImagePreview file={file} /> : <PictureAsPdfOutlined color="error" />}
          <Box sx={{ minWidth: 0, gridColumn: file.type.startsWith("image/") ? "1 / 3" : undefined }}>
            <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{file.name}</Typography>
            <Typography variant="caption" color="text.secondary">
              {formatFileSize(file.size, i18n.language)} · {t("invoice_file_selected_badge")}
            </Typography>
          </Box>
          <IconButton
            aria-label={t("invoice_remove_file_btn")}
            type="button"
            disabled={disabled}
            onClick={() => {
              onRemove();
              chooser.current?.focus();
            }}
            sx={{ width: 44, height: 44 }}
            data-testid="remove-invoice-file"
          >
            <CloseOutlined />
          </IconButton>
        </SelectedFileContainer>
      )}
    </FileDropzoneBox>
  );
}
