import { useCallback, useRef, useState } from "react";
import { Box, Button, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import TextInput from "../../../../components/inputs/TextInput";
import { cvOfferJsonFormat } from "../../infrastructure/offerJson";
import {
  fileActions,
  fileButton,
  fileDescription,
  fileDropZone,
  fileIcon,
  jsonInputLayout,
  jsonLabelRow,
  offerMetadata,
} from "./styles";
import type { useCvOfferJson } from "./useCvOfferJson";

type Props = {
  id: string;
  disabled: boolean;
  input: ReturnType<typeof useCvOfferJson>;
};

export default function CvOfferJsonInput({ id, disabled, input }: Props) {
  const { t } = useTranslation("nodiaCv", { keyPrefix: "generation_offer_json" });
  const textRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const copyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const [manualCopy, setManualCopy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const touch = useMediaQuery("(pointer: coarse)");
  const { attachment, fileRejection, hasPastedText, ready, textError } = input;
  const fileBlocked = disabled || hasPastedText;
  const fileError = attachment?.state === "unreadable" ? "unreadable"
    : attachment?.state === "parsed" && !attachment.result.success ? attachment.result.error : null;
  const fileStatus = hasPastedText ? t(attachment ? "file_waiting" : "file_disabled")
    : fileError ? t(`error.${fileError}`)
    : attachment?.state === "reading" ? t("file_reading")
    : attachment ? t("file_ready") : t("file_priority");
  const rejection = !hasPastedText && fileRejection ? t(`error.${fileRejection}`) : null;
  const invalidFile = !hasPastedText && Boolean(fileError || rejection);
  const statusId = `${id}-file-status`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const copyFormat = async () => {
    try {
      await navigator.clipboard.writeText(cvOfferJsonFormat);
      setManualCopy(false);
      sileo.success({ title: t("copied") });
    } catch {
      if (manualCopy) {
        copyRef.current?.focus();
        copyRef.current?.select();
      } else setManualCopy(true);
    }
  };

  const bindText = useCallback((element: HTMLInputElement | HTMLTextAreaElement | null) => {
    textRef.current = element;
    if (element) element.spellcheck = false;
  }, []);

  const selectFormat = useCallback((element: HTMLTextAreaElement | null) => {
    copyRef.current = element;
    element?.focus();
    element?.select();
  }, []);

  return (
    <Stack sx={jsonInputLayout}>
      <Box sx={jsonLabelRow}>
        <Typography component="label" htmlFor={id} variant="body2" sx={{ fontWeight: 600 }}>{t("paste")}</Typography>
        <Button type="button" size="small" startIcon={<ContentCopyOutlined />} sx={fileButton}
          disabled={disabled} onClick={() => { void copyFormat(); }}>
          {t("copy")}
        </Button>
      </Box>
      {manualCopy && (
        <TextField id={`${id}-copy`} label={t("copy_fallback")} inputRef={selectFormat}
          value={cvOfferJsonFormat} slotProps={{ htmlInput: { readOnly: true } }} multiline rows={7} />
      )}
      <TextInput id={id} inputElementRef={bindText} value={input.text} placeholder={cvOfferJsonFormat}
        onChange={(event) => input.changeText(event.target.value)} onBlur={input.touchText}
        disabled={disabled} error={Boolean(textError)}
        aria-describedby={textError ? `${hintId} ${errorId}` : hintId} multiline minRows={7} maxRows={12} />
      <Box>
        <Typography id={hintId} variant="caption" color="text.secondary">{t("rules")}</Typography>
        <Typography id={errorId} component="p" variant="caption" color="error" aria-live="polite">
          {textError ? t(`error.${textError}`) : null}
        </Typography>
      </Box>
      <Box>
        <Box
          role="group" aria-label={t("file_label")} aria-busy={attachment?.state === "reading" || undefined}
          data-attached={attachment ? "" : undefined} data-invalid={invalidFile ? "" : undefined}
          data-dragging={dragging && !fileBlocked ? "" : undefined} sx={fileDropZone}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = fileBlocked ? "none" : "copy";
            if (!fileBlocked) setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
              setDragging(false);
            }
          }}
          onDrop={(event) => {
            const files = Array.from(event.dataTransfer.files);
            if (!files.length) return;
            event.preventDefault();
            setDragging(false);
            if (!fileBlocked) void input.selectFiles(files);
          }}
        >
          <Box sx={fileDescription}>
            <Box sx={fileIcon}><CodeOutlined fontSize="small" /></Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {attachment?.name ?? t(touch || hasPastedText ? "file_label" : "file_drop")}
              </Typography>
              <Typography id={statusId} role="status" variant="caption"
                color={!hasPastedText && fileError ? "error" : "text.secondary"}>
                {fileStatus}
              </Typography>
            </Box>
          </Box>
          <Box sx={fileActions}>
            <Button ref={chooseRef} type="button" size="small" variant="outlined"
              aria-describedby={statusId} disabled={fileBlocked} startIcon={<UploadFileOutlined />}
              sx={fileButton} onClick={() => fileRef.current?.click()}>
              {t(attachment ? "file_replace" : "file_choose")}
            </Button>
            {attachment && (
              <Button type="button" size="small" disabled={disabled} sx={fileButton} onClick={() => {
                input.removeFile();
                if (hasPastedText) textRef.current?.focus();
                else chooseRef.current?.focus();
              }}>
                {t("file_remove")}
              </Button>
            )}
          </Box>
          <input type="file" ref={fileRef} aria-label={t("file_native_label")} accept=".json,application/json"
            hidden disabled={fileBlocked} onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              if (!fileBlocked) void input.selectFiles(files);
            }} />
        </Box>
        <Typography component="p" variant="caption" color="error" aria-live="polite">
          {rejection}
        </Typography>
      </Box>
      {ready && (ready.englishLevel !== null || ready.salary !== null) && (
        <Box component="dl" sx={offerMetadata}>
          {ready.englishLevel !== null && (
            <Box>
              <Typography component="dt" variant="caption" color="text.secondary">{t("english_level")}</Typography>
              <Typography component="dd" variant="body2">{ready.englishLevel}</Typography>
            </Box>
          )}
          {ready.salary !== null && (
            <Box>
              <Typography component="dt" variant="caption" color="text.secondary">{t("salary")}</Typography>
              <Typography component="dd" variant="body2">{ready.salary}</Typography>
            </Box>
          )}
        </Box>
      )}
    </Stack>
  );
}
